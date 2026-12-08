import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { Link } from 'react-router';
import { describe, expect, it } from 'vitest';
import { RequireSession } from '@/features/auth/guards';
import type { Administrator } from '@/features/auth/types';
import { apiUrl, ok } from '@/test/handlers';
import { renderRoutes } from '@/test/render';
import { server } from '@/test/server';
import routerSource from './router.tsx?raw';
import { AppShell } from './shell';

const admin: Administrator = {
  id: 1,
  user_id: 10,
  name: 'Ada Lovelace',
  email: 'ada@example.test',
  role: 'administrator',
  status: 'active',
  two_factor_enabled: true,
  created_at: '2026-12-01T09:00:00Z',
};

describe('route-level code splitting', () => {
  it('shows a loading bar while the next page downloads, keeping the current page', async () => {
    server.use(http.get(apiUrl('/admin/auth/me'), () => ok(admin)));
    const user = userEvent.setup();
    renderRoutes([
      {
        element: <RequireSession />,
        children: [
          {
            element: <AppShell />,
            children: [
              { index: true, element: <Link to="/slow">Open the slow page</Link> },
              // A page whose code never arrives.
              { path: '/slow', lazy: () => new Promise(() => undefined) },
            ],
          },
        ],
      },
    ]);
    expect(screen.queryByRole('progressbar', { name: 'Loading page' })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('link', { name: 'Open the slow page' }));
    expect(await screen.findByRole('progressbar', { name: 'Loading page' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open the slow page' })).toBeInTheDocument();
  });

  it('keeps every page out of the router’s static imports', () => {
    const staticImports = [...routerSource.matchAll(/^import .* from '([^']+)';$/gm)].map(
      (match) => match[1],
    );
    // Status pages render before any page and stay in the main bundle on purpose.
    const pageImports = staticImports.filter(
      (path) => path?.includes('/pages/') && !path.endsWith('/status-pages'),
    );
    expect(pageImports).toEqual([]);
  });
});
