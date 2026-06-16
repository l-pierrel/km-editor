import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Car } from 'lucide-react';

// Options de puissance fiscale alignées sur les paliers du barème.
const POWER_OPTIONS = {
  car: [
    { value: 3, label: '3 CV et moins' },
    { value: 4, label: '4 CV' },
    { value: 5, label: '5 CV' },
    { value: 6, label: '6 CV' },
    { value: 7, label: '7 CV et plus' },
  ],
  motorcycle: [
    { value: 2, label: '1 ou 2 CV' },
    { value: 5, label: '3 à 5 CV' },
    { value: 6, label: 'Plus de 5 CV' },
  ],
};

export default function Profile() {
  const [category, setCategory] = useState('car');
  const [power, setPower] = useState(5);
  const [electric, setElectric] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const p = await api('/profile');
        setCategory(p.vehicle_category);
        setPower(p.fiscal_power || 5);
        setElectric(!!p.electric);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Au changement de catégorie, ramener la puissance sur une valeur valide du barème.
  function handleCategory(next) {
    setCategory(next);
    setSaved('');
    if (next !== 'moped') {
      const allowed = POWER_OPTIONS[next].map((o) => o.value);
      if (!allowed.includes(Number(power))) setPower(allowed[allowed.length > 2 ? 2 : 0]);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSaved('');
    try {
      await api('/profile', {
        method: 'PUT',
        body: { vehicle_category: category, fiscal_power: Number(power), electric },
      });
      setSaved('Profil enregistré.');
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  const showPower = category !== 'moped';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Mon véhicule</h1>
        <p className="text-muted-foreground">
          Ces informations déterminent le barème kilométrique appliqué à vos indemnités.
        </p>
      </div>

      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Car className="h-5 w-5" /> Barème kilométrique
          </CardTitle>
          <CardDescription>
            Barème fiscal officiel (DGFiP). La tranche dépend de la distance annuelle cumulée.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-4 text-sm text-muted-foreground">Chargement…</p>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="category">Catégorie de véhicule</Label>
                <Select id="category" value={category} onChange={(e) => handleCategory(e.target.value)}>
                  <option value="car">Voiture</option>
                  <option value="motorcycle">Motocyclette (&gt; 50 cm³)</option>
                  <option value="moped">Cyclomoteur (≤ 50 cm³)</option>
                </Select>
              </div>

              {showPower && (
                <div className="space-y-2">
                  <Label htmlFor="power">Puissance fiscale</Label>
                  <Select id="power" value={power} onChange={(e) => { setPower(Number(e.target.value)); setSaved(''); }}>
                    {POWER_OPTIONS[category].map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={electric}
                  onChange={(e) => { setElectric(e.target.checked); setSaved(''); }}
                  className="h-4 w-4 rounded border-input"
                />
                Véhicule 100 % électrique (majoration de 20 %)
              </label>

              {error && <p className="text-sm font-medium text-destructive">{error}</p>}
              {saved && <p className="text-sm font-medium text-emerald-600">{saved}</p>}

              <div className="flex justify-end">
                <Button type="submit" disabled={saving}>
                  {saving ? 'Enregistrement…' : 'Enregistrer'}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
