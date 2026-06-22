import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { MapPin, Plus, Pencil, Trash2, AlertTriangle } from 'lucide-react';

export default function Addresses() {
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [alias, setAlias] = useState('');
  const [label, setLabel] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  // Évite de relancer une recherche juste après avoir choisi une suggestion.
  const skipNextSearch = useRef(false);

  async function load() {
    setLoading(true);
    try {
      setAddresses(await api('/addresses'));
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

  // Autocomplétion débouncée sur l'adresse saisie (ignorée hors dialogue).
  useEffect(() => {
    if (!dialogOpen) return;
    if (skipNextSearch.current) {
      skipNextSearch.current = false;
      return;
    }
    const q = label.trim();
    if (q.length < 3) {
      setSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const results = await api(`/addresses/search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        setSuggestions(results);
        setShowSuggestions(true);
      } catch {
        // requête annulée ou service indisponible : on ignore
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [label, dialogOpen]);

  function resetSuggestions() {
    setSuggestions([]);
    setShowSuggestions(false);
    skipNextSearch.current = true;
  }

  function openCreate() {
    setEditing(null);
    setAlias('');
    setLabel('');
    setFormError('');
    resetSuggestions();
    setDialogOpen(true);
  }

  function openEdit(addr) {
    setEditing(addr);
    setAlias(addr.alias);
    setLabel(addr.label);
    setFormError('');
    resetSuggestions();
    setDialogOpen(true);
  }

  function pickSuggestion(value) {
    skipNextSearch.current = true;
    setLabel(value);
    setSuggestions([]);
    setShowSuggestions(false);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      if (editing) await api(`/addresses/${editing.id}`, { method: 'PUT', body: { alias, label } });
      else await api('/addresses', { method: 'POST', body: { alias, label } });
      setDialogOpen(false);
      await load();
    } catch (e) {
      setFormError(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(addr) {
    if (!confirm(`Supprimer l'adresse « ${addr.alias} » ?`)) return;
    try {
      await api(`/addresses/${addr.id}`, { method: 'DELETE' });
      await load();
    } catch (e) {
      alert(e.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Adresses</h1>
          <p className="text-muted-foreground">Vos lieux enregistrés (domicile, clients…) réutilisables dans les trajets.</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Nouvelle adresse
        </Button>
      </div>

      {error && <p className="text-sm font-medium text-destructive">{error}</p>}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" /> Carnet d'adresses
          </CardTitle>
          <CardDescription>{addresses.length} adresse(s) enregistrée(s)</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Chargement…</p>
          ) : addresses.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Aucune adresse. Ajoutez votre domicile et vos clients pour commencer.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Alias</TableHead>
                  <TableHead>Adresse</TableHead>
                  <TableHead className="w-28">Localisée</TableHead>
                  <TableHead className="w-28 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {addresses.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">{a.alias}</TableCell>
                    <TableCell className="text-muted-foreground">{a.label}</TableCell>
                    <TableCell>
                      {a.lat != null ? (
                        <Badge variant="secondary">Oui</Badge>
                      ) : (
                        <Badge variant="destructive" className="gap-1">
                          <AlertTriangle className="h-3 w-3" /> Non
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(a)} aria-label="Modifier">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(a)} aria-label="Supprimer">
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
        title={editing ? "Modifier l'adresse" : 'Nouvelle adresse'}
        description="L'adresse est localisée automatiquement via OpenStreetMap pour calculer les distances."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="alias">Alias</Label>
            <Input id="alias" value={alias} onChange={(e) => setAlias(e.target.value)} placeholder="Domicile, Client n°1…" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="label">Adresse complète</Label>
            <div className="relative">
              <Input
                id="label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                placeholder="12 rue de la Paix, 75002 Paris"
                autoComplete="off"
                required
              />
              {showSuggestions && suggestions.length > 0 && (
                <ul className="absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-md border bg-popover py-1 shadow-md">
                  {suggestions.map((s) => (
                    <li key={s}>
                      <button
                        type="button"
                        // onMouseDown : se déclenche avant le onBlur de l'input.
                        onMouseDown={(e) => {
                          e.preventDefault();
                          pickSuggestion(s);
                        }}
                        className="flex w-full items-start gap-2 px-3 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                      >
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                        {s}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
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
