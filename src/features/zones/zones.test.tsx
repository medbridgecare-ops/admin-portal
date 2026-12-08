import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '@/app/router';
import { entryDetail } from '@/features/activity-log/describe';
import type { ActivityEntry } from '@/features/activity-log/types';
import type { Administrator } from '@/features/auth/types';
import type { Caregiver } from '@/features/caregivers/types';
import { apiUrl, fail, ok, okPage } from '@/test/handlers';
import { renderRoutes } from '@/test/render';
import { server } from '@/test/server';
import { boundaryFrom, MAX_POSITIONS, positionCount, sameBoundary } from './boundary';
import { shapeProblem } from './components/zone-form';
import type { ZoneMapProps } from './components/zone-map';
import type { Boundary, Zone } from './types';

/*
 * jsdom cannot lay out a map, so the map is a stand-in that lists the zones it was given and
 * "draws" a fixed square. The real map is checked in a browser (IMP-45).
 */
vi.mock('./components/zone-map', () => ({
  ZoneMap: ({ label, zones = [], highlightedId, onZoneSelect, edit }: ZoneMapProps) => (
    <div role="region" aria-label={label}>
      <ul aria-label="Zones on the map">
        {zones.map((zone) => (
          <li key={zone.id}>
            <button type="button" onClick={() => onZoneSelect?.(zone.id)}>
              {zone.name}
              {zone.id === highlightedId ? ' (highlighted)' : ''}
            </button>
          </li>
        ))}
      </ul>
      {edit ? (
        <>
          <button
            type="button"
            onClick={() =>
              edit.onChange({
                type: 'MultiPolygon',
                coordinates: [
                  [
                    [
                      [-0.2, 51.5],
                      [-0.1, 51.5],
                      [-0.1, 51.6],
                      [-0.2, 51.5],
                    ],
                  ],
                ],
              })
            }
          >
            Draw a square
          </button>
          <button type="button" onClick={() => edit.onChange(null)}>
            Delete every area
          </button>
        </>
      ) : null}
    </div>
  ),
}));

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

const square: Boundary = {
  type: 'MultiPolygon',
  coordinates: [
    [
      [
        [-0.2, 51.5],
        [-0.1, 51.5],
        [-0.1, 51.6],
        [-0.2, 51.5],
      ],
    ],
  ],
};

const original: Boundary = {
  type: 'MultiPolygon',
  coordinates: [
    [
      [
        [-1, 52],
        [-0.9, 52],
        [-0.9, 52.1],
        [-1, 52],
      ],
    ],
  ],
};

const zone = (overrides: Partial<Zone> = {}): Zone => ({
  id: 3,
  name: 'Riverside',
  version: 1,
  version_id: 30,
  boundary: original,
  caregiver_ids: [],
  created_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-02T10:00:00Z',
  ...overrides,
});

const caregiver = (overrides: Partial<Caregiver> = {}): Caregiver => ({
  id: 7,
  user_id: 70,
  name: 'Sam Carter',
  email: 'sam@example.test',
  phone: '07700 900123',
  status: 'active',
  access_code_status: 'active',
  created_at: '2026-11-20T10:00:00Z',
  ...overrides,
});

beforeEach(() => {
  server.use(http.get(apiUrl('/admin/auth/me'), () => ok(admin)));
});

describe('boundaries', () => {
  it('closes rings, rounds to six places and joins shapes into one MultiPolygon', () => {
    const boundary = boundaryFrom([
      {
        type: 'Polygon',
        coordinates: [
          [
            [-0.12345678, 51.1],
            [-0.1, 51.2],
            [-0.2, 51.3],
          ],
        ],
      },
      { type: 'MultiPolygon', coordinates: original.coordinates },
    ]);
    expect(boundary).toEqual({
      type: 'MultiPolygon',
      coordinates: [
        [
          [
            [-0.123457, 51.1],
            [-0.1, 51.2],
            [-0.2, 51.3],
            [-0.123457, 51.1],
          ],
        ],
        original.coordinates[0],
      ],
    });
    expect(boundaryFrom([])).toBeNull();
    expect(
      sameBoundary(
        boundaryFrom([{ type: 'Polygon', coordinates: original.coordinates[0]! }]),
        original,
      ),
    ).toBe(true);
  });

  it('refuses a missing shape or one with more corners than the API accepts', () => {
    expect(shapeProblem(null)).toBe('Draw the zone on the map.');
    expect(shapeProblem(square)).toBeNull();
    const ring = Array.from({ length: MAX_POSITIONS + 1 }, (_, index) => [index / 1e4, 51]);
    const big: Boundary = { type: 'MultiPolygon', coordinates: [[ring]] };
    expect(positionCount(big)).toBe(MAX_POSITIONS + 1);
    expect(shapeProblem(big)).toMatch(/5,001 corners\. Use 5,000 or fewer/);
  });
});

describe('zones list', () => {
  it('lists zones with their caregivers, linked to the map', async () => {
    let search: string | null = null;
    server.use(
      http.get(apiUrl('/admin/service-areas'), ({ request }) => {
        search = new URL(request.url).searchParams.get('search');
        return okPage([
          zone({ caregiver_ids: [7, 8] }),
          zone({
            id: 4,
            name: 'Hilltop',
            boundary: {
              type: 'MultiPolygon',
              coordinates: [...square.coordinates, ...original.coordinates],
            },
          }),
        ]);
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/zones');
    const list = await screen.findByRole('list', { name: 'Zones' });
    expect(within(list).getByRole('link', { name: /Riverside/ })).toHaveAttribute(
      'href',
      '/zones/3',
    );
    expect(within(list).getByText('2 caregivers')).toBeInTheDocument();
    expect(within(list).getByText('No caregivers, 2 separate areas')).toBeInTheDocument();

    const map = screen.getByRole('region', { name: 'Map of the zones in the list' });
    await user.hover(within(list).getByRole('link', { name: /Hilltop/ }));
    expect(within(map).getByRole('button', { name: 'Hilltop (highlighted)' })).toBeInTheDocument();

    await user.type(screen.getByRole('searchbox', { name: 'Search zones' }), 'hill');
    await waitFor(() => expect(search).toBe('hill'));
  });

  it('opens a zone clicked on the map', async () => {
    server.use(
      http.get(apiUrl('/admin/service-areas'), () => okPage([zone()])),
      http.get(apiUrl('/admin/service-areas/3'), () => ok(zone())),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/zones');
    const map = await screen.findByRole('region', { name: 'Map of the zones in the list' });
    await user.click(await within(map).findByRole('button', { name: 'Riverside' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Riverside' })).toBeInTheDocument();
  });

  it('invites drawing the first zone', async () => {
    renderRoutes(routes, '/zones');
    expect(await screen.findByText('No zones yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Draw a zone' })).toHaveAttribute('href', '/zones/new');
  });
});

describe('new zone', () => {
  it('needs a name and an outline, then saves both and opens the zone', async () => {
    let sent: unknown;
    server.use(
      http.post(apiUrl('/admin/service-areas'), async ({ request }) => {
        sent = await request.json();
        return ok(zone({ id: 9, name: 'Northgate', boundary: square }), 'Created', { status: 201 });
      }),
      http.get(apiUrl('/admin/service-areas/9'), () =>
        ok(zone({ id: 9, name: 'Northgate', boundary: square })),
      ),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/zones/new');
    await user.click(await screen.findByRole('button', { name: 'Save zone' }));
    expect(await screen.findByText('Enter a name for the zone.')).toBeInTheDocument();
    expect(screen.getByText('Draw the zone on the map.')).toBeInTheDocument();
    expect(sent).toBeUndefined();

    await user.type(screen.getByLabelText(/^Name/), '  Northgate ');
    await user.click(screen.getByRole('button', { name: 'Draw a square' }));
    expect(screen.queryByText('Draw the zone on the map.')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save zone' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Northgate' })).toBeInTheDocument();
    expect(sent).toEqual({ name: 'Northgate', boundary: square });
  });

  it('puts a taken name on the field and explains crossing edges', async () => {
    let attempt = 0;
    server.use(
      http.post(apiUrl('/admin/service-areas'), () => {
        attempt += 1;
        return attempt === 1
          ? fail(422, 'The given data was invalid.', {
              name: ['A zone with this name already exists.'],
            })
          : fail(422, 'The given data was invalid.', {
              boundary: ['The boundary must be a valid shape whose edges do not cross.'],
            });
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/zones/new');
    await user.type(await screen.findByLabelText(/^Name/), 'Riverside');
    await user.click(screen.getByRole('button', { name: 'Draw a square' }));
    await user.click(screen.getByRole('button', { name: 'Save zone' }));
    expect(await screen.findByText('A zone with this name already exists.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save zone' }));
    expect(
      await screen.findByText(
        'Two edges of the outline cross. Move the corners so the outline does not cross itself.',
      ),
    ).toBeInTheDocument();
  });

  it('asks before leaving with an unsaved outline', async () => {
    server.use(http.get(apiUrl('/admin/service-areas'), () => okPage([zone()])));
    const user = userEvent.setup();
    renderRoutes(routes, '/zones/new');
    await user.click(await screen.findByRole('button', { name: 'Draw a square' }));
    await user.click(screen.getByRole('link', { name: 'Cancel' }));
    const dialog = await screen.findByRole('dialog', {
      name: 'Leave without saving the shape?',
    });
    await user.click(within(dialog).getByRole('button', { name: 'Leave without saving' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Zones' })).toBeInTheDocument();
  });
});

describe('zone page', () => {
  it('lists its caregivers, renames it and saves only a changed outline', async () => {
    const patches: unknown[] = [];
    let current = zone({ caregiver_ids: [7, 8] });
    server.use(
      http.get(apiUrl('/admin/service-areas/3'), () => ok(current)),
      http.get(apiUrl('/admin/caregivers/7'), () => ok(caregiver())),
      http.get(apiUrl('/admin/caregivers/8'), () =>
        ok(caregiver({ id: 8, name: 'Jo Price', status: 'deactivated' })),
      ),
      http.patch(apiUrl('/admin/service-areas/3'), async ({ request }) => {
        const body = (await request.json()) as Partial<Zone>;
        patches.push(body);
        current = { ...current, ...body, version: body.boundary ? 2 : current.version };
        return ok(current);
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/zones/3');
    const people = await screen.findByRole('list', { name: 'Caregivers in this zone' });
    expect(await within(people).findByRole('link', { name: 'Sam Carter' })).toHaveAttribute(
      'href',
      '/caregivers/7',
    );
    expect(await within(people).findByText('Deactivated')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Rename' }));
    const rename = await screen.findByRole('dialog', { name: 'Rename zone' });
    await user.clear(within(rename).getByLabelText(/^Name/));
    await user.type(within(rename).getByLabelText(/^Name/), 'Riverside East');
    await user.click(within(rename).getByRole('button', { name: 'Rename zone' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Riverside East' }),
    ).toBeInTheDocument();

    expect(screen.queryByRole('button', { name: 'Save outline' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Draw a square' }));
    await user.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(screen.queryByRole('button', { name: 'Save outline' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Draw a square' }));
    await user.click(screen.getByRole('button', { name: 'Save outline' }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Save outline' })).not.toBeInTheDocument(),
    );
    expect(patches).toEqual([{ name: 'Riverside East' }, { boundary: square }]);
  });

  it('will not save an empty outline', async () => {
    let patched = false;
    server.use(
      http.get(apiUrl('/admin/service-areas/3'), () => ok(zone())),
      http.patch(apiUrl('/admin/service-areas/3'), () => {
        patched = true;
        return ok(zone());
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/zones/3');
    await user.click(await screen.findByRole('button', { name: 'Delete every area' }));
    await user.click(screen.getByRole('button', { name: 'Save outline' }));
    expect(await screen.findByText('Draw the zone on the map.')).toBeInTheDocument();
    expect(patched).toBe(false);
  });

  it('removes the zone after saying what happens to its caregivers', async () => {
    let removed = false;
    server.use(
      http.get(apiUrl('/admin/service-areas/3'), () => ok(zone({ caregiver_ids: [7] }))),
      http.get(apiUrl('/admin/caregivers/7'), () => ok(caregiver())),
      http.delete(apiUrl('/admin/service-areas/3'), () => {
        removed = true;
        return ok(null, 'Removed');
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/zones/3');
    await user.click(await screen.findByRole('button', { name: 'Remove zone' }));
    const dialog = await screen.findByRole('dialog', { name: 'Remove Riverside?' });
    expect(dialog).toHaveTextContent('1 caregiver will no longer have this zone.');
    await user.click(within(dialog).getByRole('button', { name: 'Remove zone' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Zones' })).toBeInTheDocument();
    expect(removed).toBe(true);
  });

  it('shows not found for a removed zone', async () => {
    server.use(http.get(apiUrl('/admin/service-areas/3'), () => fail(404, 'Not found.')));
    renderRoutes(routes, '/zones/3');
    expect(await screen.findByRole('heading', { name: /not found/i })).toBeInTheDocument();
  });
});

describe('caregiver zones', () => {
  it('shows the caregiver’s zones and sets exactly the ones ticked', async () => {
    let sent: unknown;
    let theirs = [zone()];
    const all = [zone({ id: 4, name: 'Hilltop' }), zone(), zone({ id: 5, name: 'Old Town' })];
    server.use(
      http.get(apiUrl('/admin/caregivers/7'), () => ok(caregiver())),
      http.get(apiUrl('/admin/assignments'), () => okPage([])),
      http.get(apiUrl('/admin/leave-requests'), () => okPage([])),
      http.get(apiUrl('/admin/service-areas'), ({ request }) =>
        new URL(request.url).searchParams.get('filter[caregiver_id]') === '7'
          ? okPage(theirs)
          : okPage(all),
      ),
      http.put(apiUrl('/admin/caregivers/7/service-areas'), async ({ request }) => {
        sent = await request.json();
        theirs = [all[0]!, all[2]!];
        return ok({ caregiver_id: 7, service_areas: [] });
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/caregivers/7');
    const current = await screen.findByRole('list', { name: 'Zones for Sam Carter' });
    expect(within(current).getByRole('link', { name: 'Riverside' })).toHaveAttribute(
      'href',
      '/zones/3',
    );

    await user.click(screen.getByRole('button', { name: 'Change zones' }));
    const dialog = await screen.findByRole('dialog', { name: 'Choose Sam Carter’s zones' });
    expect(await within(dialog).findByRole('checkbox', { name: 'Riverside' })).toBeChecked();
    await user.click(within(dialog).getByRole('checkbox', { name: 'Riverside' }));
    await user.click(within(dialog).getByRole('checkbox', { name: 'Old Town' }));
    await user.click(within(dialog).getByRole('checkbox', { name: 'Hilltop' }));
    expect(within(dialog).getByText('2 zones chosen.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Save zones' }));

    const updated = await screen.findByRole('list', { name: 'Zones for Sam Carter' });
    expect(await within(updated).findByRole('link', { name: 'Old Town' })).toBeInTheDocument();
    expect(sent).toEqual({ service_area_ids: [4, 5] });
  });
});

describe('activity log wording', () => {
  const entry = (action: string, metadata: Record<string, unknown>): ActivityEntry =>
    ({ id: 1, action, metadata, subject_type: 'service_area', subject_id: 3 }) as ActivityEntry;

  it('describes zone changes without values', () => {
    expect(
      entryDetail(entry('service_area.updated', { fields: ['name', 'boundary'], version: 2 })),
    ).toBe('Changed: name, outline');
    expect(entryDetail(entry('service_area.removed', { caregiver_ids: [7, 8] }))).toBe(
      'Taken off 2 caregivers',
    );
    expect(
      entryDetail(entry('caregiver.service_areas_changed', { added: [4, 5], removed: [3] })),
    ).toBe('Added 2 zones, removed 1 zone');
    expect(entryDetail(entry('caregiver.service_areas_changed', { added: [], removed: [3] }))).toBe(
      'Removed 1 zone',
    );
  });
});
