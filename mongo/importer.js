// Ce fichier s'exécute dans le conteneur via mongosh.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

function fichiersJSON(dossier) {
  const chemins = [];
  for (const entree of fs.readdirSync(dossier, { withFileTypes: true })) {
    const chemin = path.join(dossier, entree.name);
    if (entree.isDirectory()) chemins.push(...fichiersJSON(chemin));
    else if (entree.isFile() && entree.name.endsWith('.json')) chemins.push(chemin);
  }
  return chemins.sort();
}

function contenuTrie(valeur) {
  if (Array.isArray(valeur)) return valeur.map(contenuTrie);
  if (valeur === null || typeof valeur !== 'object') return valeur;
  return Object.fromEntries(Object.keys(valeur).sort().map(cle => [cle, contenuTrie(valeur[cle])]));
}

function empreintes(documents) {
  return documents.map(doc => JSON.stringify(contenuTrie(doc))).sort();
}

const fichiers = fichiersJSON('/tp/lettres');
if (fichiers.length !== 407) throw new Error('407 fichiers JSON attendus, ' + fichiers.length + ' trouvés.');
const sources = fichiers.map(fichier => {
  const lettre = JSON.parse(fs.readFileSync(fichier, 'utf8'));
  if (!Array.isArray(lettre.souhaits) || '_id' in lettre) throw new Error('Lettre inattendue : ' + fichier);
  return lettre;
});
const attendues = empreintes(sources);
print('407 fichiers JSON valides.');
const baseTP = db.getSiblingDB('noel_solidaire');

async function verifier(collection) {
  const curseur = await collection.find({}, { _id: 0 });
  const documents = await curseur.toArray();
  const lues = empreintes(JSON.parse(EJSON.stringify(documents, { relaxed: true })));
  if (lues.length !== attendues.length || lues.some((valeur, i) => valeur !== attendues[i])) {
    throw new Error('Le contenu de ' + collection.getName() + ' diffère des 407 lettres sources.');
  }
}

async function importer() {
  const collections = await baseTP.getCollectionNames();
  if (collections.includes('lettres')) {
    await verifier(baseTP.lettres);
    print('Les 407 lettres sont déjà présentes et vérifiées.');
    return;
  }
  // Publier la collection seulement après vérification de toutes les lettres.
  const nom = 'import_tp_' + new ObjectId().toHexString();
  const preparation = baseTP.getCollection(nom);
  await baseTP.createCollection(nom);
  let publiee = false;
  try {
    execFileSync('mongoimport', [
      '--uri=mongodb://127.0.0.1:27017', '--db=noel_solidaire', '--collection=' + nom,
      '--type=json', '--stopOnError'
    ], { input: sources.map(doc => JSON.stringify(doc)).join('\n') + '\n', stdio: ['pipe', 'inherit', 'inherit'] });
    await verifier(preparation);
    await preparation.renameCollection('lettres', false);
    publiee = true;
  } finally {
    if (!publiee) await preparation.drop();
  }
  await verifier(baseTP.lettres);
  print('407 lettres importées et vérifiées dans noel_solidaire.lettres.');
}

importer();
