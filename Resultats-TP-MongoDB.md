# Noël solidaire — TP MongoDB

Le jeu source contient **407 lettres**, **1 221 souhaits** et **5 écoles**. Les effectifs ci-dessous ont été calculés sur les 407 fichiers JSON du dépôt. Chaque résultat de recherche compte les lettres qui satisfont le filtre. Une lettre peut contenir plusieurs souhaits correspondants.

## Import et ouverture dans Compass

1. Démarrer le service Windows **MongoDB**. Le TP prévoit un type de démarrage **Manuel**.
2. Dans PowerShell, ouvrir le dossier `dataset-mongodb-liste-noel` et exécuter `.\import-noel.ps1`. Le script valide les JSON, utilise `mongoimport` et contrôle les 407 documents relus. Il reconnaît les lettres déjà présentes lors d’une reprise.
3. Dans Compass, se connecter à `mongodb://localhost:27017`, ouvrir **noel_solidaire → lettres → Documents**, puis utiliser le filtre `{}`. Le résultat attendu est de **407 documents**.
4. Pour exécuter tous les exercices de lecture, ouvrir le shell MongoDB de Compass et y coller le contenu de `requetes-mongodb.js`. Les cinq filtres ci-dessous peuvent aussi être utilisés dans l’onglet **Documents**. Vider **Filter**, **Project** et **Sort** entre deux exercices.

## Structure des lettres

La collection `lettres` regroupe les lettres des enfants. Une lettre est un document. Son tableau `souhaits` contient un sous-document par cadeau demandé, avec un produit et une catégorie. Une même lettre peut donc associer un prix à un cadeau et une marque à un autre. MongoDB attribue un `_id` unique à chaque document à l’insertion.

Les champs `prenom`, `sexe`, `age`, `codePostal`, `ecole`, `arrondissement` et `souhaits` figurent dans les 407 lettres. Il y a 162 lettres de Lyon 6e et 245 de Lyon 9e. L’onglet **Schema → Analyze Schema** de Compass permet de visualiser les types et la fréquence des champs.

| Champ facultatif | Nombre de présences dans les sources |
|---|---:|
| `commentaire` | 160 / 407 lettres |
| `aEteSage` | 23 / 407 lettres |
| `preferenceEmballage` | 14 / 407 lettres |
| `souhaits.prix` | 995 / 1 221 souhaits |
| `souhaits.devise` | 995 / 1 221 souhaits |
| `souhaits.marque` | 770 / 1 221 souhaits |
| `souhaits.priorite` | 812 / 1 221 souhaits |
| `souhaits.ageRecommande` | 173 / 1 221 souhaits |
| `souhaits.reference` | 90 / 1 221 souhaits |

## Partie 9 · Premières recherches

| Exercice | Recherche | Lettres |
|---|---|---:|
| 9.1 | 8 ans | 62 |
| 9.2 | De 6 à 8 ans inclus | 156 |
| 9.3 | École élémentaire Jean Racine | 81 |
| 9.4 | Nom d’école contenant « Racine » | 81 |
| 9.5 | Au moins un souhait de construction | 140 |
| 9.6 | Prénom, âge et école (filtre vide) | 407 |
| 9.7 | Âge puis prénom croissants (filtre vide) | 407 |
| 9.8 | De 9 à 11 ans et construction | 79 |
| 9.9 | Puzzle ou peluche | 44 |
| 9.10 | Même souhait de sport à 30 € maximum | 21 |
| 9.11 | Exactement trois souhaits | 81 |
| 9.12 | Champ commentaire présent | 160 |

## Partie 10 · Les cinq requêtes dans Compass

### 10.1 · Un produit dont le nom contient « chat »

**12 lettres.**

**Filter**

```json
{"souhaits.produit": {"$regex": "chat", "$options": "i"}}
```

### 10.2 · Jeu de société pour les 9 à 11 ans

**4 lettres.**

**Filter**

```json
{"age": {"$gte": 9, "$lte": 11}, "souhaits.categorie": "jeu de société"}
```

**Project**

```json
{"_id": 0, "prenom": 1, "age": 1, "ecole": 1}
```

**Sort**

```json
{"age": -1, "prenom": 1}
```

| Prénom | Âge | École |
|---|---:|---|
| Yanis | 10 | École élémentaire Les Bleuets |
| Yassine | 10 | École élémentaire Les Bleuets |
| Lola | 9 | École élémentaire Les Bleuets |
| Ninon | 9 | École élémentaire Les Bleuets |

### 10.3 · Une figurine de marque Funko

**49 lettres.**

**Filter**

```json
{"souhaits": {"$elemMatch": {"categorie": "figurine et collection", "marque": "Funko"}}}
```

`$elemMatch` exige que la catégorie et la marque appartiennent au même souhait.

### 10.4 · Quatre souhaits et champ commentaire absent

**52 lettres.**

**Filter**

```json
{"souhaits": {"$size": 4}, "commentaire": {"$exists": false}}
```

### 10.5 · Puzzle ou peluche dans le 9e arrondissement

**31 lettres.**

**Filter**

```json
{"arrondissement": "Lyon 9e", "souhaits.categorie": {"$in": ["puzzle", "peluche"]}}
```

**Project**

```json
{"_id": 0, "prenom": 1, "age": 1, "ecole": 1, "souhaits": 1}
```

La projection conserve le tableau complet des souhaits pour chaque lettre sélectionnée.

## Jeu de données

[Dépôt SixCamille, version utilisée](https://github.com/SixCamille/dataset-mongodb-liste-noel/tree/354a6f7899f185d252363954746da14f5669f92b)
