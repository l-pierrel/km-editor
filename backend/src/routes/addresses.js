import { Router } from 'express';
import db from '../db.js';
import { geocode, suggestAddresses } from '../geo.js';
import { asyncHandler } from '../asyncHandler.js';

const router = Router();

router.get('/', (req, res) => {
  const rows = db.prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY alias COLLATE NOCASE').all(req.user.id);
  res.json(rows);
});

// Autocomplétion d'adresse (best-effort) : renvoie [] si le service est injoignable.
router.get('/search', asyncHandler(async (req, res) => {
  const q = (req.query.q || '').trim();
  if (q.length < 3) return res.json([]);
  try {
    res.json(await suggestAddresses(q));
  } catch {
    res.json([]);
  }
}));

router.post('/', asyncHandler(async (req, res) => {
  const { alias, label } = req.body || {};
  if (!alias || !label) return res.status(400).json({ error: 'Alias et adresse requis' });

  let lat = null, lon = null;
  try {
    const geo = await geocode(label);
    if (geo) { lat = geo.lat; lon = geo.lon; }
  } catch {
    // géocodage best-effort : on enregistre quand même
  }

  const info = db
    .prepare('INSERT INTO addresses (user_id, alias, label, lat, lon) VALUES (?, ?, ?, ?, ?)')
    .run(req.user.id, alias.trim(), label.trim(), lat, lon);
  const row = db.prepare('SELECT * FROM addresses WHERE id = ?').get(info.lastInsertRowid);

  if (lat === null) {
    return res.status(201).json({
      ...row,
      warning: "Adresse enregistrée mais non localisée — le calcul de distance échouera tant qu'elle n'est pas reconnue.",
    });
  }
  res.status(201).json(row);
}));

router.put('/:id', asyncHandler(async (req, res) => {
  const { alias, label } = req.body || {};
  const existing = db.prepare('SELECT * FROM addresses WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Adresse introuvable' });

  let { lat, lon } = existing;
  if (label && label.trim() !== existing.label) {
    try {
      const geo = await geocode(label);
      lat = geo ? geo.lat : null;
      lon = geo ? geo.lon : null;
    } catch {
      // on conserve les anciennes coordonnées
    }
  }

  db.prepare('UPDATE addresses SET alias = ?, label = ?, lat = ?, lon = ? WHERE id = ?').run(
    (alias ?? existing.alias).trim(),
    (label ?? existing.label).trim(),
    lat,
    lon,
    existing.id,
  );
  res.json(db.prepare('SELECT * FROM addresses WHERE id = ?').get(existing.id));
}));

router.delete('/:id', (req, res) => {
  const used = db
    .prepare('SELECT COUNT(*) AS c FROM trips WHERE (origin_id = ? OR destination_id = ?) AND user_id = ?')
    .get(req.params.id, req.params.id, req.user.id);
  if (used.c > 0) {
    return res.status(409).json({ error: 'Cette adresse est utilisée par des trajets et ne peut pas être supprimée' });
  }
  db.prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ ok: true });
});

export default router;
