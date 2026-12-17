import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useParams } from 'react-router';
import {
  Button,
  ConfirmDialog,
  Dialog,
  Notice,
  PageHeader,
  Skeleton,
  toast,
} from '@/design-system';
import { describeError, isApiError } from '@/lib/api';
import { formErrorFrom } from '@/lib/api/form-errors';
import { DetailRow, RecordSection } from '@/lib/ui/record';
import { formatDate } from '@/lib/format/dates';
import { useDocumentTitle } from '@/lib/use-document-title';
import { NotFoundPage } from '@/app/pages/status-pages';
import { ScheduleLink } from '@/features/scheduling/schedule-link';
import { ActivityLink } from '@/features/activity-log/activity-link';
import { AssignmentsPanel } from '@/features/assignments/assignments-panel';
import { LeavePanel } from '@/features/leave/components/leave-panel';
import { CaregiverZonesPanel } from '@/features/zones/components/caregiver-zones-panel';
import {
  useCaregiver,
  useIssueCode,
  useRevokeCode,
  useSetCaregiverActive,
  useUpdateCaregiver,
} from '../api';
import { CaregiverFields, caregiverFields, caregiverSchema } from '../components/caregiver-fields';
import { AccountStatus, CodeStatus } from '../components/caregiver-status';
import { CodeReveal } from '../components/code-reveal';
import type { Caregiver, CaregiverInput } from '../types';
import { BackToCaregivers } from './new-caregiver-page';

/** A refused action that has no field to attach to. */
function actionError(error: unknown): string {
  if (isApiError(error) && error.kind === 'conflict' && error.hasKey('caregiver'))
    return 'This caregiver is deactivated. Reactivate them before issuing a code.';
  return describeError(error);
}

function EditDetailsDialog({
  caregiver,
  open,
  onOpenChange,
}: {
  caregiver: Caregiver;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const update = useUpdateCaregiver(caregiver.id);
  const [formError, setFormError] = useState<string | null>(null);
  const initial = { name: caregiver.name, email: caregiver.email, phone: caregiver.phone };
  const form = useForm<CaregiverInput>({ resolver: zodResolver(caregiverSchema), values: initial });

  const submit = form.handleSubmit((values) => {
    setFormError(null);
    const changes = Object.fromEntries(
      caregiverFields
        .filter((field) => values[field] !== initial[field])
        .map((field) => [field, values[field]]),
    ) as Partial<CaregiverInput>;
    if (Object.keys(changes).length === 0) return onOpenChange(false);
    update.mutate(changes, {
      onSuccess: () => {
        toast.success('Details saved');
        onOpenChange(false);
      },
      onError: (error) => setFormError(formErrorFrom(error, form.setError, caregiverFields)),
    });
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (update.isPending) return;
        if (!next) {
          form.reset(initial);
          setFormError(null);
        }
        onOpenChange(next);
      }}
      title="Edit details"
      footer={
        <>
          <Button
            variant="secondary"
            disabled={update.isPending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="submit" form="edit-caregiver" pending={update.isPending}>
            Save details
          </Button>
        </>
      }
    >
      <form id="edit-caregiver" noValidate onSubmit={submit} className="flex flex-col gap-5">
        {formError ? (
          <Notice tone="critical" role="alert" title="The details were not saved">
            {formError}
          </Notice>
        ) : null}
        <CaregiverFields
          form={form}
          emailHint="Changing it signs the caregiver out of the app. Any password link sent to the old address stops working."
        />
      </form>
    </Dialog>
  );
}

type Confirm = 'reissue' | 'revoke' | 'deactivate' | 'reactivate' | null;

function CaregiverRecord({ caregiver }: { caregiver: Caregiver }) {
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [newCode, setNewCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const issue = useIssueCode(caregiver.id);
  const revoke = useRevokeCode(caregiver.id);
  const setActive = useSetCaregiverActive(caregiver.id);
  const active = caregiver.status === 'active';
  const code = caregiver.access_code_status;
  const first = caregiver.name.split(' ')[0] ?? caregiver.name;

  const run = (action: () => Promise<unknown>, done: string) => {
    setError(null);
    action()
      .then(() => toast.success(done))
      .catch((failure: unknown) => setError(actionError(failure)))
      .finally(() => setConfirm(null));
  };

  const issueCode = () => {
    setError(null);
    issue.mutate(undefined, {
      onSuccess: (result) => setNewCode(result.access_code),
      onError: (failure) => setError(actionError(failure)),
      onSettled: () => setConfirm(null),
    });
  };

  const codeText = !active
    ? `${first} cannot use the app while their account is deactivated. Reactivate the account to issue a new code.`
    : code === 'active'
      ? `${first} can open the Medbridge app with their code.`
      : code === 'revoked'
        ? `The code was revoked. ${first} cannot open the app until you issue a new one.`
        : `${first} has no access code yet, so cannot open the app.`;

  return (
    <>
      <PageHeader
        before={<BackToCaregivers />}
        title={caregiver.name}
        actions={
          <>
            <ScheduleLink type="caregiver" id={caregiver.id} />
            <ActivityLink type="caregiver" id={caregiver.id} />
          </>
        }
        description={
          <span className="mt-1 flex flex-wrap gap-2">
            <AccountStatus status={caregiver.status} />
            <CodeStatus status={code} accountActive={active} />
          </span>
        }
      />

      {error ? (
        <Notice tone="critical" role="alert" title="That did not work">
          {error}
        </Notice>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-2">
        <RecordSection
          id="details"
          title="Details"
          actions={
            <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
              Edit details
            </Button>
          }
        >
          <dl className="flex flex-col gap-3">
            <DetailRow term="Email">{caregiver.email}</DetailRow>
            <DetailRow term="Mobile phone">
              <span className="tabular">{caregiver.phone}</span>
            </DetailRow>
            <DetailRow term="Added">{formatDate(caregiver.created_at)}</DetailRow>
          </dl>
        </RecordSection>

        <RecordSection id="access-code" title="Access code">
          <p className="text-sm text-ink">{codeText}</p>
          {active ? (
            <div className="flex flex-wrap gap-2">
              {code === 'active' ? (
                <>
                  <Button variant="secondary" onClick={() => setConfirm('reissue')}>
                    Reissue code
                  </Button>
                  <Button variant="danger" onClick={() => setConfirm('revoke')}>
                    Revoke code
                  </Button>
                </>
              ) : (
                <Button pending={issue.isPending} onClick={issueCode}>
                  {code === 'revoked' ? 'Issue new code' : 'Issue code'}
                </Button>
              )}
            </div>
          ) : null}
        </RecordSection>

        <RecordSection id="account" title="Account">
          <p className="text-sm text-ink">
            {active
              ? 'Deactivating keeps every visit, report and history entry. It revokes the access code and signs the app out.'
              : `${first}'s account is deactivated. Their history is kept. Reactivating does not restore the old code: issue a new one afterwards.`}
          </p>
          <div>
            {active ? (
              <Button variant="danger" onClick={() => setConfirm('deactivate')}>
                Deactivate caregiver
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => setConfirm('reactivate')}>
                Reactivate caregiver
              </Button>
            )}
          </div>
        </RecordSection>
      </div>

      <AssignmentsPanel
        side="caregiver"
        id={caregiver.id}
        name={caregiver.name}
        deactivated={!active}
      />

      <CaregiverZonesPanel caregiverId={caregiver.id} name={caregiver.name} />

      <LeavePanel caregiverId={caregiver.id} name={caregiver.name} deactivated={!active} />

      <EditDetailsDialog caregiver={caregiver} open={editing} onOpenChange={setEditing} />

      <ConfirmDialog
        open={confirm === 'reissue'}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`Reissue ${caregiver.name}'s access code?`}
        confirmLabel="Reissue code"
        pending={issue.isPending}
        onConfirm={issueCode}
      >
        <p>The current code stops working at once and the app is signed out on their phone.</p>
        <p>You will see the new code once, to give to {first}.</p>
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === 'revoke'}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`Revoke ${caregiver.name}'s access code?`}
        confirmLabel="Revoke code"
        tone="danger"
        pending={revoke.isPending}
        onConfirm={() => run(() => revoke.mutateAsync(), 'Code revoked')}
      >
        <p>
          The app is signed out on their phone at once, and {first} cannot open it again until you
          issue a new code, even with their password.
        </p>
        <p>Their account and history are kept.</p>
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === 'deactivate'}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`Deactivate ${caregiver.name}?`}
        confirmLabel="Deactivate caregiver"
        tone="danger"
        pending={setActive.isPending}
        onConfirm={() => run(() => setActive.mutateAsync(false), 'Caregiver deactivated')}
      >
        <p>Their access code is revoked and the app is signed out on their phone.</p>
        <p>Their visits, reports and history are kept. You can reactivate them later.</p>
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === 'reactivate'}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`Reactivate ${caregiver.name}?`}
        confirmLabel="Reactivate caregiver"
        pending={setActive.isPending}
        onConfirm={() => run(() => setActive.mutateAsync(true), 'Caregiver reactivated')}
      >
        <p>
          They need a new access code before they can use the app. You can issue one straight after.
        </p>
      </ConfirmDialog>

      <Dialog
        open={newCode !== null}
        onOpenChange={() => undefined}
        dismissible={false}
        title={`${caregiver.name}'s new access code`}
      >
        {newCode ? (
          <CodeReveal
            code={newCode}
            name={caregiver.name}
            onDone={() => {
              setNewCode(null);
              toast.success('Code issued');
            }}
          />
        ) : null}
      </Dialog>
    </>
  );
}

export function CaregiverDetailPage() {
  const id = Number(useParams().caregiverId);
  const query = useCaregiver(id);
  useDocumentTitle(query.data?.name ?? 'Caregiver');

  if (!Number.isInteger(id) || id <= 0) return <NotFoundPage />;
  if (query.isPending) {
    return (
      <div className="flex flex-col gap-4" aria-busy>
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (query.isError) {
    if (isApiError(query.error) && query.error.kind === 'not_found') return <NotFoundPage />;
    return (
      <Notice
        tone="critical"
        title="Could not load this caregiver"
        action={
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Try again
          </Button>
        }
      >
        {describeError(query.error)}
      </Notice>
    );
  }
  return <CaregiverRecord caregiver={query.data} />;
}
