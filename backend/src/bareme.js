// Barème kilométrique fiscal officiel (DGFiP).
//
// Barème 2026 applicable aux revenus 2025 — inchangé depuis la revalorisation de
// +5,4 % des revenus 2022. Source : BOFiP BOI-BAREME-000001, arrêté du 27 mars 2024.
// Pour mettre à jour le barème, éditer UNIQUEMENT les tables ci-dessous.
//
// Principe : `d` = distance ANNUELLE professionnelle en km. On sélectionne une seule
// formule selon la tranche dans laquelle tombe `d`, appliquée à `d` entier. Pour un
// véhicule 100 % électrique, le résultat est majoré de 20 % (× 1,20).

// Chaque ligne : { max, rate, flat } → si annualKm <= max : d × rate + flat.
// La dernière ligne (max = Infinity) couvre la tranche supérieure.

const CAR = {
  // puissance fiscale (CV) → tranches 5 000 / 20 000 km
  3: [
    { max: 5000, rate: 0.529, flat: 0 },
    { max: 20000, rate: 0.316, flat: 1065 },
    { max: Infinity, rate: 0.37, flat: 0 },
  ],
  4: [
    { max: 5000, rate: 0.606, flat: 0 },
    { max: 20000, rate: 0.34, flat: 1330 },
    { max: Infinity, rate: 0.407, flat: 0 },
  ],
  5: [
    { max: 5000, rate: 0.636, flat: 0 },
    { max: 20000, rate: 0.357, flat: 1395 },
    { max: Infinity, rate: 0.427, flat: 0 },
  ],
  6: [
    { max: 5000, rate: 0.665, flat: 0 },
    { max: 20000, rate: 0.374, flat: 1457 },
    { max: Infinity, rate: 0.447, flat: 0 },
  ],
  7: [
    { max: 5000, rate: 0.697, flat: 0 },
    { max: 20000, rate: 0.394, flat: 1515 },
    { max: Infinity, rate: 0.47, flat: 0 },
  ],
};

const MOTORCYCLE = {
  // bucket de puissance → tranches 3 000 / 6 000 km
  2: [
    { max: 3000, rate: 0.395, flat: 0 },
    { max: 6000, rate: 0.099, flat: 891 },
    { max: Infinity, rate: 0.248, flat: 0 },
  ],
  5: [
    { max: 3000, rate: 0.468, flat: 0 },
    { max: 6000, rate: 0.082, flat: 1158 },
    { max: Infinity, rate: 0.275, flat: 0 },
  ],
  6: [
    { max: 3000, rate: 0.606, flat: 0 },
    { max: 6000, rate: 0.079, flat: 1583 },
    { max: Infinity, rate: 0.343, flat: 0 },
  ],
};

// Cyclomoteur (≤ 50 cm³) : grille unique, tranches 3 000 / 6 000 km.
const MOPED = [
  { max: 3000, rate: 0.315, flat: 0 },
  { max: 6000, rate: 0.079, flat: 711 },
  { max: Infinity, rate: 0.198, flat: 0 },
];

// Ramène la puissance fiscale au palier de barème correspondant.
function carPower(cv) {
  if (cv <= 3) return 3;
  if (cv >= 7) return 7;
  return cv; // 4, 5 ou 6
}
function motorcyclePower(cv) {
  if (cv <= 2) return 2; // 1 ou 2 CV
  if (cv <= 5) return 5; // 3 à 5 CV
  return 6; // plus de 5 CV
}

// Renvoie le barème (liste de tranches) pour un profil donné.
function bracketsFor({ vehicle_category, fiscal_power }) {
  const cv = Number(fiscal_power) || 0;
  if (vehicle_category === 'moped') return MOPED;
  if (vehicle_category === 'motorcycle') return MOTORCYCLE[motorcyclePower(cv)];
  return CAR[carPower(cv)];
}

// Indemnité annuelle (€) selon le barème, pour une distance annuelle cumulée.
export function computeAnnualIndemnity(profile, annualKm) {
  if (!annualKm || annualKm <= 0) return 0;
  const brackets = bracketsFor(profile);
  const tier = brackets.find((b) => annualKm <= b.max) ?? brackets[brackets.length - 1];
  let amount = annualKm * tier.rate + tier.flat;
  if (profile.electric) amount *= 1.2;
  return amount;
}

const CATEGORY_LABELS = {
  car: 'Voiture',
  motorcycle: 'Motocyclette (> 50 cm³)',
  moped: 'Cyclomoteur (≤ 50 cm³)',
};

// Libellé véhicule lisible (UI / exports), ex. « Voiture — 5 CV — électrique ».
export function vehicleLabel({ vehicle_category, fiscal_power, electric }) {
  const parts = [CATEGORY_LABELS[vehicle_category] || vehicle_category];
  if (vehicle_category !== 'moped') parts.push(`${fiscal_power} CV`);
  if (electric) parts.push('électrique');
  return parts.join(' — ');
}

export { CATEGORY_LABELS };
