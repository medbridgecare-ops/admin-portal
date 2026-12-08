import { useState, type ReactNode } from 'react';
import {
  Button,
  Checkbox,
  ConfirmDialog,
  Dialog,
  EmptyState,
  Field,
  Input,
  Notice,
  PageHeader,
  Pagination,
  SearchInput,
  SecretReveal,
  Select,
  Skeleton,
  SortableTh,
  StatusPill,
  statusIcons,
  Table,
  TBody,
  Td,
  Textarea,
  Th,
  THead,
  toast,
  Tr,
  type SortDirection,
} from '@/design-system';
import { useDocumentTitle } from '@/lib/use-document-title';

/*
 * Development-only reference for the shared design system (DEC-5). Not built into production.
 * Sample people below are invented.
 */

const swatches = [
  ['paper', 'bg-paper'],
  ['surface', 'bg-surface'],
  ['sunken', 'bg-sunken'],
  ['ink', 'bg-ink'],
  ['ink-muted', 'bg-ink-muted'],
  ['line', 'bg-line'],
  ['line-strong', 'bg-line-strong'],
  ['primary', 'bg-primary'],
  ['rail', 'bg-rail'],
  ['critical', 'bg-critical'],
] as const;

const people = [
  { name: 'Margaret Okafor', dob: '4 Jul 1941', status: 'active' },
  { name: 'Derek Hollis', dob: '19 Feb 1938', status: 'active' },
  { name: 'Iolanthe Pryce', dob: '2 Nov 1949', status: 'deactivated' },
] as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-line pt-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export default function DesignPreview() {
  useDocumentTitle('Design system');
  const [sort, setSort] = useState<{ field: string; direction: SortDirection }>({
    field: 'name',
    direction: 'asc',
  });
  const [page, setPage] = useState(2);
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<'confirm' | 'secret' | null>(null);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-6 py-10 lg:px-10">
      <PageHeader
        title="Medbridge design system"
        description="Tokens and components shared across Medbridge products. Development reference only."
        className="border-b-0"
        actions={
          <>
            <Button variant="secondary">Export</Button>
            <Button>Register patient</Button>
          </>
        }
      />

      <Section title="Colour">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {swatches.map(([name, cls]) => (
            <li key={name} className="flex flex-col gap-1.5 text-xs">
              <span className={`h-14 rounded-control border border-line ${cls}`} />
              {name}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Type">
        <div className="flex flex-col gap-2">
          <p className="text-2xl font-bold tracking-tight">Margaret Okafor, 85</p>
          <p className="text-xl font-semibold">Prescribed medication</p>
          <p className="text-lg font-semibold">Allergies</p>
          <p className="max-w-prose text-base">
            Atkinson Hyperlegible Next keeps similar characters apart: Il1 O0 rn m. That matters for
            names, dosages such as 0.5 mg and 5 mg, and dates like 01/11/2026.
          </p>
          <p className="text-sm text-ink-muted">Secondary text at 15px for dense screens.</p>
          <p className="font-mono text-xl font-semibold tracking-wider">K7QP-M3XW-9HTD</p>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Save changes</Button>
          <Button variant="secondary">Cancel</Button>
          <Button variant="ghost">Edit</Button>
          <Button variant="danger">Revoke code</Button>
          <Button pending>Saving</Button>
          <Button disabled>Unavailable</Button>
          <Button variant="link">View activity</Button>
          <Button size="sm" variant="secondary">
            Small
          </Button>
        </div>
      </Section>

      <Section title="Status">
        <div className="flex flex-wrap gap-2">
          <StatusPill tone="positive" icon={statusIcons.active}>
            Active
          </StatusPill>
          <StatusPill tone="neutral" icon={statusIcons.inactive}>
            Deactivated
          </StatusPill>
          <StatusPill tone="critical" icon={statusIcons.revoked}>
            Code revoked
          </StatusPill>
          <StatusPill tone="neutral" icon={statusIcons.none}>
            No code
          </StatusPill>
          <StatusPill tone="caution" icon={statusIcons.pending}>
            Awaiting review
          </StatusPill>
          <StatusPill tone="info" icon={statusIcons.info}>
            Draft
          </StatusPill>
        </div>
        <div className="flex flex-col gap-3">
          <Notice tone="critical" title="Allergies: penicillin (medication), latex (environmental)">
            Check before giving any medication.
          </Notice>
          <Notice tone="caution" title="Session ending soon">
            You will be signed out after 30 minutes without activity.
          </Notice>
          <Notice tone="positive" title="Caregiver created">
            An invitation was emailed to set a password.
          </Notice>
          <Notice tone="info">
            Fields are provisional until the client confirms the registration form.
          </Notice>
        </div>
      </Section>

      <Section title="Form">
        <form className="grid max-w-xl gap-5" onSubmit={(event) => event.preventDefault()}>
          <Field label="Full legal name" required>
            <Input autoComplete="off" defaultValue="Margaret Okafor" />
          </Field>
          <Field label="Preferred name" hint="What the patient likes to be called.">
            <Input autoComplete="off" />
          </Field>
          <Field label="Date of birth" required error="Enter a date that is not in the future.">
            <Input type="date" defaultValue="2030-01-01" />
          </Field>
          <Field label="Category" required>
            <Select defaultValue="">
              <option value="" disabled>
                Choose a category
              </option>
              <option>Medication</option>
              <option>Food</option>
              <option>Environmental</option>
            </Select>
          </Field>
          <Field label="Reaction">
            <Textarea rows={3} />
          </Field>
          <Checkbox label="I have saved this code somewhere safe" />
        </form>
      </Section>

      <Section title="Table">
        <div className="flex flex-wrap items-end gap-4">
          <SearchInput
            label="Search patients"
            placeholder="Name, phone or email"
            value={search}
            onSearch={setSearch}
            className="w-72"
          />
          <Field label="Status" hideRequirement className="w-44">
            <Select>
              <option>All</option>
              <option>Active</option>
              <option>Deactivated</option>
            </Select>
          </Field>
        </div>
        <div className="overflow-hidden rounded-surface border border-line bg-surface">
          <Table caption="Patients">
            <THead>
              <tr>
                <SortableTh
                  direction={sort.field === 'name' ? sort.direction : undefined}
                  onSort={(direction) => setSort({ field: 'name', direction })}
                >
                  Name
                </SortableTh>
                <SortableTh
                  direction={sort.field === 'dob' ? sort.direction : undefined}
                  onSort={(direction) => setSort({ field: 'dob', direction })}
                >
                  Date of birth
                </SortableTh>
                <Th>Status</Th>
              </tr>
            </THead>
            <TBody>
              {people.map((person) => (
                <Tr key={person.name} className="hover:bg-paper">
                  <Td className="font-semibold">
                    <a href="#table" className="text-primary underline-offset-4 hover:underline">
                      {person.name}
                    </a>
                  </Td>
                  <Td>{person.dob}</Td>
                  <Td>
                    {person.status === 'active' ? (
                      <StatusPill tone="positive" icon={statusIcons.active}>
                        Active
                      </StatusPill>
                    ) : (
                      <StatusPill tone="neutral" icon={statusIcons.inactive}>
                        Deactivated
                      </StatusPill>
                    )}
                  </Td>
                </Tr>
              ))}
              <Tr>
                <Td>
                  <Skeleton className="h-4 w-40" />
                </Td>
                <Td>
                  <Skeleton className="h-4 w-24" />
                </Td>
                <Td>
                  <Skeleton className="h-5 w-20 rounded-pill" />
                </Td>
              </Tr>
            </TBody>
          </Table>
          <Pagination
            page={page}
            lastPage={5}
            perPage={15}
            total={72}
            noun="patients"
            onPageChange={setPage}
            className="border-t border-line px-4 py-3"
          />
        </div>
        <div className="rounded-surface border border-line bg-surface">
          <EmptyState
            title="No patients match ‘Okafr’"
            action={<Button variant="secondary">Clear search</Button>}
          >
            Check the spelling, or search by phone number or email instead.
          </EmptyState>
        </div>
      </Section>

      <Section title="Dialogs and toasts">
        <div className="flex flex-wrap gap-3">
          <Button variant="danger" onClick={() => setDialog('confirm')}>
            Revoke code
          </Button>
          <Button variant="secondary" onClick={() => setDialog('secret')}>
            Show one-time code
          </Button>
          <Button variant="secondary" onClick={() => toast.success('Patient registered')}>
            Show toast
          </Button>
        </div>
        <ConfirmDialog
          open={dialog === 'confirm'}
          onOpenChange={(open) => setDialog(open ? 'confirm' : null)}
          title="Revoke Derek Hollis’s access code?"
          confirmLabel="Revoke code"
          tone="danger"
          onConfirm={() => {
            setDialog(null);
            toast.success('Access code revoked');
          }}
        >
          <p>The app signs out on every phone straight away, even with the right password.</p>
          <p>To let them back in, issue a new code.</p>
        </ConfirmDialog>
        <Dialog
          open={dialog === 'secret'}
          onOpenChange={(open) => setDialog(open ? 'secret' : null)}
          title="Access code for Derek Hollis"
          dismissible={false}
        >
          <SecretReveal
            secrets={['K7QP-M3XW-9HTD']}
            label="access code"
            instructions="Give this code to Derek in person or by phone. It is not emailed and cannot be shown again; if it is lost, issue a new one."
            acknowledgement="I have passed on or saved this code"
            onDone={() => setDialog(null)}
          />
        </Dialog>
      </Section>
    </div>
  );
}
