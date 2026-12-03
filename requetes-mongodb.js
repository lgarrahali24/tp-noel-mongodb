// À exécuter dans mongosh, y compris le shell intégré à MongoDB Compass.
// Toutes les opérations de ce fichier sont en lecture seule.
(() => {
  const lettres = db.getSiblingDB("noel_solidaire").getCollection("lettres");
  const selection = { _id: 0, prenom: 1, age: 1, ecole: 1 };
  const exercices = [
    { numero: "9.1", filtre: { age: 8 } },
    { numero: "9.2", filtre: { age: { $gte: 6, $lte: 8 } } },
    { numero: "9.3", filtre: { ecole: "École élémentaire Jean Racine" } },
    { numero: "9.4", filtre: { ecole: { $regex: "Racine", $options: "i" } } },
    { numero: "9.5", filtre: { "souhaits.categorie": "construction" } },
    { numero: "9.6", filtre: {}, projection: selection },
    { numero: "9.7", filtre: {}, projection: selection, tri: { age: 1, prenom: 1 } },
    { numero: "9.8", filtre: { age: { $gte: 9, $lte: 11 }, "souhaits.categorie": "construction" } },
    { numero: "9.9", filtre: { "souhaits.categorie": { $in: ["puzzle", "peluche"] } } },
    { numero: "9.10", filtre: { souhaits: { $elemMatch: { categorie: "sport", prix: { $lte: 30 } } } } },
    { numero: "9.11", filtre: { souhaits: { $size: 3 } } },
    { numero: "9.12", filtre: { commentaire: { $exists: true } } },
    { numero: "10.1", filtre: { "souhaits.produit": { $regex: "chat", $options: "i" } } },
    {
      numero: "10.2",
      filtre: { age: { $gte: 9, $lte: 11 }, "souhaits.categorie": "jeu de société" },
      projection: selection,
      tri: { age: -1, prenom: 1 }
    },
    {
      numero: "10.3",
      filtre: { souhaits: { $elemMatch: { categorie: "figurine et collection", marque: "Funko" } } }
    },
    { numero: "10.4", filtre: { souhaits: { $size: 4 }, commentaire: { $exists: false } } },
    {
      numero: "10.5",
      filtre: { arrondissement: "Lyon 9e", "souhaits.categorie": { $in: ["puzzle", "peluche"] } },
      projection: { _id: 0, prenom: 1, age: 1, ecole: 1, souhaits: 1 }
    }
  ];

  const [bilan] = lettres.aggregate([
    { $group: { _id: null, lettres: { $sum: 1 }, souhaits: { $sum: { $size: "$souhaits" } }, ecoles: { $addToSet: "$ecole" } } },
    { $project: { _id: 0, lettres: 1, souhaits: 1, ecoles: { $size: "$ecoles" } } }
  ]).toArray();
  if (!bilan || bilan.lettres !== 407 || bilan.souhaits !== 1221 || bilan.ecoles !== 5) {
    throw new Error("Vérifier l’import avant d’exécuter les exercices.");
  }
  printjson(bilan);
  for (const exercice of exercices) {
    const curseur = lettres.find(exercice.filtre, exercice.projection || {});
    if (exercice.tri) curseur.sort(exercice.tri);
    print(exercice.numero + " | " + lettres.countDocuments(exercice.filtre) + " lettres");
    // Pour la question 10.2, les quatre résultats et leur ordre sont à vérifier.
    printjson(curseur.limit(exercice.numero === "10.2" ? 4 : 1).toArray());
  }
})();
