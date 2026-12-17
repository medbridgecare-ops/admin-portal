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
  preferred_languages: [],
  marital_status: null,
  living_arrangement: null,
  has_pets: null,
  address_line_1: null,
  address_line_2: null,
  city: null,
  county: null,
  postcode: null,
  access_notes: null,
  preferred_hospital_name: null,
  preferred_hospital_phone: null,
  code_status: null,
  advance_directive_location: null,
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
      preferred_languages: [],
      marital_status: null,
      living_arrangement: null,
      has_pets: null,
      address_line_1: null,
      address_line_2: null,
      city: null,
      county: null,
      postcode: null,
      access_notes: null,
      preferred_hospital_name: null,
      preferred_hospital_phone: null,
      code_status: null,
      advance_directive_location: null,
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

describe('contacts, diagnoses, professionals and assessments', () => {
  const daughter = {
    id: 41,
    patient_id: 3,
    full_name: 'Grace Okafor',
    relationship: 'Daughter',
    phone: '07700 900123',
    alternative_phone: null,
    email: 'grace@example.test',
    address: null,
    is_decision_maker: true,
    is_family_update_recipient: false,
    is_billing_contact: false,
    emergency_priority: 1,
    created_at: '2026-12-14T10:00:00Z',
  };

  async function open(button: string) {
    const user = userEvent.setup();
    renderRoutes(routes, '/patients/3');
    // The first wait covers loading the whole record page, which is slow under a full run.
    await user.click(await screen.findByRole('button', { name: button }, { timeout: 5000 }));
    return user;
  }

  it('reads none of them until asked, because each read is logged as a view', async () => {
    server.use(...recordHandlers());
    const count = counting();
    renderRoutes(routes, '/patients/3');
    await screen.findByRole('button', { name: 'Show contacts' });
    await screen.findByText('Penicillin');
    for (const path of ['contacts', 'diagnoses', 'healthcare-professionals', 'assessments'])
      expect(count(`/admin/patients/3/${path}`)).toBe(0);
  });

  it('lists contacts with their roles', async () => {
    server.use(
      ...recordHandlers(),
      http.get(apiUrl('/admin/patients/3/contacts'), () => ok([daughter])),
    );
    await open('Show contacts');
    expect(await screen.findByText('Grace Okafor')).toBeInTheDocument();
    expect(screen.getByText('Emergency contact 1')).toBeInTheDocument();
    expect(screen.getByText('Primary decision maker')).toBeInTheDocument();
  });

  it('puts the API’s refusal of a shared emergency priority on the field', async () => {
    server.use(
      ...recordHandlers(),
      http.get(apiUrl('/admin/patients/3/contacts'), () => ok([])),
      http.post(apiUrl('/admin/patients/3/contacts'), () =>
        fail(422, 'Validation failed', {
          emergency_priority: ['Another emergency contact already has this priority.'],
        }),
      ),
    );
    const user = await open('Show contacts');
    await user.click(await screen.findByRole('button', { name: 'Add contact' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add contact' });
    await user.type(within(dialog).getByLabelText(/^Name/), 'Tunde Okafor');
    await user.type(within(dialog).getByLabelText(/^Relationship/), 'Son');
    await user.type(within(dialog).getByLabelText(/^Phone/), '07700 900456');
    await user.selectOptions(within(dialog).getByLabelText(/^Emergency contact order/), '1');
    await user.click(within(dialog).getByRole('button', { name: 'Add contact' }));
    expect(
      await within(dialog).findByText('Another emergency contact already has this priority.'),
    ).toBeInTheDocument();
  });

  it('sends only what changed when a contact is edited', async () => {
    let sent: unknown;
    server.use(
      ...recordHandlers(),
      http.get(apiUrl('/admin/patients/3/contacts'), () => ok([daughter])),
      http.patch(apiUrl('/admin/patients/3/contacts/41'), async ({ request }) => {
        sent = await request.json();
        return ok({ ...daughter, is_billing_contact: true });
      }),
    );
    const user = await open('Show contacts');
    await user.click(await screen.findByRole('button', { name: 'Edit Grace Okafor' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByLabelText('Billing contact'));
    await user.click(within(dialog).getByRole('button', { name: 'Save contact' }));
    await waitFor(() => expect(sent).toEqual({ is_billing_contact: true }));
  });

  it('removes a diagnosis only after confirmation', async () => {
    let removed = false;
    server.use(
      ...recordHandlers(),
      http.get(apiUrl('/admin/patients/3/diagnoses'), () =>
        ok([{ id: 51, patient_id: 3, condition: 'Type 2 diabetes', type: 'primary' }]),
      ),
      http.delete(apiUrl('/admin/patients/3/diagnoses/51'), () => {
        removed = true;
        return ok(null);
      }),
    );
    const user = await open('Show diagnoses');
    await user.click(await screen.findByRole('button', { name: 'Remove Type 2 diabetes' }));
    expect(removed).toBe(false);
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Remove diagnosis' }));
    await waitFor(() => expect(screen.queryByText('Type 2 diabetes')).not.toBeInTheDocument());
    expect(removed).toBe(true);
  });

  it('adds a GP', async () => {
    let sent: unknown;
    const gp = {
      type: 'gp',
      full_name: 'Dr Patel',
      speciality: null,
      organisation: 'Headingley Surgery',
      phone: '0113 496 0999',
    };
    server.use(
      ...recordHandlers(),
      http.get(apiUrl('/admin/patients/3/healthcare-professionals'), () => ok([])),
      http.post(apiUrl('/admin/patients/3/healthcare-professionals'), async ({ request }) => {
        sent = await request.json();
        return ok({ id: 61, patient_id: 3, ...gp });
      }),
    );
    const user = await open('Show healthcare professionals');
    await user.click(await screen.findByRole('button', { name: 'Add healthcare professional' }));
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText(/^Type/), 'gp');
    await user.type(within(dialog).getByLabelText(/^Name/), gp.full_name);
    await user.type(within(dialog).getByLabelText(/^Practice/), gp.organisation);
    await user.type(within(dialog).getByLabelText(/^Phone/), gp.phone);
    await user.click(within(dialog).getByRole('button', { name: 'Add healthcare professional' }));
    expect(await screen.findByText('Headingley Surgery')).toBeInTheDocument();
    expect(sent).toEqual(gp);
  });

  it('records an assessment with only the activities that were assessed', async () => {
    let sent: unknown;
    server.use(
      ...recordHandlers(),
      http.get(apiUrl('/admin/patients/3/assessments'), () => okPage([])),
      http.post(apiUrl('/admin/patients/3/assessments'), async ({ request }) => {
        sent = await request.json();
        return ok({ id: 71 }, 'Created', { status: 201 });
      }),
    );
    const user = await open('Show assessments');
    await user.click(await screen.findByRole('button', { name: 'Record assessment' }));
    const dialog = await screen.findByRole('dialog', { name: 'Record assessment' });
    await user.selectOptions(within(dialog).getByLabelText('Bathing'), 'partial_assistance');
    await user.type(within(dialog).getByLabelText(/^Falls/), '2');
    await user.click(within(dialog).getByRole('button', { name: 'Record assessment' }));
    await waitFor(() =>
      expect(sent).toEqual({
        assessed_on: ukToday(),
        activities: { bathing: 'partial_assistance' },
        mobility_aids: null,
        falls_past_six_months: 2,
        weight_bearing_status: null,
        dietary_restrictions: null,
        cognitive_status: null,
        behavioural_status: null,
        sensory_impairments: null,
      }),
    );
  });

  it('shows the assessment date as recorded, without a time-zone shift', async () => {
    server.use(
      ...recordHandlers(),
      http.get(apiUrl('/admin/patients/3/assessments'), () =>
        okPage([{ id: 71, patient_id: 3, assessed_on: '2026-12-10', activities: null }]),
      ),
    );
    await open('Show assessments');
    expect(await screen.findByText('10 Dec 2026')).toBeInTheDocument();
  });

  it('shows the API’s refusal of an assessment with no findings', async () => {
    server.use(
      ...recordHandlers(),
      http.get(apiUrl('/admin/patients/3/assessments'), () => okPage([])),
      http.post(apiUrl('/admin/patients/3/assessments'), () =>
        fail(422, 'Validation failed', { activities: ['Record at least one finding.'] }),
      ),
    );
    const user = await open('Show assessments');
    await user.click(await screen.findByRole('button', { name: 'Record assessment' }));
    const dialog = await screen.findByRole('dialog', { name: 'Record assessment' });
    await user.click(within(dialog).getByRole('button', { name: 'Record assessment' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Record at least one finding.',
    );
  });

  it('sends only the new patient fields that changed', async () => {
    let sent: unknown;
    const current = patient({ preferred_languages: ['English'], city: 'Leeds' });
    server.use(
      ...recordHandlers({ patient: current }),
      http.patch(apiUrl('/admin/patients/3'), async ({ request }) => {
        sent = await request.json();
        return ok({ ...current, preferred_languages: ['English', 'Yoruba'], has_pets: false });
      }),
    );
    const user = await open('Edit details');
    const dialog = await screen.findByRole('dialog', { name: 'Edit details' });
    const languages = within(dialog).getByLabelText(/^Preferred languages/);
    await user.clear(languages);
    await user.type(languages, 'English, Yoruba');
    await user.selectOptions(within(dialog).getByLabelText(/^Pets in the home/), 'no');
    await user.click(within(dialog).getByRole('button', { name: 'Save details' }));
    await waitFor(() =>
      expect(sent).toEqual({ preferred_languages: ['English', 'Yoruba'], has_pets: false }),
    );
  });
});
