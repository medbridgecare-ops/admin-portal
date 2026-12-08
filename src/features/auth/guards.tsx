import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { Button, Notice, Spinner } from '@/design-system';
import { describeError } from '@/lib/api';
import type { Permission } from '@/lib/permissions';
import { useSession } from './session';

export interface ReturnState {
  from?: string;
}

function FullPage({ children }: { children: ReactNode }) {
  return <div className="grid min-h-dvh place-items-center p-6">{children}</div>;
}

/** Shown while the first screen's code downloads (route-level code splitting). */
export function LoadingScreen() {
  return (
    <FullPage>
      <Spinner label="Loading" className="text-ink-muted" />
    </FullPage>
  );
}

/** Protected area. A UX guard only; the API refuses unauthenticated requests itself. */
export function RequireSession() {
  const { session } = useSession();
  const location = useLocation();

  if (session.status === 'loading') {
    return (
      <FullPage>
        <Spinner label="Checking your session" className="text-ink-muted" />
      </FullPage>
    );
  }
  if (session.status === 'error') {
    return (
      <FullPage>
        <Notice
          tone="critical"
          title="Could not check your session"
          action={<Button onClick={session.retry}>Try again</Button>}
          className="max-w-md"
        >
          {describeError(session.error)}
        </Notice>
      </FullPage>
    );
  }
  if (session.status === 'signed-out') {
    const from = `${location.pathname}${location.search}`;
    return <Navigate to="/sign-in" replace state={{ from } satisfies ReturnState} />;
  }
  return <Outlet />;
}

/** Sign-in screens: an admin who is already signed in goes straight to the portal. */
export function RedirectIfSignedIn() {
  const { session } = useSession();
  const location = useLocation();
  if (session.status === 'signed-in') {
    const from = (location.state as ReturnState | null)?.from;
    return <Navigate to={from && from.startsWith('/') ? from : '/'} replace />;
  }
  return <Outlet />;
}

export function RequirePermission({ permission }: { permission: Permission }) {
  const { can } = useSession();
  return can(permission) ? <Outlet /> : <Navigate to="/forbidden" replace />;
}
