import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, isApiError, onUnauthenticated } from '@/lib/api';
import { can, type Permission } from '@/lib/permissions';
import type { Administrator } from './types';

export const sessionQueryKey = ['session', 'me'] as const;

export type SignedOutReason = 'expired' | 'signed-out';

export type SessionState =
  | { status: 'loading' }
  | { status: 'error'; error: unknown; retry: () => void }
  | { status: 'signed-out'; reason: SignedOutReason | null }
  | { status: 'signed-in'; admin: Administrator };

interface SessionContextValue {
  session: SessionState;
  /** Called by the sign-in flow once both factors pass. */
  signedIn: (admin: Administrator) => void;
  signOut: () => Promise<void>;
  can: (permission: Permission) => boolean;
}

const SessionContext = createContext<SessionContextValue | null>(null);

async function fetchMe(): Promise<Administrator | null> {
  try {
    return await api.get<Administrator>('/admin/auth/me');
  } catch (error) {
    if (isApiError(error) && error.kind === 'unauthenticated') return null;
    throw error;
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState<SignedOutReason | null>(null);
  const me = useQuery({
    queryKey: sessionQueryKey,
    queryFn: fetchMe,
    staleTime: Infinity,
    retry: false,
  });

  /** Drops the admin and every cached record, so no patient data outlives the session. */
  const clear = useCallback(
    (why: SignedOutReason) => {
      setReason(why);
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'session' });
      queryClient.setQueryData(sessionQueryKey, null);
    },
    [queryClient],
  );

  // A 401 on any request while signed in means the session ended (30 idle minutes, or
  // deactivated). On the sign-in screens there is no admin yet, so nothing happens here.
  useEffect(
    () =>
      onUnauthenticated(() => {
        if (queryClient.getQueryData(sessionQueryKey)) clear('expired');
      }),
    [clear, queryClient],
  );

  const signedIn = useCallback(
    (admin: Administrator) => {
      setReason(null);
      queryClient.setQueryData(sessionQueryKey, admin);
    },
    [queryClient],
  );

  const signOut = useCallback(async () => {
    try {
      await api.post('/admin/auth/logout');
    } catch (error) {
      // Already signed out on the server is fine; anything else still ends the local session.
      if (!isApiError(error) || error.kind !== 'unauthenticated')
        console.warn('Sign-out request failed');
    }
    clear('signed-out');
  }, [clear]);

  const session = useMemo<SessionState>(() => {
    if (me.isPending) return { status: 'loading' };
    if (me.isError) return { status: 'error', error: me.error, retry: () => void me.refetch() };
    if (me.data) return { status: 'signed-in', admin: me.data };
    return { status: 'signed-out', reason };
  }, [me, reason]);

  const value = useMemo<SessionContextValue>(
    () => ({
      session,
      signedIn,
      signOut,
      can: (permission) => session.status === 'signed-in' && can(session.admin.role, permission),
    }),
    [session, signedIn, signOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error('useSession must be used inside SessionProvider');
  return context;
}

/** For screens inside the protected area, where an admin is guaranteed. */
export function useAdmin(): Administrator {
  const { session } = useSession();
  if (session.status !== 'signed-in') throw new Error('useAdmin used outside a signed-in route');
  return session.admin;
}
