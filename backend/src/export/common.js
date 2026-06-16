// Utilitaires partagés par les exports PDF / Excel.

export function periodLabel(from, to) {
  const fmt = (d) => {
    const [y, m, day] = d.split('-');
    return `${day}/${m}/${y}`;
  };
  if (from && to) return `du ${fmt(from)} au ${fmt(to)}`;
  if (from) return `à partir du ${fmt(from)}`;
  if (to) return `jusqu'au ${fmt(to)}`;
  return 'toutes périodes';
}

export function monthLabel(ym) {
  const [y, m] = ym.split('-');
  const mois = [
    'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
    'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
  ];
  return `${mois[Number(m) - 1]} ${y}`;
}

export function formatDate(iso) {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

// Montant en euros au format FR (ex. « 1 234,56 € »).
const EUR = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
export function formatEUR(n) {
  return EUR.format(n || 0);
}

export function exportName(summary, ext) {
  const a = summary.from || 'debut';
  const b = summary.to || 'fin';
  return `note-de-frais-km_${a}_${b}.${ext}`;
}

// Mois triés chronologiquement (ascendant) pour les documents.
export function chronologicalMonths(summary) {
  return [...summary.months].sort((x, y) => x.month.localeCompare(y.month));
}
