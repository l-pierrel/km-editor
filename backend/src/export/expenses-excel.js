import ExcelJS from 'exceljs';
import { monthLabel, formatDate } from './common.js';

const HEADER_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFEFEF' } };
const THIN_BORDER = { bottom: { style: 'thin', color: { argb: 'FFD0D0D0' } } };
const EUR_FMT = '#,##0.00 €';

function exportName(month, ext) {
  return `note-de-frais_${month}.${ext}`;
}

export async function buildExpensesExcel(res, report) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'km-editor';
  const who = report.company_name || report.email || '';

  // --- Feuille 1 : la note du mois ---
  const ws = wb.addWorksheet('Note de frais');
  ws.columns = [
    { key: 'justif', width: 10 },
    { key: 'date', width: 12 },
    { key: 'label', width: 32 },
    { key: 'type', width: 26 },
    { key: 'ttc', width: 14 },
    { key: 'tva', width: 14 },
    { key: 'ht', width: 14 },
  ];

  ws.mergeCells('A1:G1');
  ws.getCell('A1').value = 'NOTE DE FRAIS';
  ws.getCell('A1').font = { bold: true, size: 14 };
  ws.mergeCells('A2:G2');
  ws.getCell('A2').value = `Nom / société : ${who}`;
  ws.getCell('A2').font = { italic: true, color: { argb: 'FF666666' } };
  ws.mergeCells('A3:G3');
  ws.getCell('A3').value = `Mois : ${monthLabel(report.month)}`;
  ws.getCell('A3').font = { italic: true, color: { argb: 'FF666666' } };
  ws.mergeCells('A4:G4');
  ws.getCell('A4').value = `Montant à se rembourser : ${report.total_ttc.toFixed(2)} €`;
  ws.getCell('A4').font = { bold: true };
  ws.addRow([]);

  const header = ws.addRow(['N° justif.', 'Date', 'Libellé', 'Type', 'Montant TTC', 'Montant TVA', 'Montant HT']);
  header.font = { bold: true };
  header.eachCell((c) => {
    c.fill = HEADER_FILL;
    c.border = THIN_BORDER;
  });

  for (const l of report.lines) {
    const row = ws.addRow([l.justif_no, formatDate(l.date), l.label, l.type, l.amount_ttc, l.amount_tva, l.amount_ht]);
    row.getCell(5).numFmt = EUR_FMT;
    row.getCell(6).numFmt = EUR_FMT;
    row.getCell(7).numFmt = EUR_FMT;
  }

  const totalRow = ws.addRow(['', '', '', 'Total', report.total_ttc, report.total_tva, report.total_ht]);
  totalRow.font = { bold: true };
  totalRow.getCell(5).numFmt = EUR_FMT;
  totalRow.getCell(6).numFmt = EUR_FMT;
  totalRow.getCell(7).numFmt = EUR_FMT;
  totalRow.eachCell((c) => (c.border = { top: { style: 'thin', color: { argb: 'FF999999' } } }));

  // --- Feuille 2 : récapitulatif par type ---
  const ws2 = wb.addWorksheet('Récap par type');
  ws2.columns = [{ width: 30 }, { width: 12 }, { width: 16 }, { width: 16 }, { width: 16 }];
  const h2 = ws2.addRow(['Type de frais', 'Nb', 'Montant TTC', 'Montant TVA', 'Montant HT']);
  h2.font = { bold: true };
  h2.eachCell((c) => {
    c.fill = HEADER_FILL;
    c.border = THIN_BORDER;
  });
  for (const b of report.by_type) {
    const row = ws2.addRow([b.type, b.count, b.total_ttc, b.total_tva, b.total_ht]);
    row.getCell(3).numFmt = EUR_FMT;
    row.getCell(4).numFmt = EUR_FMT;
    row.getCell(5).numFmt = EUR_FMT;
  }
  const total2 = ws2.addRow(['Total', report.count, report.total_ttc, report.total_tva, report.total_ht]);
  total2.font = { bold: true };
  total2.getCell(3).numFmt = EUR_FMT;
  total2.getCell(4).numFmt = EUR_FMT;
  total2.getCell(5).numFmt = EUR_FMT;

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${exportName(report.month, 'xlsx')}"`);
  await wb.xlsx.write(res);
  res.end();
}
