import PDFDocument from 'pdfkit';
import { periodLabel, monthLabel, formatDate, exportName, chronologicalMonths, formatEUR } from './common.js';

// Colonnes du tableau (A4, marges 40 → zone utile 40..555)
const COLS = [
  { key: 'date', label: 'Date', x: 40, w: 55, align: 'left' },
  { key: 'from', label: 'Départ', x: 97, w: 130, align: 'left' },
  { key: 'to', label: 'Destination', x: 229, w: 130, align: 'left' },
  { key: 'type', label: 'Type', x: 361, w: 70, align: 'left' },
  { key: 'km', label: 'Km', x: 433, w: 52, align: 'right' },
  { key: 'indemnity', label: 'Indemnité', x: 487, w: 68, align: 'right' },
];
const LEFT = 40;
const RIGHT = 555;
const BOTTOM = 800; // ~ hauteur A4 (841) - marge

export function buildPdf(res, summary) {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${exportName(summary, 'pdf')}"`);

  const doc = new PDFDocument({ size: 'A4', margin: 40 });
  doc.pipe(res);

  // En-tête du document
  doc.fontSize(18).fillColor('#000').text('Note de frais — indemnités kilométriques');
  doc.moveDown(0.3);
  doc.fontSize(10).fillColor('#555');
  doc.text(`Période : ${periodLabel(summary.from, summary.to)}`);
  if (summary.email) doc.text(`Établi par : ${summary.email}`);
  if (summary.profile) doc.text(`Véhicule : ${summary.profile.label} — barème kilométrique`);
  doc.text(
    `Total : ${summary.total_km.toFixed(1)} km — ${summary.trip_count} trajet(s) — ${formatEUR(summary.total_indemnity)}`,
  );
  doc.moveDown(0.8);
  doc.fillColor('#000');

  const ensureSpace = (h) => {
    if (doc.y + h > BOTTOM) doc.addPage();
  };

  const drawTableHeader = () => {
    ensureSpace(20);
    const y = doc.y;
    doc.fontSize(9).fillColor('#333').font('Helvetica-Bold');
    for (const c of COLS) doc.text(c.label, c.x, y, { width: c.w, align: c.align });
    doc.font('Helvetica');
    doc.moveTo(LEFT, y + 13).lineTo(RIGHT, y + 13).strokeColor('#cccccc').stroke();
    doc.y = y + 17;
    doc.fillColor('#000');
  };

  const drawRow = (cells) => {
    doc.fontSize(9);
    const pad = 3;
    const heights = COLS.map((c) => doc.heightOfString(String(cells[c.key] ?? ''), { width: c.w - pad }));
    const h = Math.max(...heights) + 6;
    ensureSpace(h);
    const y = doc.y;
    for (const c of COLS) {
      doc.text(String(cells[c.key] ?? ''), c.x, y + 2, { width: c.w - pad, align: c.align });
    }
    doc.y = y + h;
  };

  const months = chronologicalMonths(summary);
  if (months.length === 0) {
    doc.fontSize(11).fillColor('#777').text('Aucun trajet sur la période sélectionnée.');
  }

  for (const m of months) {
    ensureSpace(40);
    doc.moveDown(0.3);
    doc.fontSize(12).font('Helvetica-Bold').fillColor('#111')
      .text(`${capitalize(monthLabel(m.month))} — ${m.total_km.toFixed(1)} km — ${formatEUR(m.total_indemnity)}`);
    doc.font('Helvetica').fillColor('#000');
    doc.moveDown(0.2);

    drawTableHeader();
    for (const t of m.trips) {
      drawRow({
        date: formatDate(t.date),
        from: t.origin_alias,
        to: t.destination_alias,
        type: t.round_trip ? 'Aller-retour' : 'Aller simple',
        km: t.distance_km.toFixed(1),
        indemnity: formatEUR(t.indemnity),
      });
    }
    // Sous-total du mois
    const y = doc.y;
    doc.moveTo(LEFT, y).lineTo(RIGHT, y).strokeColor('#cccccc').stroke();
    doc.y = y + 3;
    doc.fontSize(9).font('Helvetica-Bold');
    const subY = doc.y;
    doc.text(`Sous-total ${m.trip_count} trajet(s)`, COLS[1].x, subY, { width: 220 });
    doc.text(`${m.total_km.toFixed(1)} km`, COLS[4].x, subY, { width: COLS[4].w, align: 'right' });
    doc.text(formatEUR(m.total_indemnity), COLS[5].x, subY, { width: COLS[5].w, align: 'right' });
    doc.y = subY + doc.currentLineHeight();
    doc.font('Helvetica');
    doc.moveDown(0.5);
  }

  doc.end();
}

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
