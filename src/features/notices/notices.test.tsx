import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { routes } from '@/app/router';
import type { Administrator } from '@/features/auth/types';
import { apiUrl, fail, ok, okPage } from '@/test/handlers';
import { renderRoutes } from '@/test/render';
import { server } from '@/test/server';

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

const notice = {
  id: 5,
  title: 'Office closed on Christmas Day',
  body: 'The on-call number is unchanged.',
  posted_by: { id: 10, name: 'Ada Lovelace' },
  created_at: '2026-12-17T10:00:00Z',
};

/** The first wait in each test covers loading the page, which is slow under a full run. */
const slow = { timeout: 5000 };

beforeEach(() => {
  server.use(http.get(apiUrl('/admin/auth/me'), () => ok(admin)));
});

describe('notice board', () => {
  it('lists notices newest first, with the message and who posted it', async () => {
    let query: URLSearchParams | undefined;
    server.use(
      http.get(apiUrl('/admin/notices'), ({ request }) => {
        query = new URL(request.url).searchParams;
        return okPage([notice]);
      }),
    );
    renderRoutes(routes, '/notices');
    expect(await screen.findByText(notice.title, {}, slow)).toBeInTheDocument();
    expect(screen.getByText(notice.body)).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Ada Lovelace' })).toBeInTheDocument();
    expect(query?.get('sort')).toBe('-created_at');
  });

  it('sends the search from the address to the API', async () => {
    let query: URLSearchParams | undefined;
    server.use(
      http.get(apiUrl('/admin/notices'), ({ request }) => {
        query = new URL(request.url).searchParams;
        return okPage([]);
      }),
    );
    renderRoutes(routes, '/notices?search=parking');
    expect(await screen.findByText('No notices match ‘parking’', {}, slow)).toBeInTheDocument();
    expect(query?.get('search')).toBe('parking');
  });
});

describe('posting a notice', () => {
  async function fillIn() {
    const user = userEvent.setup();
    const view = renderRoutes(routes, '/notices/new');
    await user.type(await screen.findByLabelText(/^Title/, {}, slow), notice.title);
    await user.type(screen.getByLabelText(/^Message/), notice.body);
    await user.click(screen.getByRole('button', { name: 'Review notice' }));
    const dialog = await screen.findByRole('dialog', { name: 'Post this notice?' });
    return { user, dialog, ...view };
  }

  it('sends nothing until the admin confirms', async () => {
    let posts = 0;
    server.use(
      http.post(apiUrl('/admin/notices'), () => {
        posts += 1;
        return ok(notice);
      }),
    );
    const { user, dialog } = await fillIn();
    expect(dialog).toHaveTextContent('cannot be edited or withdrawn');
    await user.click(within(dialog).getByRole('button', { name: 'Keep editing' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(posts).toBe(0);
    expect(screen.getByLabelText(/^Title/)).toHaveValue(notice.title);
  });

  it('posts once on confirmation and returns to the list', async () => {
    const sent: unknown[] = [];
    server.use(
      http.get(apiUrl('/admin/notices'), () => okPage([notice])),
      http.post(apiUrl('/admin/notices'), async ({ request }) => {
        sent.push(await request.json());
        return ok(notice, 'Created', { status: 201 });
      }),
    );
    const { user, dialog, router } = await fillIn();
    await user.click(within(dialog).getByRole('button', { name: 'Post notice' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/notices'));
    expect(sent).toEqual([{ title: notice.title, body: notice.body }]);
  });

  it('keeps the text and shows the error if posting fails', async () => {
    server.use(http.post(apiUrl('/admin/notices'), () => fail(500, 'Server error')));
    const { user, dialog } = await fillIn();
    await user.click(within(dialog).getByRole('button', { name: 'Post notice' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The server had a problem');
    expect(screen.getByLabelText(/^Message/)).toHaveValue(notice.body);
  });

  it('asks for a title and message before offering to post', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, '/notices/new');
    await user.click(await screen.findByRole('button', { name: 'Review notice' }, slow));
    expect(await screen.findByText('Enter a title.')).toBeInTheDocument();
    expect(screen.getByText('Enter the message.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
