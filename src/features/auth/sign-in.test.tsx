import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { routes } from '@/app/router';
import { apiUrl, fail, ok } from '@/test/handlers';
import { renderRoutes } from '@/test/render';
import { server } from '@/test/server';
import type { Administrator } from './types';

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

const signedOut = http.get(apiUrl('/admin/auth/me'), () => fail(401, 'Unauthenticated'));
const loginAs = (step: 'setup' | 'challenge') =>
  http.post(apiUrl('/admin/auth/login'), () => ok({ two_factor: step }));

async function enterPassword(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText(/^Email/), 'ada@example.test');
  await user.type(screen.getByLabelText(/^Password/), 'correct horse battery');
  await user.click(screen.getByRole('button', { name: 'Continue' }));
}

describe('sign-in: password step', () => {
  it('checks the fields before sending', async () => {
    server.use(signedOut);
    const user = userEvent.setup();
    renderRoutes(routes, '/sign-in');
    await user.click(await screen.findByRole('button', { name: 'Continue' }));
    expect(await screen.findByText(/Enter an email address/)).toBeInTheDocument();
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Email/)).toHaveAttribute('aria-invalid', 'true');
  });

  it('explains refused credentials without saying which part was wrong, and clears the password', async () => {
    server.use(
      signedOut,
      http.post(apiUrl('/admin/auth/login'), () =>
        fail(422, 'Sign in failed', {
          credentials: ['These credentials do not match our records.'],
        }),
      ),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/sign-in');
    await enterPassword(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(/email or password is not correct/);
    expect(screen.getByLabelText(/^Password/)).toHaveValue('');
  });

  it('says how long to wait when rate limited', async () => {
    server.use(
      signedOut,
      http.post(apiUrl('/admin/auth/login'), () =>
        HttpResponse.json(
          { status: false, message: 'Too Many Attempts', data: null, meta: null, errors: null },
          { status: 429, headers: { 'Retry-After': '42' } },
        ),
      ),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/sign-in');
    await enterPassword(user);
    expect(await screen.findByRole('alert')).toHaveTextContent('Wait 42 seconds');
  });

  it('shows why the last session ended', async () => {
    server.use(
      http.get(apiUrl('/admin/auth/me'), () => ok(admin)),
      http.get(apiUrl('/admin/patients'), () => fail(401, 'Unauthenticated')),
    );
    const { router } = renderRoutes(routes, '/');
    await screen.findByRole('heading', {
      name: /^Good (morning|afternoon|evening), Ada$/,
      level: 1,
    });
    const { api } = await import('@/lib/api');
    await api.get('/admin/patients').catch(() => undefined);
    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'));
    expect(await screen.findByText(/Your session has ended/)).toBeInTheDocument();
  });
});

describe('sign-in: authenticator code', () => {
  it('signs in with a code and returns to the page the admin asked for', async () => {
    let sent: unknown;
    server.use(
      signedOut,
      loginAs('challenge'),
      http.post(apiUrl('/admin/auth/two-factor/challenge'), async ({ request }) => {
        sent = await request.json();
        return ok({ administrator: admin });
      }),
    );
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, '/forgotten-place');
    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'));
    await enterPassword(user);

    const heading = await screen.findByRole('heading', { name: 'Enter your authenticator code' });
    expect(heading).toHaveFocus();
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent(
      'Authenticator code',
    );
    await user.type(screen.getByLabelText(/^6-digit code/), '123 456');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/forgotten-place'));
    expect(sent).toEqual({ code: '123456' });
  });

  it('marks a wrong code on the field and clears it', async () => {
    server.use(
      signedOut,
      loginAs('challenge'),
      http.post(apiUrl('/admin/auth/two-factor/challenge'), () =>
        fail(422, 'Sign in failed', { code: ['The code is not correct.'] }),
      ),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/sign-in');
    await enterPassword(user);
    const field = await screen.findByLabelText(/^6-digit code/);
    await user.type(field, '000000');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText(/That code is not correct/)).toBeInTheDocument();
    expect(field).toHaveValue('');
    expect(field).toHaveAttribute('aria-invalid', 'true');
  });

  it('does not send a code that is not 6 digits', async () => {
    let calls = 0;
    server.use(
      signedOut,
      loginAs('challenge'),
      http.post(apiUrl('/admin/auth/two-factor/challenge'), () => {
        calls += 1;
        return ok({ administrator: admin });
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/sign-in');
    await enterPassword(user);
    await user.type(await screen.findByLabelText(/^6-digit code/), '1234');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText(/Enter the 6-digit code/)).toBeInTheDocument();
    expect(calls).toBe(0);
  });

  it('goes back to the password after the 10-minute window, with an explanation', async () => {
    server.use(
      signedOut,
      loginAs('challenge'),
      http.post(apiUrl('/admin/auth/two-factor/challenge'), () =>
        fail(401, 'Sign in again', { login: ['Your sign-in has expired.'] }),
      ),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/sign-in');
    await enterPassword(user);
    await user.type(await screen.findByLabelText(/^6-digit code/), '123456');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByText(/within 10 minutes/)).toBeInTheDocument();
  });

  it('accepts a recovery code and says how many are left', async () => {
    let sent: unknown;
    server.use(
      signedOut,
      loginAs('challenge'),
      http.post(apiUrl('/admin/auth/two-factor/challenge'), async ({ request }) => {
        sent = await request.json();
        return ok({ administrator: admin, recovery_codes_remaining: 2 });
      }),
    );
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, '/sign-in');
    await enterPassword(user);
    await user.click(await screen.findByRole('button', { name: 'Use a recovery code instead' }));
    const field = screen.getByLabelText(/^Recovery code/);
    await waitFor(() => expect(field).toHaveFocus());
    await user.type(field, ' abcde-fghij ');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('You have 2 recovery codes left')).toBeInTheDocument();
    expect(sent).toEqual({ recovery_code: 'abcde-fghij' });
    expect(router.state.location.pathname).toBe('/sign-in');
    await user.click(screen.getByRole('button', { name: 'Continue to the portal' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('switches to setup when the account has no authenticator yet (409)', async () => {
    server.use(
      signedOut,
      loginAs('challenge'),
      http.post(apiUrl('/admin/auth/two-factor/challenge'), () =>
        fail(409, 'Second factor not set up', { two_factor: ['Set up first.'] }),
      ),
      http.post(apiUrl('/admin/auth/two-factor/setup'), () =>
        ok({
          secret: 'JBSWY3DPEHPK3PXP',
          otpauth_url: 'otpauth://totp/Medbridge:ada?secret=JBSWY3DPEHPK3PXP',
        }),
      ),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/sign-in');
    await enterPassword(user);
    await user.type(await screen.findByLabelText(/^6-digit code/), '123456');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(
      await screen.findByRole('heading', { name: 'Set up your authenticator app' }),
    ).toBeInTheDocument();
  });
});

describe('sign-in: first-time authenticator setup', () => {
  const setup = http.post(apiUrl('/admin/auth/two-factor/setup'), () =>
    ok({
      secret: 'JBSWY3DPEHPK3PXP',
      otpauth_url: 'otpauth://totp/Medbridge:ada%40example.test?secret=JBSWY3DPEHPK3PXP',
    }),
  );

  it('shows a local QR code and key, then the recovery codes once, then the portal', async () => {
    let sent: unknown;
    server.use(
      signedOut,
      loginAs('setup'),
      setup,
      http.post(apiUrl('/admin/auth/two-factor/confirm'), async ({ request }) => {
        sent = await request.json();
        return ok({
          administrator: admin,
          recovery_codes: ['aaaaa-11111', 'bbbbb-22222', 'ccccc-33333', 'ddddd-44444'],
        });
      }),
    );
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, '/sign-in');
    await enterPassword(user);

    expect(
      await screen.findByRole('img', { name: 'QR code for your authenticator app' }),
    ).toBeInTheDocument();
    expect(screen.getByText('JBSW Y3DP EHPK 3PXP')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^6-digit code/), '654321');
    await user.click(screen.getByRole('button', { name: 'Confirm and sign in' }));
    expect(sent).toEqual({ code: '654321' });

    expect(
      await screen.findByRole('heading', { name: 'Save your recovery codes' }),
    ).toBeInTheDocument();
    expect(screen.getByText('ccccc-33333')).toBeInTheDocument();
    const done = screen.getByRole('button', { name: 'Continue to the portal' });
    expect(done).toBeDisabled();
    expect(router.state.location.pathname).toBe('/sign-in');

    await user.click(screen.getByLabelText('I have saved my recovery codes'));
    await user.click(done);
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(
      await screen.findByRole('heading', {
        name: /^Good (morning|afternoon|evening), Ada$/,
        level: 1,
      }),
    ).toBeInTheDocument();
  });

  it('marks a wrong confirmation code on the field', async () => {
    server.use(
      signedOut,
      loginAs('setup'),
      setup,
      http.post(apiUrl('/admin/auth/two-factor/confirm'), () =>
        fail(422, 'Sign in failed', { code: ['The code is not correct.'] }),
      ),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/sign-in');
    await enterPassword(user);
    await user.type(await screen.findByLabelText(/^6-digit code/), '111111');
    await user.click(screen.getByRole('button', { name: 'Confirm and sign in' }));
    expect(await screen.findByText(/That code is not correct/)).toBeInTheDocument();
  });

  it('offers to enter a code when the authenticator is already set up (409)', async () => {
    server.use(
      signedOut,
      loginAs('setup'),
      http.post(apiUrl('/admin/auth/two-factor/setup'), () =>
        fail(409, 'Second factor already set up', { two_factor: ['Enter a code.'] }),
      ),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/sign-in');
    await enterPassword(user);
    await user.click(await screen.findByRole('button', { name: 'Enter a code' }));
    expect(
      await screen.findByRole('heading', { name: 'Enter your authenticator code' }),
    ).toBeInTheDocument();
  });
});
