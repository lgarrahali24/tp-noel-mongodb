const express = require("express");
const path = require("node:path");
const { MongoClient, ObjectId } = require("mongodb");
const client = new MongoClient("mongodb://127.0.0.1:27018");
const app = express();
const port = Number(process.env.PORT ?? 3000);
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function texteNonVide(valeur) {
  return typeof valeur === "string" && valeur.trim() !== "";
}

function quantiteValide(valeur) {
  return Number.isInteger(valeur) && valeur >= 1 && valeur <= 2147483647;
}

const erreurQuantite = "La quantité doit être un entier entre 1 et 2 147 483 647.";

app.get("/api/test", (req, res) => {
  res.json({ message: "Serveur disponible" });
});

async function demarrer() {
  await client.connect();
  console.log("MongoDB connecté");

  const db = client.db("noel_solidaire");
  const lettres = db.collection("lettres");
  const dons = db.collection("dons");

  app.get("/api/lettres/nombre", async (req, res, next) => {
    try {
      const nombre = await lettres.countDocuments();
      res.json({ nombre });
    } catch (erreur) {
      next(erreur);
    }
  });

  app.get("/api/tableau-de-bord", async (req, res, next) => {
    try {
      const resultats = await lettres.aggregate([
        { $unwind: "$souhaits" },
        { $count: "totalSouhaits" }
      ]).toArray();

      const totalSouhaits = resultats[0]?.totalSouhaits ?? 0;
      const collecte = await dons.aggregate([
        { $group: { _id: null, quantiteCollectee: { $sum: "$quantite" } } }
      ]).toArray();
      const quantiteCollectee = collecte[0]?.quantiteCollectee ?? 0;
      res.json({ totalSouhaits, quantiteCollectee });
    } catch (erreur) {
      next(erreur);
    }
  });

    app.get("/api/besoins/produits", async (req, res, next) => {
  try {
    const produits = await lettres.aggregate([
      { $unwind: "$souhaits" },
      { $group: { _id: "$souhaits.produit", total: { $sum: 1 } } },
      { $sort: { total: -1, _id: 1 } },
      { $limit: 10 },
      { $project: { _id: 0, produit: "$_id", total: 1 } }
    ]).toArray();

    res.json(produits);
  } catch (erreur) {
    next(erreur);
  }
});

app.get("/api/besoins/categories", async (req, res, next) => {
  try {
    const categories = await lettres.aggregate([
      { $unwind: "$souhaits" },
      { $group: { _id: "$souhaits.categorie", total: { $sum: 1 } } },
      { $sort: { total: -1, _id: 1 } },
      { $project: { _id: 0, categorie: "$_id", total: 1 } }
    ]).toArray();

    res.json(categories);
  } catch (erreur) {
    next(erreur);
  }
  });
  app.get("/api/dons", async (req, res, next) => {
    try {
      const { categorie = "" } = req.query;
      if (typeof categorie !== "string") {
        return res.status(400).json({ erreur: "Choisis une seule catégorie." });
      }
      const nom = categorie.trim();
      const filtre = nom ? { categorie: nom } : {};
      const liste = await dons.find(filtre).sort({ dateReception: -1, _id: -1 }).toArray();
      res.json(liste);
    } catch (erreur) {
      next(erreur);
    }
  });

  app.post("/api/dons", async (req, res, next) => {
  try {
    const { donneur, produit, categorie, quantite } = req.body ?? {};

    const textesValides = [donneur, produit, categorie].every(texteNonVide);

    if (!textesValides) {
      return res.status(400).json({
        erreur: "Le donneur, le produit et la catégorie sont obligatoires."
      });
    }

    if (!quantiteValide(quantite)) {
      return res.status(400).json({ erreur: erreurQuantite });
    }

    const don = {
      donneur: donneur.trim(),
      produit: produit.trim(),
      categorie: categorie.trim(),
      quantite,
      dateReception: new Date()
    };

    const resultat = await dons.insertOne(don);
    res.status(201).json({ _id: resultat.insertedId, ...don });
  } catch (erreur) {
    next(erreur);
  }
});

  app.param("id", (req, res, next, valeur) => {
    if (!ObjectId.isValid(valeur)) {
      return res.status(400).json({ erreur: "Identifiant de don invalide." });
    }
    req.idDon = new ObjectId(valeur);
    next();
  });

  app.patch("/api/dons/:id", async (req, res, next) => {
    try {
      const corps = req.body ?? {};
      const cles = Object.keys(corps);
      if (!cles.length || cles.some(cle => cle !== "donneur" && cle !== "quantite")) {
        return res.status(400).json({ erreur: "Renseigne le donneur ou la quantité à modifier." });
      }

      const champs = {};
      if (Object.hasOwn(corps, "donneur")) {
        if (!texteNonVide(corps.donneur)) {
          return res.status(400).json({ erreur: "Le nom du donneur est obligatoire." });
        }
        champs.donneur = corps.donneur.trim();
      }
      if (Object.hasOwn(corps, "quantite")) {
        if (!quantiteValide(corps.quantite)) {
          return res.status(400).json({ erreur: erreurQuantite });
        }
        champs.quantite = corps.quantite;
      }

      const resultat = await dons.updateOne({ _id: req.idDon }, { $set: champs });
      if (!resultat.matchedCount) return res.status(404).json({ erreur: "Don introuvable." });
      res.json({ modifie: true });
    } catch (erreur) {
      next(erreur);
    }
  });

  app.delete("/api/dons/:id", async (req, res, next) => {
    try {
      const resultat = await dons.deleteOne({ _id: req.idDon });
      if (!resultat.deletedCount) return res.status(404).json({ erreur: "Don introuvable." });
      res.sendStatus(204);
    } catch (erreur) {
      next(erreur);
    }
  });

  app.listen(port, "127.0.0.1", async (erreur) => {
    if (erreur) {
      console.error("Démarrage du serveur impossible :", erreur.message);
      process.exitCode = 1;
      await client.close();
      return;
    }
    console.log(`Serveur démarré sur http://127.0.0.1:${port}`);
  });
}

demarrer().catch(console.error);
