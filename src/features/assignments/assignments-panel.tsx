import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import {
  Button,
  ConfirmDialog,
  Dialog,
  Notice,
  Pagination,
  Skeleton,
  toast,
} from '@/design-system';
import { describeError, isApiError } from '@/lib/api';
import { formatDate } from '@/lib/format/dates';
import { RecordSection } from '@/lib/ui/record';
import { CaregiverPicker } from '@/features/caregivers/components/caregiver-picker';
import type { Caregiver } from '@/features/caregivers/types';
import { useAssign, useAssignments, useEndAssignment } from './api';
import type { Assignment, AssignmentStatus } from './types';

type Side = 'patient' | 'caregiver';

function StatusToggle({
  value,
  onChange,
}: {
  value: AssignmentStatus;
  onChange: (value: AssignmentStatus) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Show"
      className="inline-flex rounded-control border border-line-strong"
    >
      {(['active', 'ended'] as const).map((status) => (
        <button
          key={status}
          type="button"
          aria-pressed={value === status}
          onClick={() => onChange(status)}
          className={
            value === status
              ? 'min-h-8 bg-primary px-3 text-xs font-semibold text-white first:rounded-l-control last:rounded-r-control'
              : 'min-h-8 bg-surface px-3 text-xs font-semibold text-ink hover:bg-sunken first:rounded-l-control last:rounded-r-control'
          }
        >
          {status === 'active' ? 'Current' : 'Past'}
        </button>
      ))}
    </div>
  );
}

/** Finds an active caregiver to assign. Caregiver searches are not logged as patient views. */
function AssignDialog({
  patientId,
  patientName,
  open,
  onOpenChange,
}: {
  patientId: number;
  patientName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const assign = useAssign();

  const close = () => {
    setError(null);
    setChosen(null);
    onOpenChange(false);
  };

  const submit = (caregiver: Caregiver) => {
    setError(null);
    setChosen(caregiver.id);
    assign.mutate(
      { patient_id: patientId, caregiver_id: caregiver.id },
      {
        onSuccess: () => {
          toast.success(`${caregiver.name} assigned`);
          close();
        },
        onError: (failure) => {
          setError(
            isApiError(failure) && failure.kind === 'validation'
              ? (failure.messageFor('caregiver_id') ??
                  failure.messageFor('patient_id') ??
                  describeError(failure))
              : describeError(failure),
          );
        },
      },
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : !assign.isPending && close())}
      title={`Assign a caregiver to ${patientName}`}
      description="Only active caregivers are listed. The caregiver can then see this patient's card in the app."
    >
      <CaregiverPicker
        actionLabel="Assign"
        onChoose={submit}
        pendingId={assign.isPending ? chosen : null}
        disabled={assign.isPending}
      >
        {error ? (
          <Notice tone="critical" role="alert" title="The caregiver was not assigned">
            {error}
          </Notice>
        ) : null}
      </CaregiverPicker>
    </Dialog>
  );
}

export interface AssignmentsPanelProps {
  side: Side;
  id: number;
  /** For headings and confirmations: the patient's or caregiver's name. */
  name: string;
  /** The record is deactivated: no new assignments; warn about any still active (DIS-16). */
  deactivated: boolean;
}

/**
 * Caregiver–patient assignments (API section 2F). Managed from the patient record; the caregiver
 * record lists their patients and can end an assignment.
 */
export function AssignmentsPanel({ side, id, name, deactivated }: AssignmentsPanelProps) {
  const [status, setStatus] = useState<AssignmentStatus>('active');
  const [page, setPage] = useState(1);
  const [assigning, setAssigning] = useState(false);
  const [ending, setEnding] = useState<Assignment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const end = useEndAssignment();
  const query = useAssignments({
    status,
    page,
    ...(side === 'patient' ? { patientId: id } : { caregiverId: id }),
  });
  const rows = query.data?.data ?? [];
  const other = (assignment: Assignment) =>
    side === 'patient'
      ? { name: assignment.caregiver.name, to: `/caregivers/${assignment.caregiver.id}` }
      : { name: assignment.patient.full_legal_name, to: `/patients/${assignment.patient.id}` };

  return (
    <RecordSection
      id={`assignments-${side}`}
      title={side === 'patient' ? 'Caregivers' : 'Patients'}
      description={
        side === 'patient'
          ? 'Caregivers assigned to this patient can see their card in the app.'
          : 'Patients this caregiver is assigned to, and whose cards they can see in the app.'
      }
      actions={
        <>
          <StatusToggle
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          />
          {side === 'patient' && !deactivated ? (
            <Button variant="secondary" size="sm" onClick={() => setAssigning(true)}>
              <Plus aria-hidden />
              Assign caregiver
            </Button>
          ) : null}
        </>
      }
    >
      {deactivated && status === 'active' && rows.length > 0 ? (
        <Notice tone="caution" title="Still assigned">
          {side === 'patient'
            ? 'This patient is deactivated but still has current caregivers. End the assignments that no longer apply.'
            : 'This caregiver is deactivated but still has current patients. They cannot open the app, but you may want to end these assignments.'}
        </Notice>
      ) : null}
      {error ? (
        <Notice tone="critical" role="alert">
          {error}
        </Notice>
      ) : null}

      {query.isPending ? (
        <div className="flex flex-col gap-2" aria-busy>
          <Skeleton className="h-5 w-56" />
          <Skeleton className="h-5 w-48" />
        </div>
      ) : query.isError ? (
        <Notice
          tone="critical"
          title="Could not load assignments"
          action={
            <Button variant="secondary" size="sm" onClick={() => void query.refetch()}>
              Try again
            </Button>
          }
        >
          {describeError(query.error)}
        </Notice>
      ) : rows.length === 0 ? (
        <p className="text-sm text-ink-muted">
          {status === 'active'
            ? side === 'patient'
              ? deactivated
                ? 'No current caregivers. Reactivate the patient to assign one.'
                : 'No caregivers assigned yet.'
              : 'Not assigned to any patients.'
            : 'No past assignments.'}
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {rows.map((assignment) => {
            const target = other(assignment);
            return (
              <li
                key={assignment.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0"
              >
                <div className="flex min-w-0 flex-col">
                  <Link
                    to={target.to}
                    className="text-sm font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    {target.name}
                  </Link>
                  <span className="tabular text-xs text-ink-muted">
                    Assigned {formatDate(assignment.created_at)}
                    {assignment.ended_at ? `, ended ${formatDate(assignment.ended_at)}` : ''}
                  </span>
                </div>
                {assignment.status === 'active' ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setEnding(assignment)}
                    aria-label={`End assignment: ${target.name}`}
                  >
                    End assignment
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      {query.data && query.data.meta.last_page > 1 ? (
        <Pagination
          page={query.data.meta.current_page}
          lastPage={query.data.meta.last_page}
          perPage={query.data.meta.per_page}
          total={query.data.meta.total}
          noun="assignments"
          onPageChange={setPage}
        />
      ) : null}

      {side === 'patient' ? (
        <AssignDialog
          patientId={id}
          patientName={name}
          open={assigning}
          onOpenChange={setAssigning}
        />
      ) : null}
      <ConfirmDialog
        open={ending !== null}
        onOpenChange={(open) => !open && setEnding(null)}
        title={
          ending
            ? `End ${ending.caregiver.name}'s assignment to ${ending.patient.full_legal_name}?`
            : 'End assignment?'
        }
        confirmLabel="End assignment"
        tone="danger"
        pending={end.isPending}
        onConfirm={() => {
          if (!ending) return;
          setError(null);
          end.mutate(ending.id, {
            onSuccess: () => toast.success('Assignment ended'),
            onError: (failure) => setError(describeError(failure)),
            onSettled: () => setEnding(null),
          });
        }}
      >
        <p>
          {ending?.caregiver.name ?? 'The caregiver'} can no longer see this patient&rsquo;s card in
          the app.
        </p>
        <p>The assignment stays in the record history. You can assign them again later.</p>
      </ConfirmDialog>
    </RecordSection>
  );
}
