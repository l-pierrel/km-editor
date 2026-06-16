import { Router } from 'express';
import db from '../db.js';
import { vehicleLabel } from '../bareme.js';

const router = Router();

const CATEGORIES = new Set(['car', 'motorcycle', 'moped']);

// Profil véhicule de l'utilisateur (sert au calcul du barème kilométrique).
function readProfile(userId) {
  const row = db
    .prepare('SELECT vehicle_category, fiscal_power, electric FROM users WHERE id = ?')
    .get(userId);
  return {
    vehicle_category: row.vehicle_category,
    fiscal_power: row.fiscal_power,
    electric: !!row.electric,
    label: vehicleLabel({ ...row, electric: !!row.electric }),
  };
}

router.get('/', (req, res) => {
  res.json(readProfile(req.user.id));
});

router.put('/', (req, res) => {
  const { vehicle_category, fiscal_power, electric } = req.body || {};

  if (!CATEGORIES.has(vehicle_category)) {
    return res.status(400).json({ error: 'Catégorie de véhicule invalide' });
  }
  const cv = Number(fiscal_power);
  if (vehicle_category !== 'moped' && (!Number.isInteger(cv) || cv < 1)) {
    return res.status(400).json({ error: 'Puissance fiscale invalide (entier ≥ 1)' });
  }

  db.prepare('UPDATE users SET vehicle_category = ?, fiscal_power = ?, electric = ? WHERE id = ?').run(
    vehicle_category,
    vehicle_category === 'moped' ? 0 : cv,
    electric ? 1 : 0,
    req.user.id,
  );
  res.json(readProfile(req.user.id));
});

export default router;
export { readProfile };
