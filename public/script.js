let lectureTotaux = 0;
async function chargerTableauDeBord() {
  const lecture = ++lectureTotaux;
  const collecte = document.getElementById("total-collecte");
  const souhaits = document.getElementById("total-souhaits");
  const statut = document.getElementById("statut-collecte");

  try {
    const reponse = await fetch("/api/tableau-de-bord");
    if (!reponse.ok) {
      throw new Error(`Erreur HTTP ${reponse.status}`);
    }

    const donnees = await reponse.json();
    if (lecture !== lectureTotaux) return;
    collecte.textContent = donnees.quantiteCollectee.toLocaleString("fr-FR");
    souhaits.textContent = donnees.totalSouhaits.toLocaleString("fr-FR");
    statut.textContent = "";
  } catch (erreur) {
    if (lecture !== lectureTotaux) return;
    statut.textContent = "Impossible d’actualiser les totaux de la collecte.";
    console.error(erreur);
  }
}

chargerTableauDeBord();
async function afficherClassement(url, idListe, champNom) {
  const liste = document.getElementById(idListe);

  try {
    const reponse = await fetch(url);
    if (!reponse.ok) {
      throw new Error(`Erreur HTTP ${reponse.status}`);
    }

    const resultats = await reponse.json();
    liste.replaceChildren();

    for (const resultat of resultats) {
      const ligne = document.createElement("li");
      const nom = document.createElement("span");
      nom.textContent = resultat[champNom];
      const quantite = document.createElement("span");
      quantite.className = "nombre-souhaits";
      quantite.textContent = `${resultat.total.toLocaleString("fr-FR")} souhait${resultat.total > 1 ? "s" : ""}`;
      if (champNom === "categorie" && resultats[0].total > 0) {
        ligne.style.setProperty("--part", (100 * resultat.total / resultats[0].total) + "%");
      }
      ligne.append(nom, quantite);
      liste.appendChild(ligne);
    }
  } catch (erreur) {
    liste.textContent = "Impossible de charger ce classement.";
    console.error(erreur);
  }
}

afficherClassement("/api/besoins/produits", "liste-produits", "produit");
afficherClassement("/api/besoins/categories", "liste-categories", "categorie");

const formulaire = document.getElementById("form-don");
const listeCategories = document.getElementById("categorie-don");
const boutonDon = document.getElementById("envoyer-don");
const messageDon = document.getElementById("message-don");
const filtreDons = document.getElementById("filtre-dons");
const listeDons = document.getElementById("liste-dons");
const entetesDons = listeDons.closest("table").tHead.rows[0].cells;
const statutListeDons = document.getElementById("statut-liste-dons");
const messageAction = document.getElementById("message-action");
const edition = document.getElementById("edition-don");
const formEdition = document.getElementById("form-edition");
const donneurEdition = formEdition.elements.namedItem("donneur");
const quantiteEdition = formEdition.elements.namedItem("quantite");
const erreurEdition = document.getElementById("erreur-edition");
const annulerEdition = document.getElementById("annuler-edition");
const enregistrerEdition = formEdition.querySelector('[type="submit"]');
let requeteDons;

async function chargerDons() {
  requeteDons?.abort();
  requeteDons = new AbortController();
  const { signal } = requeteDons;
  const categorie = filtreDons.value;
  const url = categorie ? "/api/dons?" + new URLSearchParams({ categorie }) : "/api/dons";
  statutListeDons.textContent = "Chargement des dons…";

  try {
    const reponse = await fetch(url, { signal });
    if (!reponse.ok) throw new Error("Impossible de charger les dons.");
    const dons = await reponse.json();
    if (signal.aborted) return;

    listeDons.replaceChildren();
    if (!categorie) {
      const categories = [...new Set(dons.map(don => don.categorie))];
      categories.sort((a, b) => a.localeCompare(b, "fr"));
      filtreDons.replaceChildren(new Option("Toutes les catégories", ""));
      for (const nom of categories) filtreDons.add(new Option(nom, nom));
    }
    for (const don of dons) {
      const ligne = listeDons.insertRow();
      const date = new Date(don.dateReception).toLocaleDateString("fr-FR");
      ligne.insertCell().textContent = don.donneur;
      ligne.insertCell().textContent = don.produit;
      const etiquette = document.createElement("span");
      etiquette.className = "tag-categorie";
      etiquette.textContent = don.categorie;
      ligne.insertCell().append(etiquette);
      ligne.insertCell().textContent = don.quantite;
      ligne.insertCell().textContent = date;
      const actions = document.createElement("div");
      actions.className = "actions-don";
      const modifier = document.createElement("button");
      modifier.type = "button";
      modifier.className = "secondaire";
      modifier.textContent = "Modifier";
      modifier.addEventListener("click", () => ouvrirEdition(don));
      const supprimer = document.createElement("button");
      supprimer.type = "button";
      supprimer.className = "secondaire action-supprimer";
      supprimer.textContent = "Supprimer";
      supprimer.addEventListener("click", () => supprimerDon(don, supprimer));
      actions.append(modifier, supprimer);
      ligne.insertCell().append(actions);
      Array.from(ligne.cells).forEach((cellule, index) => {
        cellule.dataset.label = entetesDons[index].textContent;
      });
    }
    statutListeDons.textContent = dons.length ? "" : "Aucun don à afficher.";
  } catch (erreur) {
    if (signal.aborted) return;
    listeDons.replaceChildren();
    statutListeDons.textContent = "Impossible de charger les dons.";
    console.error(erreur);
  }
}

filtreDons.addEventListener("change", chargerDons);
chargerDons();

function actualiserCollecte() {
  return Promise.all([chargerTableauDeBord(), chargerDons()]);
}

async function envoyerAction(id, options) {
  const reponse = await fetch("/api/dons/" + encodeURIComponent(id), options);
  if (!reponse.ok) {
    const corps = await reponse.json().catch(() => ({}));
    const erreur = new Error(corps.erreur || "Impossible de terminer cette opération.");
    erreur.statut = reponse.status;
    throw erreur;
  }
}

function ouvrirEdition(don) {
  formEdition.dataset.id = don._id;
  donneurEdition.value = don.donneur;
  quantiteEdition.value = don.quantite;
  document.getElementById("produit-edition").textContent = don.produit + " · " + don.categorie;
  erreurEdition.textContent = "";
  messageAction.textContent = "";
  edition.showModal();
}

annulerEdition.addEventListener("click", () => edition.close());
edition.addEventListener("cancel", event => {
  if (enregistrerEdition.disabled) event.preventDefault();
});

formEdition.addEventListener("submit", async event => {
  event.preventDefault();
  if (enregistrerEdition.disabled) return;
  enregistrerEdition.disabled = annulerEdition.disabled = true;
  erreurEdition.textContent = "";
  try {
    await envoyerAction(formEdition.dataset.id, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ donneur: donneurEdition.value, quantite: quantiteEdition.valueAsNumber })
    });
    edition.close();
    messageAction.textContent = "Don modifié.";
    await actualiserCollecte();
    filtreDons.focus();
  } catch (erreur) {
    if (erreur.statut === 404) {
      edition.close();
      messageAction.textContent = erreur.message;
      await actualiserCollecte();
      filtreDons.focus();
    } else {
      erreurEdition.textContent = erreur.message;
    }
  } finally {
    enregistrerEdition.disabled = annulerEdition.disabled = false;
  }
});

async function supprimerDon(don, bouton) {
  if (!window.confirm(`Supprimer le don « ${don.produit} » de ${don.donneur} (quantité : ${don.quantite}) ?`)) return;
  bouton.disabled = true;
  try {
    await envoyerAction(don._id, { method: "DELETE" });
    messageAction.textContent = "Don supprimé.";
    await actualiserCollecte();
    filtreDons.focus();
  } catch (erreur) {
    messageAction.textContent = erreur.message;
    if (erreur.statut === 404) await actualiserCollecte();
  } finally {
    bouton.disabled = false;
  }
}

async function chargerCategoriesDuFormulaire() {
  try {
    const reponse = await fetch("/api/besoins/categories");
    if (!reponse.ok) throw new Error("Chargement des catégories impossible.");

    const categories = await reponse.json();
    for (const { categorie } of categories) {
      listeCategories.add(new Option(categorie, categorie));
    }
    boutonDon.disabled = categories.length === 0;
  } catch (erreur) {
    messageDon.textContent = erreur.message;
  }
}

formulaire.addEventListener("submit", async (event) => {
  event.preventDefault();
  boutonDon.disabled = true;
  messageDon.textContent = "Enregistrement en cours…";

  try {
    const champs = new FormData(formulaire);
    const don = {
      donneur: champs.get("donneur"),
      produit: champs.get("produit"),
      categorie: champs.get("categorie"),
      quantite: Number(champs.get("quantite"))
    };

    const reponse = await fetch("/api/dons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(don)
    });

    if (!reponse.ok) {
      const erreur = await reponse.json().catch(() => ({}));
      throw new Error(erreur.erreur || "Impossible d’enregistrer le don.");
    }

    formulaire.reset();
    messageDon.textContent = "Don enregistré.";
    await actualiserCollecte();
  } catch (erreur) {
    messageDon.textContent = erreur.message;
  } finally {
    boutonDon.disabled = false;
  }
});

chargerCategoriesDuFormulaire();
