import { useEffect, useRef, useState } from 'react';
import { api, downloadFile, uploadFile } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Dialog } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ReceiptText, Plus, Trash2, Pencil, FileDown, FileSpreadsheet, Upload } from 'lucide-react';

function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}

function formatEUR(n) {
  return (n || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
}

function formatDate(iso) {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function monthLabel(ym) {
  const [y, m] = ym.split('-');
  const mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  return `${mois[Number(m) - 1]} ${y}`;
}

const EMPTY = { id: null, justif_no: '', date: '', label: '', type: '', amount_ttc: '', amount_tva: '' };

export default function Expenses() {
  const [month, setMonth] = useState(currentMonth());
  const [report, setReport] = useState({ lines: [], by_type: [], total_ttc: 0, total_tva: 0, total_ht: 0, count: 0, company_name: '' });
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [company, setCompany] = useState('');
  const [companySaved, setCompanySaved] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const fileInput = useRef(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);

  async function load() {
    setLoading(true);
    try {
      const r = await api(`/expenses?month=${month}`);
      setReport(r);
      setCompany(r.company_name || '');
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    api('/expenses/types').then(setTypes).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);

  async function saveCompany(e) {
    e.preventDefault();
    try {
      const r = await api('/expenses/identity', { method: 'PUT', body: { company_name: company } });
      setCompany(r.company_name);
      setCompanySaved(true);
      setTimeout(() => setCompanySaved(false), 2000);
    } catch (e) {
      setError(e.message);
    }
  }

  function openCreate() {
    setForm({ ...EMPTY, date: `${month}-01`, type: types[0] || '' });
    setFormError('');
    setDialogOpen(true);
  }

  function openEdit(line) {
    setForm({
      id: line.id,
      justif_no: line.justif_no,
      date: line.date,
      label: line.label,
      type: line.type,
      amount_ttc: String(line.amount_ttc),
      amount_tva: String(line.amount_tva),
    });
    setFormError('');
    setDialogOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    const body = {
      justif_no: form.justif_no === '' ? undefined : Number(form.justif_no),
      date: form.date,
      label: form.label,
      type: form.type,
      amount_ttc: Number(form.amount_ttc),
      amount_tva: Number(form.amount_tva || 0),
    };
    try {
      if (form.id) await api(`/expenses/${form.id}`, { method: 'PUT', body });
      else await api('/expenses', { method: 'POST', body });
      setDialogOpen(false);
      await load();
    } catch (e) {
      setFormError(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(line) {
    if (!confirm(`Supprimer la ligne « ${line.label} » ?`)) return;
    try {
      await api(`/expenses/${line.id}`, { method: 'DELETE' });
      await load();
    } catch (e) {
      alert(e.message);
    }
  }

  async function handleExport(format) {
    try {
      await downloadFile(`/expenses/export?month=${month}&format=${format}`);
    } catch (e) {
      setError(e.message);
    }
  }

  async function handleImport(e) {
    const file = e.target.files?.[0];
    e.target.value = ''; // permet de ré-importer le même fichier
    if (!file) return;
    setImporting(true);
    setImportResult(null);
    setError('');
    try {
      const result = await uploadFile('/expenses/import', file);
      setImportResult(result);
      // On bascule sur le mois importé (déduit de la cellule F1) pour voir les lignes.
      if (result.month === month) await load();
      else setMonth(result.month);
    } catch (e) {
      setError(e.message);
    } finally {
      setImporting(false);
    }
  }

  const ht = Number(form.amount_ttc || 0) - Number(form.amount_tva || 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Notes de frais</h1>
          <p className="text-muted-foreground">Saisissez vos dépenses du mois ; le montant HT est calculé (TTC − TVA).</p>
        </div>
        <div className="flex items-end gap-2">
          <div className="space-y-1">
            <Label htmlFor="month">Mois</Label>
            <Input id="month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-44" />
          </div>
          <input
            ref={fileInput}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="hidden"
            onChange={handleImport}
          />
          <Button variant="outline" onClick={() => fileInput.current?.click()} disabled={importing}>
            <Upload className="h-4 w-4" />
            {importing ? 'Import…' : 'Importer un fichier'}
          </Button>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Ajouter une ligne
          </Button>
        </div>
      </div>

      {error && <p className="text-sm font-medium text-destructive">{error}</p>}

      {importResult && (
        <Card>
          <CardHeader className="flex flex-row items-start justify-between">
            <div className="space-y-1">
              <CardTitle className="text-base">
                Import — {monthLabel(importResult.month)}
              </CardTitle>
              <CardDescription>
                {importResult.imported} ligne(s) ajoutée(s)
                {importResult.errors.length > 0
                  ? ` — ${importResult.errors.length} ligne(s) ignorée(s)`
                  : ' — aucune ligne ignorée'}
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setImportResult(null)}>
              Fermer
            </Button>
          </CardHeader>
          {importResult.errors.length > 0 && (
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16">Ligne</TableHead>
                    <TableHead>Motif</TableHead>
                    <TableHead>Libellé</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">TTC</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {importResult.errors.map((err) => (
                    <TableRow key={err.row}>
                      <TableCell className="text-muted-foreground">{err.row}</TableCell>
                      <TableCell className="font-medium text-destructive">{err.reason}</TableCell>
                      <TableCell>{err.label || '—'}</TableCell>
                      <TableCell>{err.type || '—'}</TableCell>
                      <TableCell className="text-right">
                        {err.amount_ttc == null ? '—' : formatEUR(err.amount_ttc)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          )}
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <ReceiptText className="h-5 w-5" /> Note de frais — {monthLabel(month)}
            </CardTitle>
            <CardDescription>{report.count} ligne(s)</CardDescription>
            <form onSubmit={saveCompany} className="flex items-center gap-2 pt-1">
              <Input
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Nom / société"
                className="h-8 w-56"
              />
              <Button type="submit" variant="outline" size="sm">
                {companySaved ? 'Enregistré ✓' : 'Enregistrer'}
              </Button>
            </form>
          </div>
          <div className="text-right">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">À se rembourser</div>
            <div className="text-3xl font-bold">{formatEUR(report.total_ttc)}</div>
            <div className="text-xs text-muted-foreground">
              TVA {formatEUR(report.total_tva)} — HT {formatEUR(report.total_ht)}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex gap-2">
            <Button variant="outline" size="sm" onClick={() => handleExport('xlsx')} disabled={report.count === 0}>
              <FileSpreadsheet className="h-4 w-4" />
              Export Excel
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleExport('pdf')} disabled={report.count === 0}>
              <FileDown className="h-4 w-4" />
              Export PDF
            </Button>
          </div>
          {loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Chargement…</p>
          ) : report.lines.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Aucune dépense saisie pour ce mois.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">N°</TableHead>
                  <TableHead className="w-24">Date</TableHead>
                  <TableHead>Libellé</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">TTC</TableHead>
                  <TableHead className="text-right">TVA</TableHead>
                  <TableHead className="text-right">HT</TableHead>
                  <TableHead className="w-20" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.lines.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="text-muted-foreground">{l.justif_no}</TableCell>
                    <TableCell>{formatDate(l.date)}</TableCell>
                    <TableCell className="font-medium">{l.label}</TableCell>
                    <TableCell>{l.type}</TableCell>
                    <TableCell className="text-right font-medium">{formatEUR(l.amount_ttc)}</TableCell>
                    <TableCell className="text-right text-muted-foreground">{formatEUR(l.amount_tva)}</TableCell>
                    <TableCell className="text-right">{formatEUR(l.amount_ht)}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(l)} aria-label="Modifier">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(l)} aria-label="Supprimer">
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {report.by_type.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Récapitulatif par type</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type de frais</TableHead>
                  <TableHead className="w-16 text-right">Nb</TableHead>
                  <TableHead className="text-right">TTC</TableHead>
                  <TableHead className="text-right">TVA</TableHead>
                  <TableHead className="text-right">HT</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.by_type.map((b) => (
                  <TableRow key={b.type}>
                    <TableCell className="font-medium">{b.type}</TableCell>
                    <TableCell className="text-right text-muted-foreground">{b.count}</TableCell>
                    <TableCell className="text-right font-medium">{formatEUR(b.total_ttc)}</TableCell>
                    <TableCell className="text-right text-muted-foreground">{formatEUR(b.total_tva)}</TableCell>
                    <TableCell className="text-right">{formatEUR(b.total_ht)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={form.id ? 'Modifier la ligne' : 'Nouvelle dépense'}
        description="Saisissez le montant TTC et la TVA ; le HT est calculé automatiquement."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="date">Date</Label>
              <Input id="date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="justif">N° justif. (optionnel)</Label>
              <Input
                id="justif"
                type="number"
                min="1"
                value={form.justif_no}
                onChange={(e) => setForm({ ...form, justif_no: e.target.value })}
                placeholder="auto"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="label">Libellé</Label>
            <Input id="label" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Ex. restaurant, carburant…" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="type">Type de frais</Label>
            <Select id="type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} required>
              <option value="" disabled>
                Choisir…
              </option>
              {types.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="ttc">Montant TTC</Label>
              <Input id="ttc" type="number" step="0.01" min="0" value={form.amount_ttc} onChange={(e) => setForm({ ...form, amount_ttc: e.target.value })} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tva">Montant TVA</Label>
              <Input id="tva" type="number" step="0.01" min="0" value={form.amount_tva} onChange={(e) => setForm({ ...form, amount_tva: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Montant HT</Label>
              <div className="flex h-10 items-center rounded-md border border-input bg-muted px-3 text-sm">{formatEUR(ht)}</div>
            </div>
          </div>
          {formError && <p className="text-sm font-medium text-destructive">{formError}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Enregistrement…' : 'Enregistrer'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
