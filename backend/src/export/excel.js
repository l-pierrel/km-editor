import ExcelJS from 'exceljs';
import { periodLabel, monthLabel, formatDate, exportName, chronologicalMonths } from './common.js';

const HEADER_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFEFEF' } };
const THIN_BORDER = { bottom: { style: 'thin', color: { argb: 'FFD0D0D0' } } };

export async function buildExcel(res, summary) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'km-editor';

  const EUR_FMT = '#,##0.00 €';

  // --- Feuille 1 : détail des trajets ---
  const ws = wb.addWorksheet('Trajets');
  ws.columns = [
    { key: 'date', width: 14 },
    { key: 'from', width: 30 },
    { key: 'to', width: 30 },
    { key: 'type', width: 16 },
    { key: 'km', width: 14 },
    { key: 'indemnity', width: 16 },
  ];

  ws.mergeCells('A1:F1');
  ws.getCell('A1').value = 'Note de frais — indemnités kilométriques';
  ws.getCell('A1').font = { bold: true, size: 14 };
  ws.mergeCells('A2:F2');
  ws.getCell('A2').value = `Période : ${periodLabel(summary.from, summary.to)}`;
  ws.getCell('A2').font = { italic: true, color: { argb: 'FF666666' } };
  if (summary.profile) {
    ws.mergeCells('A3:F3');
    ws.getCell('A3').value = `Véhicule : ${summary.profile.label} — barème kilométrique`;
    ws.getCell('A3').font = { italic: true, color: { argb: 'FF666666' } };
  }
  ws.addRow([]);

  const header = ws.addRow(['Date', 'Départ', 'Destination', 'Type', 'Distance (km)', 'Indemnité (€)']);
  header.font = { bold: true };
  header.eachCell((c) => {
    c.fill = HEADER_FILL;
    c.border = THIN_BORDER;
  });

  for (const m of chronologicalMonths(summary)) {
    for (const t of m.trips) {
      const row = ws.addRow([
        formatDate(t.date),
        t.origin_alias,
        t.destination_alias,
        t.round_trip ? 'Aller-retour' : 'Aller simple',
        t.distance_km,
        t.indemnity ?? 0,
      ]);
      row.getCell(5).numFmt = '0.0';
      row.getCell(6).numFmt = EUR_FMT;
    }
  }

  const totalRow = ws.addRow(['', '', '', 'Total', summary.total_km, summary.total_indemnity ?? 0]);
  totalRow.font = { bold: true };
  totalRow.getCell(5).numFmt = '0.0';
  totalRow.getCell(6).numFmt = EUR_FMT;
  totalRow.eachCell((c) => (c.border = { top: { style: 'thin', color: { argb: 'FF999999' } } }));

  // --- Feuille 2 : synthèse mensuelle ---
  const ws2 = wb.addWorksheet('Synthèse mensuelle');
  ws2.columns = [
    { width: 22 },
    { width: 14 },
    { width: 16 },
    { width: 16 },
  ];
  const h2 = ws2.addRow(['Mois', 'Nb trajets', 'Distance (km)', 'Indemnité (€)']);
  h2.font = { bold: true };
  h2.eachCell((c) => {
    c.fill = HEADER_FILL;
    c.border = THIN_BORDER;
  });
  for (const m of chronologicalMonths(summary)) {
    const row = ws2.addRow([monthLabel(m.month), m.trip_count, m.total_km, m.total_indemnity ?? 0]);
    row.getCell(3).numFmt = '0.0';
    row.getCell(4).numFmt = EUR_FMT;
  }
  const total2 = ws2.addRow(['Total', summary.trip_count, summary.total_km, summary.total_indemnity ?? 0]);
  total2.font = { bold: true };
  total2.getCell(3).numFmt = '0.0';
  total2.getCell(4).numFmt = EUR_FMT;

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${exportName(summary, 'xlsx')}"`);
  await wb.xlsx.write(res);
  res.end();
}
