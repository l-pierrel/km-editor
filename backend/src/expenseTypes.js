// Liste figée des types de frais (reprise de la feuille « TYPE FRAIS » du modèle,
// sans les codes comptables). Sert à la validation côté API et au menu déroulant.
export const EXPENSE_TYPES = [
  'Autre',
  'Avion',
  'Carburant',
  'Eau',
  'EDF',
  'GAZ',
  'Hotel',
  'Internet',
  'Loyer',
  'Petit matériel divers (< 500 euros HT)',
  'Repas en déplacement',
  'Repas personnel',
  'Repas professionnel',
  'Taxi',
  'Téléphone',
  'Train',
];

export const EXPENSE_TYPE_SET = new Set(EXPENSE_TYPES);
