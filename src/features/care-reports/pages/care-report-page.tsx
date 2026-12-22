import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import {
  Button,
  ConfirmDialog,
  Dialog,
  Field,
  Notice,
  PageHeader,
  Skeleton,
  Textarea,
  toast,
} from '@/design-system';
import { describeError, isApiError } from '@/lib/api';
import { formatCalendarDate, formatDateTime, formatTime, ukDateOf } from '@/lib/format/dates';
import { isId } from '@/lib/list/use-list-params';
import { BackLink, DetailRow, RecordSection } from '@/lib/ui/record';
import { useDocumentTitle } from '@/lib/use-document-title';
import { refusal } from '@/features/timesheets/refusal';
import { useCareReport, useDecideCareReport } from '../api';
import { CareReportStatusPill } from '../components/report-status';
import { SECTIONS, type CareReportVersion, type CareReportWithVersions } from '../types';

/** The three written sections of one version. A blank section says so, so it is not mistaken for a gap. */
function VersionText({ version }: { version: CareReportVersion }) {
  return (
    <div className="flex flex-col gap-4">
      {SECTIONS.map(({ key, label }) => (
        <div key={key} className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold text-ink">{label}</h3>
          {version[key] ? (
            <p className="max-w-prose text-sm whitespace-pre-line text-ink [overflow-wrap:anywhere]">
              {version[key]}
            </p>
          ) : (
            <p className="text-sm text-ink-muted">Nothing written</p>
          )}
        </div>
      ))}
    </div>
  );
}

function decisionText(version: CareReportVersion): string | null {
  if (!version.decision) return null;
  const when = version.decided_at ? ` on ${formatDateTime(version.decided_at)}` : '';
  return version.decision === 'approved' ? `Approved${when}` : `Returned${when}`;
}

function Decision({ report }: { report: CareReportWithVersions }) {
  const decide = useDecideCareReport(report.id);
  const [open, setOpen] = useState<'approve' | 'return' | null>(null);
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string | null>(null);

  const show = (next: 'approve' | 'return') => {
    setError(null);
    setOpen(next);
  };

  const approve = () =>
    decide.mutate(
      { approve: true },
      {
        onSuccess: () => {
          setOpen(null);
          toast.success('Report approved');
        },
        onError: (failure) => {
          setOpen(null);
          setError(refusal(failure));
        },
      },
    );

  const sendBack = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!comment.trim()) return setError('Say what the caregiver should change.');
    decide.mutate(
      { approve: false, comment: comment.trim() },
      {
        onSuccess: () => {
          setOpen(null);
          setComment('');
          toast.success('Report returned');
        },
        onError: (failure) => setError(refusal(failure)),
      },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {error && open === null ? (
        <Notice tone="critical" role="alert" title="The report was not decided">
          {error}
        </Notice>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => show('approve')}>Approve report</Button>
        <Button variant="secondary" onClick={() => show('return')}>
          Return with a comment
        </Button>
      </div>
      <ConfirmDialog
        open={open === 'approve'}
        onOpenChange={(next) => !next && setOpen(null)}
        title="Approve this report"
        confirmLabel="Approve report"
        pending={decide.isPending}
        onConfirm={approve}
      >
        <p>
          An approved report is final: neither you nor {report.caregiver.name} can change it
          afterwards. {report.caregiver.name} is notified in the Medbridge app.
        </p>
      </ConfirmDialog>
      <Dialog
        open={open === 'return'}
        onOpenChange={(next) => !next && !decide.isPending && setOpen(null)}
        title="Return this report"
        description={`${report.caregiver.name} reads your comment in the Medbridge app, corrects the report and submits it again as the next version.`}
        footer={
          <>
            <Button variant="secondary" disabled={decide.isPending} onClick={() => setOpen(null)}>
              Cancel
            </Button>
            <Button type="submit" form="return-report" pending={decide.isPending}>
              Return report
            </Button>
          </>
        }
      >
        <form id="return-report" noValidate onSubmit={sendBack}>
          <Field label="Comment" required error={error ?? undefined} hint="Up to 500 characters.">
            <Textarea
              value={comment}
              maxLength={500}
              onChange={(event) => setComment(event.target.value)}
            />
          </Field>
        </form>
      </Dialog>
    </div>
  );
}

/** One report with every version, and the decision (FR-CD-5). */
export function CareReportPage() {
  const { id = '' } = useParams();
  useDocumentTitle('Care report');
  if (!isId(id)) return <Missing />;
  return <Loaded id={Number(id)} />;
}

function Missing() {
  return (
    <>
      <BackLink to="/care-reports">Care reports</BackLink>
      <Notice tone="critical" title="There is no care report at this address">
        A report that has not been submitted yet is not shown to administrators.
      </Notice>
    </>
  );
}

function Loaded({ id }: { id: number }) {
  const query = useCareReport(id);

  if (query.isPending) return <Skeleton className="h-64 w-full" />;
  if (query.isError) {
    if (isApiError(query.error) && query.error.status === 404) return <Missing />;
    return (
      <>
        <BackLink to="/care-reports">Care reports</BackLink>
        <Notice
          tone="critical"
          role="alert"
          title="Could not load this care report"
          action={
            <Button variant="secondary" onClick={() => void query.refetch()}>
              Try again
            </Button>
          }
        >
          {describeError(query.error)}
        </Notice>
      </>
    );
  }

  const report = query.data;
  const latest = report.versions.at(-1);
  const earlier = report.versions.slice(0, -1).reverse();
  const date = ukDateOf(report.shift.starts_at);

  return (
    <>
      <BackLink to="/care-reports">Care reports</BackLink>
      <PageHeader
        title={`Care report for ${report.shift.patient.full_legal_name}`}
        description="The patient is recorded as viewed in the activity log."
      />
      <div className="flex max-w-2xl flex-col gap-6">
        <RecordSection id="visit" title="Visit">
          <dl className="flex flex-col gap-3">
            <DetailRow term="Status">
              <CareReportStatusPill status={report.status} />
            </DetailRow>
            <DetailRow term="Patient">
              <Link
                to={`/patients/${report.shift.patient.id}`}
                className="text-primary underline underline-offset-4"
              >
                {report.shift.patient.full_legal_name}
              </Link>
            </DetailRow>
            <DetailRow term="Caregiver">
              <Link
                to={`/caregivers/${report.caregiver.id}`}
                className="text-primary underline underline-offset-4"
              >
                {report.caregiver.name}
              </Link>
            </DetailRow>
            <DetailRow term="Visit">
              <span className="tabular">
                {formatCalendarDate(date)}, {formatTime(report.shift.starts_at)} to{' '}
                {formatTime(report.shift.ends_at)}
              </span>{' '}
              <Link
                to={`/schedule?week=${date}&caregiver=${report.caregiver.id}`}
                className="text-primary underline underline-offset-4"
              >
                Open in schedule
              </Link>
            </DetailRow>
          </dl>
        </RecordSection>

        {latest ? (
          <RecordSection
            id="report"
            title={`Version ${latest.version}`}
            description={`Submitted ${formatDateTime(latest.submitted_at)}${
              decisionText(latest) ? `. ${decisionText(latest)}.` : ''
            }`}
          >
            <VersionText version={latest} />
            {latest.decision === 'returned' && latest.decision_comment ? (
              <Notice tone="info" title="Your comment to the caregiver">
                {latest.decision_comment}
              </Notice>
            ) : null}
          </RecordSection>
        ) : null}

        {report.status === 'submitted' ? <Decision report={report} /> : null}
        {report.status === 'returned' ? (
          <Notice tone="info" title="Waiting for the caregiver">
            {report.caregiver.name} has been asked to correct this report. It returns here when they
            submit it again.
          </Notice>
        ) : null}
        {report.status === 'approved' ? (
          <Notice tone="positive" title="Approved">
            This report is final and cannot be changed.
          </Notice>
        ) : null}

        {earlier.length > 0 ? (
          <RecordSection
            id="earlier"
            title="Earlier versions"
            description="Each version is kept exactly as it was submitted."
          >
            <ul className="flex flex-col divide-y divide-line">
              {earlier.map((version) => (
                <li key={version.version} className="py-3 first:pt-0 last:pb-0">
                  <details>
                    <summary className="cursor-pointer text-sm font-semibold text-ink">
                      Version {version.version}, submitted {formatDateTime(version.submitted_at)}
                      {decisionText(version) ? `. ${decisionText(version)}` : ''}
                    </summary>
                    <div className="flex flex-col gap-4 pt-3">
                      <VersionText version={version} />
                      {version.decision_comment ? (
                        <p className="text-sm text-ink">
                          <span className="font-semibold">Comment to the caregiver: </span>
                          {version.decision_comment}
                        </p>
                      ) : null}
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          </RecordSection>
        ) : null}
      </div>
    </>
  );
}
