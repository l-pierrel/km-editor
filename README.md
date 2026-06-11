# Note de frais kilométriques

Application de gestion des indemnités kilométriques : saisie des trajets, calcul automatique
des distances, carnet d'adresses réutilisables et rapport mensuel.

## Fonctionnalités

- **Comptes multi-utilisateurs** (inscription / connexion par email + mot de passe, JWT).
- **Carnet d'adresses** avec alias (Domicile, Client n°1…), persistées en base et géolocalisées
  automatiquement via OpenStreetMap.
- **Saisie de trajets** départ → destination, avec option aller-retour ; la distance routière
  est calculée automatiquement (aucune clé d'API requise).
- **Rapport mensuel** : kilométrage total par mois avec le détail des trajets associés,
  **filtrable par période** (date de début / fin) et **exportable en PDF ou Excel (.xlsx)**.

## Stack technique

| Couche   | Technologies                                                                |
| -------- | --------------------------------------------------------------------------- |
| Backend  | Node.js, Express, SQLite intégré (`node:sqlite`), JWT, bcrypt               |
| Frontend | React, Vite, React Router, Tailwind CSS, composants style shadcn/ui         |
| Cartes   | Base Adresse Nationale (géocodage) + OSRM (distance routière) — gratuit, sans clé |

> Le backend utilise **`node:sqlite`** (SQLite intégré à Node) : aucune dépendance native à
> compiler, donc pas besoin de Xcode / build tools.

## Prérequis

- **Node.js ≥ 22.13** (pour `node:sqlite` sans flag ; Node 24 recommandé). Vérifiez avec
  `node -v`. Installation : <https://nodejs.org> ou via `nvm` / `brew install node`.

## Installation et lancement

Ouvrez **deux terminaux**.

### 1. Backend (API)

```bash
cd backend
cp .env.example .env          # puis éditez JWT_SECRET
npm install
npm run dev                   # API sur http://localhost:4000
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev                   # interface sur http://localhost:5173
```

Le frontend redirige automatiquement les appels `/api` vers le backend (proxy Vite).
Ouvrez <http://localhost:5173>, créez un compte et commencez par ajouter vos adresses.

## Notes

- Le géocodage utilise la **Base Adresse Nationale** (`api-adresse.data.gouv.fr`), gratuite,
  sans clé et optimisée pour les adresses françaises. Les distances utilisent le serveur public
  **OSRM**. Ces URL sont configurables via `GEOCODER_URL` / `OSRM_URL` dans `backend/.env`.
- La base SQLite est créée automatiquement dans `backend/data/km-editor.db`.

## Structure

```
km-editor/
├── backend/
│   └── src/
│       ├── index.js          # serveur Express
│       ├── db.js             # base SQLite + schéma
│       ├── auth.js           # JWT
│       ├── geo.js            # Base Adresse Nationale + OSRM
│       ├── export/           # génération PDF (pdfkit) + Excel (exceljs)
│       └── routes/           # auth, addresses, trips, reports
└── frontend/
    └── src/
        ├── components/ui/    # composants style shadcn
        ├── context/          # AuthContext
        ├── lib/              # client API + utils
        └── pages/            # Login, Addresses, Trips, Report
```
