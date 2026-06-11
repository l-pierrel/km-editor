import { Router } from 'express';
import db from '../db.js';
import { buildExcel } from '../export/excel.js';
import { buildPdf } from '../export/pdf.js';
import { asyncHandler } from '../asyncHandler.js';

const router = Router();

// Récupère les trajets d'un utilisateur, filtrés par période optionnelle (YYYY-MM-DD).
function fetchTrips(userId, from, to) {
  const clauses = ['t.user_id = @user_id'];
  const params = { user_id: userId };
  if (from) {
    clauses.push('t.date >= @from');
    params.from = from;
  }
  if (to) {
    clauses.push('t.date <= @to');
    params.to = to;
  }
  const sql = `
    SELECT t.id, t.date, t.distance_km, t.round_trip, t.notes,
           o.alias AS origin_alias, o.label AS origin_label,
           d.alias AS destination_alias, d.label AS destination_label
    FROM trips t
    JOIN addresses o ON o.id = t.origin_id
    JOIN addresses d ON d.id = t.destination_id
    WHERE ${clauses.join(' AND ')}
    ORDER BY t.date ASC, t.id ASC`;
  return db.prepare(sql).all(params);
}

// Regroupe les trajets par mois et calcule les totaux.
function summarize(trips, from, to) {
  const map = new Map();
  let total = 0;
  for (const t of trips) {
    const month = t.date.slice(0, 7);
    if (!map.has(month)) map.set(month, { month, trip_count: 0, total_km: 0, trips: [] });
    const m = map.get(month);
    m.trip_count += 1;
    m.total_km = Math.round((m.total_km + t.distance_km) * 10) / 10;
    m.trips.push(t);
    total += t.distance_km;
  }
  const months = [...map.values()].sort((a, b) => b.month.localeCompare(a.month));
  return {
    from: from || null,
    to: to || null,
    months,
    total_km: Math.round(total * 10) / 10,
    trip_count: trips.length,
  };
}

// Synthèse (affichage écran) : mois + trajets imbriqués + totaux.
router.get('/summary', (req, res) => {
  const { from, to } = req.query;
  const trips = fetchTrips(req.user.id, from, to);
  res.json(summarize(trips, from, to));
});

// Export PDF ou Excel de la période.
router.get(
  '/export',
  asyncHandler(async (req, res) => {
    const { from, to, format } = req.query;
    const trips = fetchTrips(req.user.id, from, to);
    const summary = { ...summarize(trips, from, to), email: req.user.email };
    if (format === 'xlsx') return await buildExcel(res, summary);
    if (format === 'pdf') return buildPdf(res, summary);
    return res.status(400).json({ error: 'Format non supporté (attendu : pdf ou xlsx)' });
  }),
);

export default router;
