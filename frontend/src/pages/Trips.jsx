import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Route, Plus, Trash2, ArrowRight, ArrowLeftRight } from 'lucide-react';

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default function Trips() {
  const [trips, setTrips] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [date, setDate] = useState(todayISO());
  const [originId, setOriginId] = useState('');
  const [destId, setDestId] = useState('');
  const [roundTrip, setRoundTrip] = useState(false);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  async function load() {
    setLoading(true);
    try {
      const [t, a] = await Promise.all([api('/trips'), api('/addresses')]);
      setTrips(t);
      setAddresses(a);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const totalKm = useMemo(() => trips.reduce((s, t) => s + t.distance_km, 0), [trips]);
  const locatable = addresses.filter((a) => a.lat != null);

  function openCreate() {
    setDate(todayISO());
    setOriginId('');
    setDestId('');
    setRoundTrip(false);
    setNotes('');
    setFormError('');
    setDialogOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      await api('/trips', {
        method: 'POST',
        body: { date, origin_id: Number(originId), destination_id: Number(destId), round_trip: roundTrip, notes },
      });
      setDialogOpen(false);
      await load();
    } catch (e) {
      setFormError(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(trip) {
    if (!confirm('Supprimer ce trajet ?')) return;
    try {
      await api(`/trips/${trip.id}`, { method: 'DELETE' });
      await load();
    } catch (e) {
      alert(e.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Trajets</h1>
          <p className="text-muted-foreground">Saisissez vos déplacements ; la distance est calculée automatiquement.</p>
        </div>
        <Button onClick={openCreate} disabled={locatable.length < 2}>
          <Plus className="h-4 w-4" />
          Nouveau trajet
        </Button>
      </div>

      {error && <p className="text-sm font-medium text-destructive">{error}</p>}

      {locatable.length < 2 && (
        <Card>
          <CardContent className="py-6 text-sm text-muted-foreground">
            Il faut au moins <strong>deux adresses localisées</strong> pour créer un trajet. Rendez-vous dans l'onglet{' '}
            <strong>Adresses</strong> pour les ajouter.
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Route className="h-5 w-5" /> Historique des trajets
            </CardTitle>
            <CardDescription>{trips.length} trajet(s)</CardDescription>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold">{totalKm.toFixed(1)} km</div>
            <div className="text-xs text-muted-foreground">Total cumulé</div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Chargement…</p>
          ) : trips.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Aucun trajet enregistré pour le moment.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-28">Date</TableHead>
                  <TableHead>Trajet</TableHead>
                  <TableHead className="w-24 text-right">Distance</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {trips.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell>{formatDate(t.date)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 font-medium">
                        {t.origin_alias}
                        {t.round_trip ? <ArrowLeftRight className="h-4 w-4 text-muted-foreground" /> : <ArrowRight className="h-4 w-4 text-muted-foreground" />}
                        {t.destination_alias}
                        {t.round_trip ? <Badge variant="secondary">Aller-retour</Badge> : null}
                      </div>
                      {t.notes && <div className="text-xs text-muted-foreground">{t.notes}</div>}
                    </TableCell>
                    <TableCell className="text-right font-medium">{t.distance_km.toFixed(1)} km</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(t)} aria-label="Supprimer">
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

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Nouveau trajet"
        description="La distance routière est calculée via OpenStreetMap (OSRM)."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="date">Date</Label>
            <Input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="origin">Départ</Label>
              <Select id="origin" value={originId} onChange={(e) => setOriginId(e.target.value)} required>
                <option value="" disabled>
                  Choisir…
                </option>
                {locatable.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.alias}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="dest">Destination</Label>
              <Select id="dest" value={destId} onChange={(e) => setDestId(e.target.value)} required>
                <option value="" disabled>
                  Choisir…
                </option>
                {locatable.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.alias}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={roundTrip} onChange={(e) => setRoundTrip(e.target.checked)} className="h-4 w-4 rounded border-input" />
            Aller-retour (distance doublée)
          </label>
          <div className="space-y-2">
            <Label htmlFor="notes">Note (facultatif)</Label>
            <Input id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Motif du déplacement…" />
          </div>
          {formError && <p className="text-sm font-medium text-destructive">{formError}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Calcul en cours…' : 'Enregistrer'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
