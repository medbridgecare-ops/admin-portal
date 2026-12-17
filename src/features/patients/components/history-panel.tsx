import { useState } from 'react';
import { Link } from 'react-router';
import {
  Button,
  Notice,
  Pagination,
  Skeleton,
  Table,
  TBody,
  Td,
  Th,
  THead,
  Tr,
} from '@/design-system';
import { describeError } from '@/lib/api';
import { formatDateTime } from '@/lib/format/dates';
import { RecordSection } from '@/lib/ui/record';
import { usePatientHistory } from '../api';
import { ActivityLink } from '@/features/activity-log/activity-link';
import { fieldList } from '@/features/activity-log/vocabulary';
import type { ActivityEntry } from '../types';

function visitCount(verb: string, entry: ActivityEntry) {
  const visits = entry.metadata?.visits;
  return typeof visits === 'number' && visits > 1 ? `${verb} ${visits} visits` : `${verb} a visit`;
}

/** Plain-language description of a log entry. Values are never logged (API PT-7), only fields. */
export function describeEntry(entry: ActivityEntry) {
  const fields = fieldList(entry.metadata);
  const changed = (what: string) => (fields ? `Changed ${what}: ${fields}` : `Changed ${what}`);
  const caregiverId = entry.metadata?.caregiver_id;
  const caregiverLink =
    typeof caregiverId === 'number' ? (
      <>
        {' '}
        (
        <Link
          to={`/caregivers/${caregiverId}`}
          className="text-primary underline underline-offset-4"
        >
          view caregiver
        </Link>
        )
      </>
    ) : null;

  switch (entry.action) {
    case 'patient.created':
      return 'Registered the patient';
    case 'patient.updated':
      return changed('details');
    case 'patient.deactivated':
      return 'Deactivated the patient';
    case 'patient.reactivated':
      return 'Reactivated the patient';
    case 'patient.allergy.added':
      return 'Added an allergy';
    case 'patient.allergy.updated':
      return changed('an allergy');
    case 'patient.allergy.removed':
      return 'Removed an allergy';
    case 'patient.medication.added':
      return 'Added a prescribed medication';
    case 'patient.medication.updated':
      return changed('a prescribed medication');
    case 'patient.medication.removed':
      return 'Removed a prescribed medication';
    case 'patient.assessment.added':
      return 'Recorded an assessment';
    case 'patient.contact.added':
      return 'Added a contact';
    case 'patient.contact.updated':
      return changed('a contact');
    case 'patient.contact.removed':
      return 'Removed a contact';
    case 'patient.diagnosis.added':
      return 'Added a diagnosis';
    case 'patient.diagnosis.updated':
      return changed('a diagnosis');
    case 'patient.diagnosis.removed':
      return 'Removed a diagnosis';
    case 'patient.healthcare_professional.added':
      return 'Added a healthcare professional';
    case 'patient.healthcare_professional.updated':
      return changed('a healthcare professional');
    case 'patient.healthcare_professional.removed':
      return 'Removed a healthcare professional';
    case 'shift.created':
      return visitCount('Scheduled', entry);
    case 'shift.updated':
      return fields ? `${visitCount('Changed', entry)}: ${fields}` : visitCount('Changed', entry);
    case 'shift.cancelled':
      return visitCount('Cancelled', entry);
    case 'assignment.created':
      return <>Assigned a caregiver{caregiverLink}</>;
    case 'assignment.ended':
      return <>Ended a caregiver&rsquo;s assignment{caregiverLink}</>;
    default:
      return entry.action;
  }
}

function HistoryTable({ patientId }: { patientId: number }) {
  const [page, setPage] = useState(1);
  const query = usePatientHistory(patientId, page, true);

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-2" aria-busy>
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-5 w-2/3" />
      </div>
    );
  }
  if (query.isError) {
    return (
      <Notice
        tone="critical"
        title="Could not load the record history"
        action={
          <Button variant="secondary" size="sm" onClick={() => void query.refetch()}>
            Try again
          </Button>
        }
      >
        {describeError(query.error)}
      </Notice>
    );
  }
  if (query.data.data.length === 0) {
    return <p className="text-sm text-ink-muted">No changes recorded yet.</p>;
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-control border border-line">
        <Table caption="Record history, newest first">
          <THead>
            <tr>
              <Th>When</Th>
              <Th>Who</Th>
              <Th>What</Th>
            </tr>
          </THead>
          <TBody>
            {query.data.data.map((entry) => (
              <Tr key={entry.id}>
                <Td className="tabular whitespace-nowrap text-ink-muted">
                  {formatDateTime(entry.created_at)}
                </Td>
                <Td className="whitespace-nowrap">{entry.actor?.name ?? 'System'}</Td>
                <Td>{describeEntry(entry)}</Td>
              </Tr>
            ))}
          </TBody>
        </Table>
      </div>
      <Pagination
        page={query.data.meta.current_page}
        lastPage={query.data.meta.last_page}
        perPage={query.data.meta.per_page}
        total={query.data.meta.total}
        noun="changes"
        onPageChange={setPage}
      />
    </div>
  );
}

/** Loaded only on request: reading the history is itself recorded as a view (API CL-7). */
export function HistoryPanel({ patientId }: { patientId: number }) {
  const [shown, setShown] = useState(false);
  return (
    <RecordSection
      id="history"
      title="Record history"
      description="Who changed what, and when. Old values are not kept, only which fields changed."
      actions={
        <>
          {shown ? null : (
            <Button variant="secondary" size="sm" onClick={() => setShown(true)}>
              Show record history
            </Button>
          )}
          <ActivityLink type="patient" id={patientId} />
        </>
      }
    >
      {shown ? <HistoryTable patientId={patientId} /> : null}
    </RecordSection>
  );
}
