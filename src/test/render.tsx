import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { beforeAll } from 'vitest';
import { Providers } from '@/app/providers';
import { createQueryClient } from '@/lib/query/query-client';

async function preload(routes: RouteObject[]): Promise<void> {
  await Promise.all(
    routes.map(async (route) => {
      if (typeof route.lazy === 'function') await route.lazy();
      if (route.children) await preload(route.children);
    }),
  );
}

/*
 * Pages load on demand (route-level code splitting). In tests the first import of a page is
 * transformed on the fly and can outlast Testing Library's waits, so every page is imported
 * once before the file's tests run. Only files that render routes import this module.
 */
beforeAll(async () => {
  const { routes } = await import('@/app/router');
  await preload(routes);
}, 30_000);

/** Renders routes inside the real providers, starting at `path`. */
export function renderRoutes(routes: RouteObject[], path = '/') {
  const client = createQueryClient();
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const result = render(
    <Providers client={client}>
      <RouterProvider router={router} />
    </Providers>,
  );
  return { ...result, router, client };
}

/** Renders a single element at `/` with routing available (for hooks that read the URL). */
export function renderWithRouter(element: ReactElement, path = '/') {
  return renderRoutes([{ path: '*', element }], path);
}
