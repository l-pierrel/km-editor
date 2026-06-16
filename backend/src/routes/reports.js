import { Router } from 'express';
import db from '../db.js';
import { buildExcel } from '../export/excel.js';
import { buildPdf } from '../export/pdf.js';
import { asyncHandler } from '../asyncHandler.js';
import { readProfile } from './profile.js';
import { computeAnnualIndemnity } from '../bareme.js';

const router = Router();

// Taux €/km effectif par année civile, basé sur le cumul ANNUEL COMPLET de
// l'utilisateur (indépendant du filtre from/to). La tranche du barème est une
// propriété de l'année ; diviser l'indemnité annuelle par les km annuels ventile
// le terme forfaitaire au prorata des km de chaque trajet.
function effectiveRates(userId, profile) {
  const rows = db
    .prepare('SELECT substr(date, 1, 4) AS year, SUM(distance_km) AS km FROM trips WHERE user_id = ? GROUP BY year')
    .all(userId);
  const rates = new Map();
  for (const r of rows) {
    rates.set(r.year, r.km > 0 ? computeAnnualIndemnity(profile, r.km) / r.km : 0);
  }
  return rates;
}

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

// Regroupe les trajets par mois, ventile l'indemnité au taux annuel et totalise.
function summarize(trips, from, to, rates, profile) {
  const map = new Map();
  let total = 0;
  let totalIndemnity = 0;
  for (const t of trips) {
    const month = t.date.slice(0, 7);
    const rate = rates.get(t.date.slice(0, 4)) || 0;
    t.indemnity = Math.round(t.distance_km * rate * 100) / 100;
    if (!map.has(month)) map.set(month, { month, trip_count: 0, total_km: 0, total_indemnity: 0, trips: [] });
    const m = map.get(month);
    m.trip_count += 1;
    m.total_km = Math.round((m.total_km + t.distance_km) * 10) / 10;
    m.total_indemnity = Math.round((m.total_indemnity + t.indemnity) * 100) / 100;
    m.trips.push(t);
    total += t.distance_km;
    totalIndemnity += t.indemnity;
  }
  const months = [...map.values()].sort((a, b) => b.month.localeCompare(a.month));
  return {
    from: from || null,
    to: to || null,
    months,
    total_km: Math.round(total * 10) / 10,
    total_indemnity: Math.round(totalIndemnity * 100) / 100,
    trip_count: trips.length,
    profile,
  };
}

// Construit la synthèse complète (profil + taux annuels + ventilation).
function buildSummary(userId, from, to) {
  const profile = readProfile(userId);
  const rates = effectiveRates(userId, profile);
  const trips = fetchTrips(userId, from, to);
  return summarize(trips, from, to, rates, profile);
}

// Synthèse (affichage écran) : mois + trajets imbriqués + totaux.
router.get('/summary', (req, res) => {
  const { from, to } = req.query;
  res.json(buildSummary(req.user.id, from, to));
});

// Export PDF ou Excel de la période.
router.get(
  '/export',
  asyncHandler(async (req, res) => {
    const { from, to, format } = req.query;
    const summary = { ...buildSummary(req.user.id, from, to), email: req.user.email };
    if (format === 'xlsx') return await buildExcel(res, summary);
    if (format === 'pdf') return buildPdf(res, summary);
    return res.status(400).json({ error: 'Format non supporté (attendu : pdf ou xlsx)' });
  }),
);

export default router;
