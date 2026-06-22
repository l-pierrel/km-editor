import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Car, MapPin, Route, BarChart3, LogOut, ReceiptText, Wallet } from 'lucide-react';

// Navigation à deux niveaux : onglets de 1er niveau (domaines) → sous-menu de pages.
const SECTIONS = [
  {
    key: 'km',
    label: 'Indemnités kilométriques',
    icon: Car,
    links: [
      // Données de référence à renseigner d'abord, puis la saisie des trajets.
      { to: '/adresses', label: 'Adresses', icon: MapPin },
      { to: '/profil', label: 'Mon véhicule', icon: Car },
      { to: '/trajets', label: 'Trajets', icon: Route },
      { to: '/rapport', label: 'Rapport', icon: BarChart3 },
    ],
  },
  {
    key: 'ndf',
    label: 'Notes de frais',
    icon: ReceiptText,
    links: [{ to: '/notes-de-frais', label: 'Saisie mensuelle', icon: ReceiptText }],
  },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const activeSection =
    SECTIONS.find((s) => s.links.some((l) => pathname.startsWith(l.to))) || SECTIONS[0];

  function handleLogout() {
    logout();
    navigate('/connexion');
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-2 font-semibold">
              <Wallet className="h-5 w-5" />
              <span>Gestion des frais</span>
            </div>
            <nav className="flex items-center gap-1.5 rounded-xl bg-muted/60 p-1">
              {SECTIONS.map((s) => {
                const Icon = s.icon;
                const isActive = s.key === activeSection.key;
                return (
                  <Link
                    key={s.key}
                    to={s.links[0].to}
                    className={cn(
                      'flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-all',
                      isActive
                        ? 'bg-primary text-primary-foreground shadow-sm ring-1 ring-primary/20'
                        : 'text-muted-foreground hover:bg-background hover:text-foreground hover:shadow-sm',
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {s.label}
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-muted-foreground sm:inline">{user?.email}</span>
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              <LogOut className="h-4 w-4" />
              Déconnexion
            </Button>
          </div>
        </div>
        {activeSection.links.length > 1 && (
        <div className="border-t bg-muted/20">
          <nav className="container flex h-12 items-center gap-1">
            {activeSection.links.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-secondary text-secondary-foreground'
                      : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                  )
                }
              >
                <Icon className="h-4 w-4" />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
        )}
      </header>
      <main className="container py-8">
        <Outlet />
      </main>
    </div>
  );
}
