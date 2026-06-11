import { Router } from 'express';
import db from '../db.js';
import { routeDistanceKm } from '../geo.js';
import { asyncHandler } from '../asyncHandler.js';

const router = Router();

const SELECT_TRIP = `
  SELECT t.*,
         o.alias AS origin_alias, o.label AS origin_label,
         d.alias AS destination_alias, d.label AS destination_label
  FROM trips t
  JOIN addresses o ON o.id = t.origin_id
  JOIN addresses d ON d.id = t.destination_id
  WHERE t.user_id = @user_id
`;

router.get('/', (req, res) => {
  const rows = db.prepare(SELECT_TRIP + ' ORDER BY t.date DESC, t.id DESC').all({ user_id: req.user.id });
  res.json(rows);
});

router.post('/', asyncHandler(async (req, res) => {
  const { date, origin_id, destination_id, round_trip, notes } = req.body || {};
  if (!date || !origin_id || !destination_id) {
    return res.status(400).json({ error: 'Date, adresse de départ et destination requises' });
  }
  if (Number(origin_id) === Number(destination_id)) {
    return res.status(400).json({ error: 'Le départ et la destination doivent être différents' });
  }

  const origin = db.prepare('SELECT * FROM addresses WHERE id = ? AND user_id = ?').get(origin_id, req.user.id);
  const dest = db.prepare('SELECT * FROM addresses WHERE id = ? AND user_id = ?').get(destination_id, req.user.id);
  if (!origin || !dest) return res.status(400).json({ error: 'Adresse de départ ou destination invalide' });
  if (origin.lat == null || dest.lat == null) {
    return res.status(422).json({ error: "Une des adresses n'a pas pu être localisée, distance incalculable" });
  }

  let km;
  try {
    km = await routeDistanceKm(origin, dest);
  } catch (e) {
    return res.status(502).json({ error: e.message });
  }

  const distance = round_trip ? Math.round(km * 2 * 10) / 10 : km;
  const info = db
    .prepare(
      'INSERT INTO trips (user_id, date, origin_id, destination_id, distance_km, round_trip, notes) VALUES (?, ?, ?, ?, ?, ?, ?)',
    )
    .run(req.user.id, date, origin_id, destination_id, distance, round_trip ? 1 : 0, notes?.trim() || null);

  const row = db.prepare(SELECT_TRIP + ' AND t.id = @id').get({ user_id: req.user.id, id: info.lastInsertRowid });
  res.status(201).json(row);
}));

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM trips WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ ok: true });
});

export default router;
