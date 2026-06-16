import { useCallback, useEffect, useState } from 'react';
import { api, downloadFile } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  BarChart3,
  ChevronDown,
  ChevronRight,
  ArrowRight,
  ArrowLeftRight,
  FileText,
  FileSpreadsheet,
  X,
} from 'lucide-react';

function monthLabel(ym) {
  const [y, m] = ym.split('-');
  const d = new Date(Number(y), Number(m) - 1, 1);
  return d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
}

function formatDate(iso) {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function formatEUR(n) {
  return (n || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
}

function MonthRow({ month }) {
  const [open, setOpen] = useState(false);

  return (
    <Card>
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between p-6 text-left">
        <div className="flex items-center gap-3">
          {open ? <ChevronDown className="h-5 w-5 text-muted-foreground" /> : <ChevronRight className="h-5 w-5 text-muted-foreground" />}
          <div>
            <div className="font-semibold capitalize">{monthLabel(month.month)}</div>
            <div className="text-sm text-muted-foreground">{month.trip_count} trajet(s)</div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-xl font-bold">{formatEUR(month.total_indemnity)}</div>
          <div className="text-xs text-muted-foreground">{month.total_km.toFixed(1)} km</div>
        </div>
      </button>
      {open && (
        <CardContent className="border-t pt-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-28">Date</TableHead>
                <TableHead>Trajet</TableHead>
                <TableHead className="text-right">Distance</TableHead>
                <TableHead className="text-right">Indemnité</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {month.trips.map((t) => (
                <TableRow key={t.id}>
                  <TableCell>{formatDate(t.date)}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {t.origin_alias}
                      {t.round_trip ? <ArrowLeftRight className="h-4 w-4 text-muted-foreground" /> : <ArrowRight className="h-4 w-4 text-muted-foreground" />}
                      {t.destination_alias}
                      {t.round_trip ? <Badge variant="secondary">A/R</Badge> : null}
                    </div>
                    {t.notes && <div className="text-xs text-muted-foreground">{t.notes}</div>}
                  </TableCell>
                  <TableCell className="text-right font-medium">{t.distance_km.toFixed(1)} km</TableCell>
                  <TableCell className="text-right font-medium">{formatEUR(t.indemnity)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      )}
    </Card>
  );
}

export default function Report() {
  const [summary, setSummary] = useState({ months: [], total_km: 0, total_indemnity: 0, trip_count: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [exporting, setExporting] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const qs = params.toString();
      setSummary(await api(`/reports/summary${qs ? `?${qs}` : ''}`));
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleExport(format) {
    setExporting(format);
    setError('');
    try {
      const params = new URLSearchParams({ format });
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      await downloadFile(`/reports/export?${params.toString()}`);
    } catch (e) {
      setError(e.message);
    } finally {
      setExporting(null);
    }
  }

  function resetFilter() {
    setFrom('');
    setTo('');
  }

  const hasFilter = from || to;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Rapport mensuel</h1>
        <p className="text-muted-foreground">
          Filtrez par période et exportez votre note de frais en PDF ou Excel.
        </p>
      </div>

      {error && <p className="text-sm font-medium text-destructive">{error}</p>}

      <Card>
        <CardContent className="flex flex-col gap-4 p-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-2">
              <Label htmlFor="from">Du</Label>
              <Input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-44" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="to">Au</Label>
              <Input id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-44" />
            </div>
            {hasFilter && (
              <Button variant="ghost" size="sm" onClick={resetFilter}>
                <X className="h-4 w-4" />
                Réinitialiser
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => handleExport('pdf')} disabled={!!exporting || summary.trip_count === 0}>
              <FileText className="h-4 w-4" />
              {exporting === 'pdf' ? 'Génération…' : 'Export PDF'}
            </Button>
            <Button variant="outline" onClick={() => handleExport('xlsx')} disabled={!!exporting || summary.trip_count === 0}>
              <FileSpreadsheet className="h-4 w-4" />
              {exporting === 'xlsx' ? 'Génération…' : 'Export Excel'}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" /> Synthèse
            </CardTitle>
            <CardDescription>
              {hasFilter ? 'Période filtrée' : 'Toutes périodes'} — {summary.months.length} mois avec activité
              {summary.profile && (
                <>
                  {' · '}
                  <a href="/profil" className="underline hover:text-foreground">
                    {summary.profile.label}
                  </a>
                </>
              )}
            </CardDescription>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold">{formatEUR(summary.total_indemnity)}</div>
            <div className="text-xs text-muted-foreground">
              {summary.total_km.toFixed(1)} km — {summary.trip_count} trajet(s)
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <p className="text-xs text-muted-foreground">
            Indemnité calculée au barème fiscal selon le cumul annuel de kilomètres, puis
            ventilée au prorata sur chaque trajet.
          </p>
        </CardContent>
      </Card>

      {loading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Chargement…</p>
      ) : summary.months.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            Aucun trajet {hasFilter ? 'sur la période sélectionnée' : 'enregistré'}.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {summary.months.map((m) => (
            <MonthRow key={m.month} month={m} />
          ))}
        </div>
      )}
    </div>
  );
}
