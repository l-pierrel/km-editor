import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

// SQLite intégré à Node (node:sqlite) — aucune dépendance native à compiler.
// Disponible sans flag à partir de Node 22.13 / 23.4 (et donc Node 24).

// Chemin de la base ancré sur le dossier backend/, indépendamment du répertoire
// de lancement, pour que les données soient toujours retrouvées au redémarrage.
const backendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const configured = process.env.DATABASE_PATH;
const dbPath = configured
  ? isAbsolute(configured)
    ? configured
    : resolve(process.cwd(), configured)
  : resolve(backendRoot, 'data', 'km-editor.db');

mkdirSync(dirname(dbPath), { recursive: true });
console.log(`Base de données SQLite : ${dbPath}`);

const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    email         TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS addresses (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL,
    alias      TEXT NOT NULL,
    label      TEXT NOT NULL,
    lat        REAL,
    lon        REAL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS trips (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id        INTEGER NOT NULL,
    date           TEXT NOT NULL,
    origin_id      INTEGER NOT NULL,
    destination_id INTEGER NOT NULL,
    distance_km    REAL NOT NULL,
    round_trip     INTEGER NOT NULL DEFAULT 0,
    notes          TEXT,
    created_at     TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (origin_id) REFERENCES addresses(id),
    FOREIGN KEY (destination_id) REFERENCES addresses(id)
  );

  CREATE TABLE IF NOT EXISTS expenses (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL,
    justif_no  INTEGER NOT NULL,
    date       TEXT NOT NULL,
    label      TEXT NOT NULL,
    type       TEXT NOT NULL,
    amount_ttc REAL NOT NULL,
    amount_tva REAL NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_addresses_user ON addresses(user_id);
  CREATE INDEX IF NOT EXISTS idx_trips_user ON trips(user_id);
  CREATE INDEX IF NOT EXISTS idx_expenses_user_date ON expenses(user_id, date);
`);

// Migration additive : profil véhicule sur users (barème kilométrique). On ajoute
// uniquement les colonnes manquantes — JAMAIS de DROP/recréation — pour préserver
// les comptes et trajets existants.
const userColumns = new Set(db.prepare('PRAGMA table_info(users)').all().map((c) => c.name));
const addColumn = (name, ddl) => {
  if (!userColumns.has(name)) db.exec(`ALTER TABLE users ADD COLUMN ${ddl};`);
};
addColumn('vehicle_category', "vehicle_category TEXT NOT NULL DEFAULT 'car'"); // 'car' | 'motorcycle' | 'moped'
addColumn('fiscal_power', 'fiscal_power INTEGER NOT NULL DEFAULT 5'); // CV fiscaux (ignoré pour 'moped')
addColumn('electric', 'electric INTEGER NOT NULL DEFAULT 0'); // 100 % électrique → majoration +20 %
addColumn('company_name', "company_name TEXT NOT NULL DEFAULT ''"); // en-tête « Nom / société » des notes de frais

export default db;
