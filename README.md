# Noël solidaire

Application de collecte de jouets réalisée avec Express et MongoDB. Le tableau de bord compare les quantités reçues aux souhaits des enfants. Il permet de saisir un don, de filtrer la collecte par catégorie, de corriger le donneur ou la quantité et de confirmer la suppression d’une saisie.

## Préparer une première installation

Utiliser Git, Node.js 20.19 ou supérieur, Docker Desktop avec le moteur Linux et MongoDB Compass. Exécuter les commandes PowerShell depuis la racine du projet.

1. Installer les dépendances avec `npm.cmd ci`.
2. Récupérer le dossier `lettres` du [jeu de données de SixCamille](https://github.com/SixCamille/dataset-mongodb-liste-noel) et le placer dans `dataset-mongodb-liste-noel/lettres`. Cette étape est déjà faite sur le poste du TP. Pour reproduire la version utilisée sur un autre poste :

   ```powershell
   git clone https://github.com/SixCamille/dataset-mongodb-liste-noel.git ../source-lettres-noel
   git -C ../source-lettres-noel checkout 354a6f7899f185d252363954746da14f5669f92b
   Copy-Item -Recurse -LiteralPath ../source-lettres-noel/lettres -Destination ./dataset-mongodb-liste-noel/lettres
   ```

3. Démarrer MongoDB, puis importer les 407 lettres. Sur une base déjà initialisée, le script vérifie les lettres existantes.

   ```powershell
   docker compose up -d --wait mongodb
   docker compose exec -T mongodb mongosh --quiet --norc --file /tp/importer.js
   ```

4. Dans Compass, se connecter à `mongodb://127.0.0.1:27018` et ouvrir la base `noel_solidaire`. Créer la collection `dons` si nécessaire. Dans son onglet **Validation**, coller le contenu de [schema-dons.json](schema-dons.json), régler le niveau sur **Strict**, choisir l’action **Error**, puis enregistrer. La règle exige un donneur, un produit, une catégorie, une quantité entière positive et une date de réception.

## Lancer le tableau de bord

```powershell
docker compose up -d --wait mongodb
node --watch server.js
```

Ouvrir [le tableau de bord local](http://127.0.0.1:3000/). Le jeu de départ contient 1 221 souhaits. Le compteur de collecte additionne les quantités enregistrées dans la collection `dons`.
