import express, { Router } from 'express';
import ExcelJS from 'exceljs';
import db from '../db.js';
import { asyncHandler } from '../asyncHandler.js';
import { EXPENSE_TYPES, EXPENSE_TYPE_SET } from '../expenseTypes.js';
import { buildExpensesExcel } from '../export/expenses-excel.js';
import { buildExpensesPdf } from '../export/expenses-pdf.js';

const router = Router();

const round2 = (n) => Math.round(n * 100) / 100;
const MONTH_RE = /^\d{4}-\d{2}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Lignes d'un mois (filtre sur le préfixe AAAA-MM de la date), HT calculé = TTC − TVA.
function monthLines(userId, month) {
  return db
    .prepare(
      `SELECT id, justif_no, date, label, type, amount_ttc, amount_tva
       FROM expenses WHERE user_id = ? AND substr(date, 1, 7) = ?
       ORDER BY justif_no, id`,
    )
    .all(userId, month)
    .map((r) => ({ ...r, amount_ht: round2(r.amount_ttc - r.amount_tva) }));
}

function companyName(userId) {
  return db.prepare('SELECT company_name FROM users WHERE id = ?').get(userId).company_name;
}

// Note de frais d'un mois : lignes + totaux + récapitulatif par type.
function buildReport(userId, month) {
  const lines = monthLines(userId, month);
  let total_ttc = 0;
  let total_tva = 0;
  const byType = new Map();
  for (const l of lines) {
    total_ttc += l.amount_ttc;
    total_tva += l.amount_tva;
    const b = byType.get(l.type) || { type: l.type, count: 0, total_ttc: 0, total_tva: 0 };
    b.count += 1;
    b.total_ttc += l.amount_ttc;
    b.total_tva += l.amount_tva;
    byType.set(l.type, b);
  }
  const by_type = [...byType.values()]
    .map((b) => ({
      type: b.type,
      count: b.count,
      total_ttc: round2(b.total_ttc),
      total_tva: round2(b.total_tva),
      total_ht: round2(b.total_ttc - b.total_tva),
    }))
    .sort((a, b) => b.total_ttc - a.total_ttc);
  total_ttc = round2(total_ttc);
  total_tva = round2(total_tva);
  return {
    month,
    company_name: companyName(userId),
    lines,
    by_type,
    count: lines.length,
    total_ttc,
    total_tva,
    total_ht: round2(total_ttc - total_tva),
  };
}

// N° de justificatif suivant pour un mois donné (auto-incrément par mois).
function nextJustif(userId, month) {
  const row = db
    .prepare('SELECT MAX(justif_no) AS m FROM expenses WHERE user_id = ? AND substr(date, 1, 7) = ?')
    .get(userId, month);
  return (row.m || 0) + 1;
}

// Valide le corps d'une ligne ; renvoie un message d'erreur ou null.
function validateLine(body) {
  const { date, label, type } = body || {};
  if (!date || !DATE_RE.test(date)) return 'Date invalide (AAAA-MM-JJ)';
  if (!label || !String(label).trim()) return 'Libellé requis';
  if (!EXPENSE_TYPE_SET.has(type)) return 'Type de frais invalide';
  const ttc = Number(body.amount_ttc);
  const tva = Number(body.amount_tva ?? 0);
  if (!Number.isFinite(ttc) || ttc < 0) return 'Montant TTC invalide';
  if (!Number.isFinite(tva) || tva < 0) return 'Montant TVA invalide';
  if (tva > ttc) return 'La TVA ne peut pas dépasser le montant TTC';
  return null;
}

function lineById(userId, id) {
  return db.prepare('SELECT * FROM expenses WHERE id = ? AND user_id = ?').get(id, userId);
}

// --- Import depuis un classeur Excel (gabarit « FICHIER NDF ») ---
// Feuille 1 : mois en F1, en-tête « N° justif. » en colonne A, lignes en dessous.
// Colonnes : A=n° justif., B=date, C=libellé, D=type, E=TTC, F=TVA (G=HT recalculé).

// Une cellule date ExcelJS est un objet Date (minuit UTC) ; on en tire le mois/jour
// via les composantes UTC pour éviter tout décalage de fuseau.
function isoFromDate(v) {
  if (!(v instanceof Date)) return null;
  const y = v.getUTCFullYear();
  const m = String(v.getUTCMonth() + 1).padStart(2, '0');
  const d = String(v.getUTCDate()).padStart(2, '0');
  return { ym: `${y}-${m}`, ymd: `${y}-${m}-${d}` };
}

function cellMonth(v) {
  const iso = isoFromDate(v);
  if (iso) return iso.ym;
  if (typeof v === 'string' && MONTH_RE.test(v.trim())) return v.trim();
  return null;
}

function cellDate(v) {
  const iso = isoFromDate(v);
  if (iso) return iso.ymd;
  if (typeof v === 'string' && DATE_RE.test(v.trim())) return v.trim();
  return null;
}

// Nombre brut ou résultat d'une cellule à formule ({ result }) ; null si vide/non numérique.
function cellNumber(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return v;
  if (typeof v === 'object' && v.result !== undefined) v = v.result;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function cellText(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') return String(v.text ?? v.result ?? '').trim();
  return String(v).trim();
}

const badRequest = (message) => Object.assign(new Error(message), { status: 400 });

// Lit le classeur et insère les lignes valides du mois (F1). Ajoute à l'existant :
// chaque ligne valide est insérée, les lignes en erreur sont collectées et renvoyées.
async function importWorkbook(userId, buffer) {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buffer);
  } catch {
    throw badRequest('Fichier Excel illisible (.xlsx attendu)');
  }
  const ws = wb.worksheets[0];
  if (!ws) throw badRequest('Classeur vide');

  const month = cellMonth(ws.getCell('F1').value);
  if (!month) throw badRequest('Mois introuvable en cellule F1 (date attendue)');

  let headerRow = 0;
  for (let r = 1; r <= Math.min(ws.rowCount, 20); r++) {
    if (/^n°\s*justif/i.test(cellText(ws.getCell(r, 1).value))) {
      headerRow = r;
      break;
    }
  }
  if (!headerRow) throw badRequest('En-tête « N° justif. » introuvable');

  const insert = db.prepare(
    'INSERT INTO expenses (user_id, justif_no, date, label, type, amount_ttc, amount_tva) VALUES (?, ?, ?, ?, ?, ?, ?)',
  );

  const errors = [];
  let imported = 0;
  for (let r = headerRow + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const date = cellDate(row.getCell(2).value);
    const label = cellText(row.getCell(3).value);
    const type = cellText(row.getCell(4).value);
    const ttc = cellNumber(row.getCell(5).value);
    const tva = cellNumber(row.getCell(6).value);

    // Ligne de gabarit vide (n° pré-rempli mais rien de saisi) → ignorée silencieusement.
    if (!date && !label && ttc === null) continue;

    let reason;
    if (!date) reason = 'Date invalide ou manquante (B)';
    else if (date.slice(0, 7) !== month) reason = 'Date hors du mois de la note (F1)';
    else if (ttc === null) reason = 'Montant TTC manquant (E)';
    else reason = validateLine({ date, label, type, amount_ttc: ttc, amount_tva: tva ?? 0 });
    if (reason) {
      errors.push({ row: r, reason, date, label, type, amount_ttc: ttc, amount_tva: tva });
      continue;
    }

    const fileNo = cellNumber(row.getCell(1).value);
    const justif = Number.isInteger(fileNo) && fileNo > 0 ? fileNo : nextJustif(userId, month);
    insert.run(userId, justif, date, label.trim(), type, ttc, tva ?? 0);
    imported += 1;
  }

  return { month, imported, errors };
}

// Liste figée des types de frais (pour le menu déroulant).
router.get('/types', (_req, res) => res.json(EXPENSE_TYPES));

// Nom / société affiché en en-tête des notes de frais.
router.get('/identity', (req, res) => {
  res.json({ company_name: companyName(req.user.id) });
});

router.put('/identity', (req, res) => {
  const name = String(req.body?.company_name ?? '').trim();
  db.prepare('UPDATE users SET company_name = ? WHERE id = ?').run(name, req.user.id);
  res.json({ company_name: name });
});

// Export Excel ou PDF de la note du mois.
router.get(
  '/export',
  asyncHandler(async (req, res) => {
    const { month, format } = req.query;
    if (!month || !MONTH_RE.test(month)) return res.status(400).json({ error: 'Mois invalide (AAAA-MM)' });
    const report = { ...buildReport(req.user.id, month), email: req.user.email };
    if (format === 'xlsx') return await buildExpensesExcel(res, report);
    if (format === 'pdf') return buildExpensesPdf(res, report);
    return res.status(400).json({ error: 'Format non supporté (attendu : pdf ou xlsx)' });
  }),
);

// Import d'un classeur Excel (gabarit « FICHIER NDF »). Le corps est le fichier brut
// (Content-Type quelconque sauf application/json, sinon express.json() le capterait).
// Réponse : { month, imported, errors:[{ row, reason, ... }] }.
router.post(
  '/import',
  express.raw({ type: () => true, limit: '20mb' }),
  asyncHandler(async (req, res) => {
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      return res.status(400).json({ error: 'Fichier manquant' });
    }
    try {
      const result = await importWorkbook(req.user.id, req.body);
      return res.status(201).json(result);
    } catch (e) {
      if (e.status === 400) return res.status(400).json({ error: e.message });
      throw e;
    }
  }),
);

// Note de frais d'un mois (lignes + totaux + récap).
router.get('/', (req, res) => {
  const { month } = req.query;
  if (!month || !MONTH_RE.test(month)) return res.status(400).json({ error: 'Mois invalide (AAAA-MM)' });
  res.json(buildReport(req.user.id, month));
});

// Création d'une ligne. Le mois est déduit de la date ; le n° de justificatif est
// auto-attribué (max du mois + 1) sauf si un entier valide est fourni.
router.post('/', (req, res) => {
  const err = validateLine(req.body);
  if (err) return res.status(400).json({ error: err });
  const { date, label, type } = req.body;
  const month = date.slice(0, 7);
  let justif = Number(req.body.justif_no);
  if (!Number.isInteger(justif) || justif < 1) justif = nextJustif(req.user.id, month);
  const info = db
    .prepare(
      'INSERT INTO expenses (user_id, justif_no, date, label, type, amount_ttc, amount_tva) VALUES (?, ?, ?, ?, ?, ?, ?)',
    )
    .run(req.user.id, justif, date, label.trim(), type, Number(req.body.amount_ttc), Number(req.body.amount_tva ?? 0));
  const row = lineById(req.user.id, info.lastInsertRowid);
  res.status(201).json({ ...row, amount_ht: round2(row.amount_ttc - row.amount_tva) });
});

// Mise à jour d'une ligne.
router.put('/:id', (req, res) => {
  const existing = lineById(req.user.id, req.params.id);
  if (!existing) return res.status(404).json({ error: 'Ligne introuvable' });
  const err = validateLine(req.body);
  if (err) return res.status(400).json({ error: err });
  let justif = Number(req.body.justif_no);
  if (!Number.isInteger(justif) || justif < 1) justif = existing.justif_no;
  db.prepare(
    'UPDATE expenses SET justif_no = ?, date = ?, label = ?, type = ?, amount_ttc = ?, amount_tva = ? WHERE id = ?',
  ).run(
    justif,
    req.body.date,
    req.body.label.trim(),
    req.body.type,
    Number(req.body.amount_ttc),
    Number(req.body.amount_tva ?? 0),
    existing.id,
  );
  const row = lineById(req.user.id, existing.id);
  res.json({ ...row, amount_ht: round2(row.amount_ttc - row.amount_tva) });
});

router.delete('/:id', (req, res) => {
  const existing = lineById(req.user.id, req.params.id);
  if (!existing) return res.status(404).json({ error: 'Ligne introuvable' });
  db.prepare('DELETE FROM expenses WHERE id = ?').run(existing.id);
  res.json({ ok: true });
});

export default router;
export { buildReport };
