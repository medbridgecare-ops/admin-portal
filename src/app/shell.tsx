import { LogOut, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, useNavigation } from 'react-router';
import { Button, cn } from '@/design-system';
import { useAdmin, useSession } from '@/features/auth/session';
import { ROLE_LABELS } from '@/features/auth/types';
import { navigation } from './navigation';
import { Wordmark } from './wordmark';

/**
 * While the next page's code downloads, the current page stays on screen. A thin bar along the
 * top says something is happening, but only if it takes longer than 200ms (IMP-40).
 */
function PageLoading() {
  const loading = useNavigation().state === 'loading';
  if (!loading) return null;
  return (
    <div
      role="progressbar"
      aria-label="Loading page"
      className="fixed inset-x-0 top-0 z-50 h-1 animate-appear-late bg-primary"
    />
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const { can } = useSession();
  const items = navigation.filter((item) => !item.permission || can(item.permission));
  return (
    <ul className="flex flex-col gap-0.5">
      {items.map(({ to, label, icon: Icon, end }) => (
        <li key={to}>
          <NavLink
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'relative flex min-h-10 items-center gap-3 rounded-control px-3 text-sm font-semibold transition-colors',
                isActive
                  ? 'bg-rail-raised text-rail-ink before:absolute before:inset-y-2 before:-left-3 before:w-1 before:rounded-r-pill before:bg-rail-focus'
                  : 'text-rail-muted hover:bg-rail-raised/60 hover:text-rail-ink',
              )
            }
          >
            <Icon aria-hidden className="size-[1.125rem] shrink-0" />
            {label}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

function AccountBlock() {
  const admin = useAdmin();
  const { signOut } = useSession();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);

  return (
    <div className="flex flex-col gap-3 border-t border-rail-raised pt-4">
      <div className="flex min-w-0 flex-col px-3">
        <span className="truncate text-sm font-semibold text-rail-ink">{admin.name}</span>
        <span className="text-xs text-rail-muted">{ROLE_LABELS[admin.role]}</span>
      </div>
      <button
        type="button"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          await signOut();
          navigate('/sign-in', { replace: true });
        }}
        className="flex min-h-10 items-center gap-3 rounded-control px-3 text-sm font-semibold text-rail-muted hover:bg-rail-raised/60 hover:text-rail-ink disabled:opacity-60"
      >
        <LogOut aria-hidden className="size-[1.125rem]" />
        {pending ? 'Signing out…' : 'Sign out'}
      </button>
    </div>
  );
}

/**
 * Desktop-first layout (PRD): a fixed ink rail at 1024px and wider; below that, a top bar
 * with a menu that opens the same navigation.
 */
export function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const [menuPath, setMenuPath] = useState(pathname);

  // Close the menu after navigating.
  if (pathname !== menuPath) {
    setMenuPath(pathname);
    setMenuOpen(false);
  }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_1fr]">
      <a
        href="#main"
        className="sr-only z-50 rounded-control bg-surface px-4 py-2 font-semibold text-primary focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to main content
      </a>

      {/* Rail, 1024px and wider */}
      <aside
        data-surface="rail"
        className="sticky top-0 hidden h-dvh flex-col gap-8 bg-rail px-3 py-6 lg:flex"
      >
        <div className="px-3">
          <Wordmark />
        </div>
        <nav aria-label="Main" className="flex-1 overflow-y-auto">
          <NavList />
        </nav>
        <AccountBlock />
      </aside>

      {/* Top bar, narrower than 1024px */}
      <header data-surface="rail" className="sticky top-0 z-30 bg-rail lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <Wordmark />
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            onClick={() => setMenuOpen((open) => !open)}
            className="text-rail-ink hover:bg-rail-raised"
          >
            {menuOpen ? <X /> : <Menu />}
            Menu
          </Button>
        </div>
        {menuOpen ? (
          <div
            id="mobile-nav"
            className="flex flex-col gap-4 border-t border-rail-raised px-3 py-4"
          >
            <nav aria-label="Main">
              <NavList onNavigate={() => setMenuOpen(false)} />
            </nav>
            <AccountBlock />
          </div>
        ) : null}
      </header>

      <PageLoading />
      <main id="main" tabIndex={-1} className="min-w-0 px-6 py-8 focus:outline-none lg:px-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
