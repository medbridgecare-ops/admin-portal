import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { routes } from '@/app/router';
import { apiUrl, fail, ok } from '@/test/handlers';
import { renderRoutes } from '@/test/render';
import { server } from '@/test/server';

const signedOut = http.get(apiUrl('/admin/auth/me'), () => fail(401, 'Unauthenticated'));

describe('forgot password', () => {
  it('gives the same answer for any address and never says whether it exists', async () => {
    let sent: unknown;
    server.use(
      signedOut,
      http.post(apiUrl('/admin/auth/password/forgot'), async ({ request }) => {
        sent = await request.json();
        return ok(null, 'If that address belongs to an admin account, a reset link has been sent');
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/sign-in');
    await user.click(await screen.findByRole('link', { name: 'Forgot your password?' }));
    // Pages load on demand: wait for the new page, not the sign-in page's own Email field.
    await screen.findByRole('heading', { name: 'Reset your password' });
    await user.type(screen.getByLabelText(/^Email/), 'someone@example.test');
    await user.click(screen.getByRole('button', { name: 'Send reset link' }));

    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument();
    expect(screen.getByText(/If/)).toHaveTextContent(
      'If someone@example.test belongs to a Medbridge admin account',
    );
    expect(sent).toEqual({ email: 'someone@example.test' });
  });

  it('explains a rate limit', async () => {
    server.use(
      signedOut,
      http.post(apiUrl('/admin/auth/password/forgot'), () => fail(429, 'Too Many Attempts')),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/forgot-password');
    await user.type(await screen.findByLabelText(/^Email/), 'someone@example.test');
    await user.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts');
  });
});

describe('set password', () => {
  const link = '/set-password?token=abc123&email=new.admin%40example.test';

  it('explains an incomplete link', async () => {
    server.use(signedOut);
    renderRoutes(routes, '/set-password?token=abc123');
    expect(
      await screen.findByRole('heading', { name: 'This link is incomplete' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Request a new link' })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
  });

  it('checks length and that both passwords match before sending', async () => {
    let calls = 0;
    server.use(
      signedOut,
      http.post(apiUrl('/admin/auth/password/reset'), () => {
        calls += 1;
        return ok(null);
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, link);
    expect(await screen.findByDisplayValue('new.admin@example.test')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/^New password/), 'short');
    await user.type(screen.getByLabelText(/^Confirm new password/), 'different');
    await user.click(screen.getByRole('button', { name: 'Set password' }));
    expect(await screen.findByText('Use at least 12 characters.')).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/^New password/));
    await user.type(screen.getByLabelText(/^New password/), 'long enough password');
    await user.click(screen.getByRole('button', { name: 'Set password' }));
    expect(await screen.findByText(/passwords do not match/)).toBeInTheDocument();
    expect(calls).toBe(0);
  });

  it('sets the password and sends the admin to sign in with a confirmation', async () => {
    let sent: unknown;
    server.use(
      signedOut,
      http.post(apiUrl('/admin/auth/password/reset'), async ({ request }) => {
        sent = await request.json();
        return ok(null, 'Password set successfully');
      }),
    );
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, link);
    await user.type(await screen.findByLabelText(/^New password/), 'paper river lantern');
    await user.type(screen.getByLabelText(/^Confirm new password/), 'paper river lantern');
    await user.click(screen.getByRole('button', { name: 'Set password' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'));
    expect(await screen.findByText(/Your password is set/)).toBeInTheDocument();
    expect(sent).toEqual({
      token: 'abc123',
      email: 'new.admin@example.test',
      password: 'paper river lantern',
      password_confirmation: 'paper river lantern',
    });
  });

  it('explains an expired or used link', async () => {
    server.use(
      signedOut,
      http.post(apiUrl('/admin/auth/password/reset'), () =>
        fail(422, 'Password not changed', { token: ['This link is invalid or has expired.'] }),
      ),
    );
    const user = userEvent.setup();
    renderRoutes(routes, link);
    await user.type(await screen.findByLabelText(/^New password/), 'paper river lantern');
    await user.type(screen.getByLabelText(/^Confirm new password/), 'paper river lantern');
    await user.click(screen.getByRole('button', { name: 'Set password' }));
    expect(
      await screen.findByRole('heading', { name: 'This link has expired' }),
    ).toBeInTheDocument();
  });

  it('shows the password toggle as a pressed button', async () => {
    server.use(signedOut);
    const user = userEvent.setup();
    renderRoutes(routes, link);
    const field = await screen.findByLabelText(/^New password/);
    const [toggle] = screen.getAllByRole('button', { name: 'Show password' });
    expect(field).toHaveAttribute('type', 'password');
    await user.click(toggle!);
    expect(field).toHaveAttribute('type', 'text');
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
  });
});
