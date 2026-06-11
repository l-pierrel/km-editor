# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Application de gestion des **notes de frais pour indemnités kilométriques** : carnet d'adresses
(avec alias) géolocalisées, saisie de trajets avec distance routière calculée automatiquement,
rapport mensuel filtrable par période et exportable en PDF / Excel. Multi-utilisateurs (login).

## Commands

`node`/`npm` proviennent de nvm et ne sont pas toujours sur le PATH des shells non interactifs.
Préfixer si besoin : `export PATH="$HOME/.nvm/versions/node/v24.16.0/bin:$PATH"`.

```bash
# Backend (dossier backend/) — API sur http://localhost:4000
cp .env.example .env      # une fois ; éditer JWT_SECRET
npm install
npm run dev               # node --watch, rechargement auto
npm start                 # production

# Frontend (dossier frontend/) — UI sur http://localhost:5173
npm install
npm run dev               # proxy /api -> :4000
npm run build             # build de prod (sert aussi de vérification de compilation)

# Vérifier la syntaxe d'un fichier backend sans le lancer
node --check src/routes/addresses.js
```

Il n'y a **pas de suite de tests** ni de linter configurés. Pour valider une modification :
`npm run build` côté frontend, et un test d'intégration manuel via `curl` côté backend
(register → token → appels authentifiés).

## Architecture

Deux applications indépendantes : `backend/` (Node + Express, ES modules) et `frontend/`
(React + Vite). Aucune racine npm partagée ; chaque dossier a son `package.json`.

### Backend

- **Base de données : `node:sqlite`** (SQLite intégré à Node, `DatabaseSync`), PAS `better-sqlite3`.
  Choix délibéré pour éviter toute compilation native (besoin de Xcode/build tools). Toutes les
  dépendances sont pures JS. **Ne pas réintroduire de module natif.** Nécessite **Node ≥ 22.13**.
- `src/db.js` crée le schéma au démarrage et exporte une instance `db` partagée. Le chemin de la
  base est **ancré sur `backend/data/km-editor.db`** (indépendant du cwd) sauf si `DATABASE_PATH`
  (absolu) est fourni. ⚠️ Ce fichier contient les données réelles de l'utilisateur — **ne jamais
  faire `rm -rf data/`** (cela supprime les comptes et provoque des erreurs de clé étrangère via
  des jetons orphelins).
- **Auth** (`src/auth.js`) : JWT (7 j) + bcrypt. `authRequired` vérifie aussi que le compte du
  jeton **existe toujours en base** → renvoie 401 (et non une erreur SQLite) si la base a été
  réinitialisée. Routes montées : `/api/auth` (public), `/api/{addresses,trips,reports}` (protégées).
- **Géolocalisation** (`src/geo.js`) : services gratuits sans clé — géocodage via la **Base Adresse
  Nationale** (`api-adresse.data.gouv.fr`, France) et distance via **OSRM**. `fetch` avec timeout
  (`AbortController`). Le géocodage à la création d'adresse est **best-effort** : si le service est
  injoignable, l'adresse est enregistrée sans coordonnées (`lat/lon = null`) et un trajet la
  refusera tant qu'elle n'est pas localisée.
- **Robustesse** : toute route `async` est enveloppée dans `asyncHandler` (`src/asyncHandler.js`)
  pour que les rejets aillent au middleware d'erreur au lieu de tuer le process. `index.js` ajoute
  aussi des gardes `unhandledRejection`/`uncaughtException`. Symptôme historique d'un crash :
  `socket hang up` côté proxy Vite.
- **Modèle** : `users` → `addresses` (alias + label + lat/lon) → `trips` (origin_id, destination_id,
  `distance_km` figée à la création, `round_trip` double la distance). Tout est filtré par `user_id`.
- **Exports** (`src/export/`) : `excel.js` (exceljs, 2 feuilles), `pdf.js` (pdfkit, table par mois),
  `common.js` (formatage FR partagé). `routes/reports.js` expose `/summary` (mois + trajets
  imbriqués + totaux, filtre `from`/`to`) et `/export?format=pdf|xlsx&from=&to=`.

### Frontend

- React 18 + Vite + React Router + Tailwind. Composants **style shadcn/ui** écrits à la main dans
  `src/components/ui/` (variables CSS de thème dans `index.css`, helper `cn()` clsx+tailwind-merge).
  Pas de Radix. Alias `@` → `src`.
- `src/lib/api.js` : client `fetch` qui injecte le Bearer token. Sur un **401 avec jeton présent**
  (session expirée/compte supprimé), il déconnecte et redirige vers `/connexion` ; les 401 de
  `/auth/*` (sans jeton) affichent leur message normalement. `downloadFile()` gère les exports
  binaires (blob + déclenchement du téléchargement, nom de fichier depuis `Content-Disposition`).
- `src/context/AuthContext.jsx` décode le JWT depuis localStorage (pas d'appel réseau au démarrage).
- Pages dans `src/pages/` : `Login` (connexion/inscription combinées), `Addresses`, `Trips`,
  `Report`. `App.jsx` protège les routes via `<Protected>`.
