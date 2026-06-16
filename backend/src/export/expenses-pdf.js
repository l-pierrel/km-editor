import PDFDocument from 'pdfkit';
import { monthLabel, formatDate, formatEUR } from './common.js';

// Helvetica (police standard pdfkit, encodage WinAnsi) ne connaît pas l'espace fine
// insécable (U+202F) ni l'insécable (U+00A0) qu'utilise le format monétaire fr-FR.
// On les remplace par des espaces normales pour éviter un glyphe parasite à l'affichage.
const eur = (n) => formatEUR(n).replace(/[\u202F\u00A0]/g, ' ');

// Colonnes du tableau (A4, marges 40 → zone utile 40..555)
const COLS = [
  { key: 'justif', label: 'N°', x: 40, w: 25, align: 'left' },
  { key: 'date', label: 'Date', x: 65, w: 52, align: 'left' },
  { key: 'label', label: 'Libellé', x: 117, w: 135, align: 'left' },
  { key: 'type', label: 'Type', x: 252, w: 105, align: 'left' },
  { key: 'ttc', label: 'TTC', x: 357, w: 66, align: 'right' },
  { key: 'tva', label: 'TVA', x: 423, w: 66, align: 'right' },
  { key: 'ht', label: 'HT', x: 489, w: 66, align: 'right' },
];
const LEFT = 40;
const RIGHT = 555;
const BOTTOM = 800; // ~ hauteur A4 (841) - marge

export function buildExpensesPdf(res, report) {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="note-de-frais_${report.month}.pdf"`);

  const doc = new PDFDocument({ size: 'A4', margin: 40 });
  doc.pipe(res);

  // En-tête du document
  doc.fontSize(18).fillColor('#000').text('Note de frais');
  doc.moveDown(0.3);
  doc.fontSize(10).fillColor('#555');
  if (report.company_name || report.email) doc.text(`Nom / société : ${report.company_name || report.email}`);
  doc.text(`Mois : ${capitalize(monthLabel(report.month))}`);
  doc.fillColor('#000').font('Helvetica-Bold').text(`Montant à se rembourser : ${eur(report.total_ttc)}`);
  doc.font('Helvetica').fillColor('#000');
  doc.moveDown(0.8);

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

  if (report.lines.length === 0) {
    doc.fontSize(11).fillColor('#777').text('Aucune dépense saisie pour ce mois.');
    doc.end();
    return;
  }

  drawTableHeader();
  for (const l of report.lines) {
    drawRow({
      justif: l.justif_no,
      date: formatDate(l.date),
      label: l.label,
      type: l.type,
      ttc: eur(l.amount_ttc),
      tva: eur(l.amount_tva),
      ht: eur(l.amount_ht),
    });
  }

  // Ligne de total
  let y = doc.y;
  doc.moveTo(LEFT, y).lineTo(RIGHT, y).strokeColor('#cccccc').stroke();
  doc.y = y + 3;
  doc.fontSize(9).font('Helvetica-Bold');
  y = doc.y;
  doc.text(`Total ${report.count} ligne(s)`, COLS[2].x, y, { width: 200 });
  doc.text(eur(report.total_ttc), COLS[4].x, y, { width: COLS[4].w, align: 'right' });
  doc.text(eur(report.total_tva), COLS[5].x, y, { width: COLS[5].w, align: 'right' });
  doc.text(eur(report.total_ht), COLS[6].x, y, { width: COLS[6].w, align: 'right' });
  doc.y = y + doc.currentLineHeight();
  doc.font('Helvetica');

  // Récapitulatif par type
  if (report.by_type.length) {
    doc.moveDown(1.2);
    ensureSpace(60);
    // x explicite (marge gauche) + pleine largeur : la dernière écriture positionnée
    // de la ligne de total a laissé doc.x à droite, ce qui ferait passer le titre sur 2 lignes.
    doc.fontSize(12).font('Helvetica-Bold').fillColor('#111').text('Récapitulatif par type', LEFT, doc.y, { width: RIGHT - LEFT });
    doc.font('Helvetica').fillColor('#000').moveDown(0.3);
    for (const b of report.by_type) {
      ensureSpace(16);
      const ry = doc.y;
      doc.fontSize(9);
      doc.text(`${b.type} (${b.count})`, LEFT, ry, { width: 300 });
      doc.text(eur(b.total_ttc), COLS[4].x, ry, { width: COLS[4].w, align: 'right' });
      doc.text(eur(b.total_tva), COLS[5].x, ry, { width: COLS[5].w, align: 'right' });
      doc.text(eur(b.total_ht), COLS[6].x, ry, { width: COLS[6].w, align: 'right' });
      doc.y = ry + 14;
    }
  }

  doc.end();
}

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
