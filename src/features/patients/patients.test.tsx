import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { routes } from '@/app/router';
import type { Administrator } from '@/features/auth/types';
import type { Assignment } from '@/features/assignments/types';
import { ukToday } from '@/lib/format/dates';
import { apiUrl, fail, ok, okPage } from '@/test/handlers';
import { renderRoutes } from '@/test/render';
import { server } from '@/test/server';
import type { Allergy, Medication, Patient } from './types';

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

const patient = (overrides: Partial<Patient> = {}): Patient => ({
  id: 3,
  full_legal_name: 'Margaret Okafor',
  preferred_name: 'Maggie',
  date_of_birth: '1941-07-04',
  gender: null,
  phone: '0113 496 0000',
  email: null,
  status: 'active',
  created_at: '2026-11-02T10:00:00Z',
  ...overrides,
});

const penicillin: Allergy = {
  id: 11,
  patient_id: 3,
  substance: 'Penicillin',
  category: 'medication',
  reaction: 'Rash and swelling',
  created_at: '2026-11-02T10:00:00Z',
};

const metformin: Medication = {
  id: 21,
  patient_id: 3,
  name: 'Metformin',
  dosage: '500 mg',
  frequency: 'Twice a day',
  route: 'By mouth',
  support_level: 'needs_reminders',
  created_at: '2026-11-02T10:00:00Z',
};

const assignment = (overrides: Partial<Assignment> = {}): Assignment => ({
  id: 31,
  patient: { id: 3, full_legal_name: 'Margaret Okafor', preferred_name: 'Maggie' },
  caregiver: { id: 7, name: 'Sam Carter' },
  status: 'active',
  created_at: '2026-11-05T10:00:00Z',
  ended_at: null,
  ...overrides,
});

/** Counts requests per path, to check what is (and is not) read and logged. */
function counting() {
  const counts = new Map<string, number>();
  server.events.on('request:start', ({ request }) => {
    const path = new URL(request.url).pathname.replace('/api/v1', '');
    counts.set(path, (counts.get(path) ?? 0) + 1);
  });
  return (path: string) => counts.get(path) ?? 0;
}

function recordHandlers(
  options: { patient?: Patient; allergies?: Allergy[]; assignments?: Assignment[] } = {},
) {
  return [
    http.get(apiUrl('/admin/patients/3'), () => ok(options.patient ?? patient())),
    http.get(apiUrl('/admin/patients/3/medications'), () =>
      ok({ allergies: options.allergies ?? [penicillin], medications: [metformin] }),
    ),
    http.get(apiUrl('/admin/assignments'), () => okPage(options.assignments ?? [assignment()])),
  ];
}

beforeEach(() => {
  server.events.removeAllListeners();
  server.use(http.get(apiUrl('/admin/auth/me'), () => ok(admin)));
});

describe('patient list', () => {
  it('shows legal and preferred names, date of birth with age, and status', async () => {
    server.use(http.get(apiUrl('/admin/patients'), () => okPage([patient()])));
    renderRoutes(routes, '/patients');
    const link = await screen.findByRole('link', { name: 'Margaret Okafor' });
    const row = link.closest('tr')!;
    expect(within(row).getByText('Prefers Maggie')).toBeInTheDocument();
    expect(within(row).getByText('4 Jul 1941')).toBeInTheDocument();
    expect(within(row).getByText('Active')).toBeInTheDocument();
    expect(screen.getByText(/recorded as viewed in the activity log/)).toBeInTheDocument();
  });

  it('searches once after a pause, not on every key (each search logs views)', async () => {
    const searches: (string | null)[] = [];
    server.use(
      http.get(apiUrl('/admin/patients'), ({ request }) => {
        searches.push(new URL(request.url).searchParams.get('search'));
        return okPage([patient()]);
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/patients');
    await screen.findByRole('link', { name: 'Margaret Okafor' });
    await user.type(screen.getByLabelText('Search patients'), 'okafor');
    await waitFor(() => expect(searches).toContain('okafor'));
    expect(searches.filter((term) => term !== null)).toEqual(['okafor']);
  });
});

describe('registering a patient', () => {
  it('requires name and date of birth, refuses a future date, and sends blanks as null', async () => {
    let sent: unknown;
    server.use(
      http.post(apiUrl('/admin/patients'), async ({ request }) => {
        sent = await request.json();
        return ok(patient({ preferred_name: null, phone: null }), 'Created', { status: 201 });
      }),
      ...recordHandlers(),
    );
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, '/patients/new');
    await user.click(await screen.findByRole('button', { name: 'Register patient' }));
    expect(await screen.findByText('Enter the patient’s full legal name.')).toBeInTheDocument();
    expect(screen.getByText('Enter the date of birth.')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Preferred name/).closest('div')).toHaveTextContent('Optional');

    await user.type(screen.getByLabelText(/^Full legal name/), 'Margaret Okafor');
    const tomorrow = new Date(`${ukToday()}T12:00:00Z`);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    await user.type(screen.getByLabelText(/^Date of birth/), tomorrow.toISOString().slice(0, 10));
    await user.click(screen.getByRole('button', { name: 'Register patient' }));
    expect(
      await screen.findByText('The date of birth cannot be in the future.'),
    ).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/^Date of birth/));
    await user.type(screen.getByLabelText(/^Date of birth/), '1941-07-04');
    await user.click(screen.getByRole('button', { name: 'Register patient' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/patients/3'));
    expect(sent).toEqual({
      full_legal_name: 'Margaret Okafor',
      preferred_name: null,
      date_of_birth: '1941-07-04',
      gender: null,
      phone: null,
      email: null,
    });
  });
});

describe('patient record', () => {
  it('shows allergies first, reads allergies and medication in one request, and keeps the name out of the tab title', async () => {
    const count = counting();
    server.use(...recordHandlers());
    renderRoutes(routes, '/patients/3');
    const allergies = await screen.findByRole('heading', { name: 'Allergies' });
    const medications = screen.getByRole('heading', { name: 'Prescribed medication' });
    expect(
      allergies.compareDocumentPosition(medications) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByText('Penicillin')).toBeInTheDocument();
    expect(screen.getByText('Reaction: Rash and swelling')).toBeInTheDocument();
    expect(screen.getByText('Needs reminders')).toBeInTheDocument();
    expect(count('/admin/patients/3/medications')).toBe(1);
    expect(count('/admin/patients/3/allergies')).toBe(0);
    expect(count('/admin/patients/3/history')).toBe(0);
    expect(document.title).not.toContain('Okafor');
  });

  it('warns that an empty allergy list does not mean none', async () => {
    server.use(...recordHandlers({ allergies: [] }));
    renderRoutes(routes, '/patients/3');
    expect(await screen.findByText('No allergies recorded')).toBeInTheDocument();
    expect(screen.getByText(/does not mean the patient has none/)).toBeInTheDocument();
  });

  it('says clearly when allergies could not be loaded', async () => {
    server.use(...recordHandlers());
    // A later use() takes precedence over the default handler above.
    server.use(http.get(apiUrl('/admin/patients/3/medications'), () => fail(500, 'Server error')));
    renderRoutes(routes, '/patients/3');
    expect(
      await screen.findByText(/Do not assume the patient has no allergies/),
    ).toBeInTheDocument();
  });

  it('adds an allergy and shows it without reading the lists again', async () => {
    const count = counting();
    let sent: unknown;
    server.use(
      ...recordHandlers(),
      http.post(apiUrl('/admin/patients/3/allergies'), async ({ request }) => {
        sent = await request.json();
        return ok(
          { ...penicillin, id: 12, substance: 'Latex', category: 'environmental', reaction: null },
          'Created',
          { status: 201 },
        );
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/patients/3');
    await user.click(await screen.findByRole('button', { name: 'Add allergy' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add allergy' });
    await user.click(within(dialog).getByRole('button', { name: 'Add allergy' }));
    expect(
      await within(dialog).findByText('Enter what the patient is allergic to.'),
    ).toBeInTheDocument();
    expect(within(dialog).getByText('Choose a category.')).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText(/^Substance/), 'Latex');
    await user.selectOptions(within(dialog).getByLabelText(/^Category/), 'environmental');
    await user.click(within(dialog).getByRole('button', { name: 'Add allergy' }));

    expect(await screen.findByText('Latex')).toBeInTheDocument();
    expect(sent).toEqual({ substance: 'Latex', category: 'environmental', reaction: null });
    expect(count('/admin/patients/3/medications')).toBe(1);
  });

  it('sends only the changed field when editing a medication', async () => {
    let sent: unknown;
    server.use(
      ...recordHandlers(),
      http.patch(apiUrl('/admin/patients/3/medications/21'), async ({ request }) => {
        sent = await request.json();
        return ok({ ...metformin, dosage: '850 mg' });
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/patients/3');
    await user.click(await screen.findByRole('button', { name: 'Edit Metformin' }));
    const dose = within(await screen.findByRole('dialog')).getByLabelText(/^Dose/);
    await user.clear(dose);
    await user.type(dose, '850 mg');
    await user.click(screen.getByRole('button', { name: 'Save medication' }));
    expect(await screen.findByText(/850 mg/)).toBeInTheDocument();
    expect(sent).toEqual({ dosage: '850 mg' });
  });

  it('removes an allergy only after confirming', async () => {
    let removed = false;
    server.use(
      ...recordHandlers(),
      http.delete(apiUrl('/admin/patients/3/allergies/11'), () => {
        removed = true;
        return ok(null);
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/patients/3');
    await user.click(await screen.findByRole('button', { name: 'Remove Penicillin' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('record history keeps a note');
    expect(removed).toBe(false);
    await user.click(within(dialog).getByRole('button', { name: 'Remove allergy' }));
    await waitFor(() => expect(screen.queryByText('Penicillin')).not.toBeInTheDocument());
    expect(removed).toBe(true);
  });

  it('loads the record history only when asked, in plain words', async () => {
    const count = counting();
    server.use(
      ...recordHandlers(),
      http.get(apiUrl('/admin/patients/3/history'), () =>
        okPage([
          {
            id: 90,
            action: 'patient.medication.updated',
            actor: { user_id: 10, name: 'Ada Lovelace' },
            subject_type: 'patient_medication',
            subject_id: 21,
            metadata: { patient_id: 3, fields: ['dosage', 'support_level'] },
            ip_address: null,
            created_at: '2026-12-01T09:30:00Z',
          },
        ]),
      ),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/patients/3');
    await screen.findByRole('heading', { name: 'Record history' });
    expect(count('/admin/patients/3/history')).toBe(0);
    await user.click(screen.getByRole('button', { name: 'Show record history' }));
    expect(
      await screen.findByText('Changed a prescribed medication: dose, support needed'),
    ).toBeInTheDocument();
    expect(screen.getByText('1 Dec 2026, 09:30')).toBeInTheDocument();
    expect(count('/admin/patients/3/history')).toBe(1);
  });
});

describe('assignments on the patient record', () => {
  it('assigns an active caregiver found by search', async () => {
    let sent: unknown;
    let caregiverQuery: URLSearchParams | undefined;
    server.use(
      ...recordHandlers({ assignments: [] }),
      http.get(apiUrl('/admin/caregivers'), ({ request }) => {
        caregiverQuery = new URL(request.url).searchParams;
        return okPage([
          {
            id: 8,
            user_id: 80,
            name: 'Jo Price',
            email: 'jo@example.test',
            phone: '07700 900456',
            status: 'active',
            access_code_status: 'active',
            created_at: '2026-11-01T10:00:00Z',
          },
        ]);
      }),
      http.post(apiUrl('/admin/assignments'), async ({ request }) => {
        sent = await request.json();
        return ok(assignment({ caregiver: { id: 8, name: 'Jo Price' } }), 'Created', {
          status: 201,
        });
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/patients/3');
    expect(await screen.findByText('No caregivers assigned yet.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Assign caregiver' }));
    await user.click(await screen.findByRole('button', { name: 'Assign Jo Price' }));
    await waitFor(() => expect(sent).toEqual({ patient_id: 3, caregiver_id: 8 }));
    expect(caregiverQuery?.get('filter[status]')).toBe('active');
  });

  it('shows the API’s refusal when the pair is already assigned', async () => {
    server.use(
      ...recordHandlers({ assignments: [] }),
      http.get(apiUrl('/admin/caregivers'), () =>
        okPage([
          {
            id: 7,
            user_id: 70,
            name: 'Sam Carter',
            email: 'sam@example.test',
            phone: '07700 900123',
            status: 'active',
            access_code_status: 'active',
            created_at: '2026-11-01T10:00:00Z',
          },
        ]),
      ),
      http.post(apiUrl('/admin/assignments'), () =>
        fail(422, 'Validation failed', {
          caregiver_id: ['The caregiver is already assigned to this patient.'],
        }),
      ),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/patients/3');
    await user.click(await screen.findByRole('button', { name: 'Assign caregiver' }));
    await user.click(await screen.findByRole('button', { name: 'Assign Sam Carter' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('already assigned to this patient');
  });

  it('ends an assignment after confirming', async () => {
    let ended = false;
    server.use(
      ...recordHandlers(),
      http.delete(apiUrl('/admin/assignments/31'), () => {
        ended = true;
        return ok(assignment({ status: 'ended', ended_at: '2026-12-07T10:00:00Z' }));
      }),
    );
    const user = userEvent.setup();
    renderRoutes(routes, '/patients/3');
    await user.click(await screen.findByRole('button', { name: 'End assignment: Sam Carter' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('can no longer see this patient’s card');
    await user.click(within(dialog).getByRole('button', { name: 'End assignment' }));
    await waitFor(() => expect(ended).toBe(true));
  });

  it('on a deactivated patient: no new assignments, and a caution about current ones', async () => {
    server.use(...recordHandlers({ patient: patient({ status: 'deactivated' }) }));
    renderRoutes(routes, '/patients/3');
    expect(await screen.findByText('Still assigned')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Assign caregiver' })).not.toBeInTheDocument();
  });
});
