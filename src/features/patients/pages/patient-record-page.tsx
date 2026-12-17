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
import { NotFoundPage } from '@/app/pages/status-pages';
import { ScheduleLink } from '@/features/scheduling/schedule-link';
import { AssignmentsPanel } from '@/features/assignments/assignments-panel';
import { describeError, isApiError } from '@/lib/api';
import { formErrorFrom } from '@/lib/api/form-errors';
import { formatDate } from '@/lib/format/dates';
import { BackLink, DetailRow, OrNotRecorded, RecordSection } from '@/lib/ui/record';
import { useDocumentTitle } from '@/lib/use-document-title';
import { useClinicalRecord, usePatient, useSetPatientActive, useUpdatePatient } from '../api';
import { AllergiesPanel, MedicationsPanel } from '../components/clinical-panels';
import { AssessmentsPanel } from '../components/assessments-panel';
import {
  ContactsPanel,
  DiagnosesPanel,
  ProfessionalsPanel,
} from '../components/care-record-panels';
import { HistoryPanel } from '../components/history-panel';
import {
  patientChanges,
  PatientFields,
  patientFields,
  patientSchema,
  PatientStatus,
  patientToForm,
  type PatientFormValues,
} from '../components/patient-fields';
import { BirthDate, preferredNote } from '../components/patient-name';
import type { Patient, PatientInput } from '../types';

function EditPatientDialog({
  patient,
  open,
  onOpenChange,
}: {
  patient: Patient;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const update = useUpdatePatient(patient.id);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<PatientFormValues, unknown, PatientInput>({
    resolver: zodResolver(patientSchema),
    values: patientToForm(patient),
  });

  const close = () => {
    form.reset(patientToForm(patient));
    setFormError(null);
    onOpenChange(false);
  };

  const submit = form.handleSubmit((values) => {
    setFormError(null);
    const changes = patientChanges(values, patient);
    if (Object.keys(changes).length === 0) return close();
    update.mutate(changes, {
      onSuccess: () => {
        toast.success('Details saved');
        close();
      },
      onError: (error) => setFormError(formErrorFrom(error, form.setError, patientFields)),
    });
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : !update.isPending && close())}
      title="Edit details"
      size="md"
      footer={
        <>
          <Button variant="secondary" disabled={update.isPending} onClick={close}>
            Cancel
          </Button>
          <Button type="submit" form="edit-patient" pending={update.isPending}>
            Save details
          </Button>
        </>
      }
    >
      <form id="edit-patient" noValidate onSubmit={submit} className="flex flex-col gap-8">
        {formError ? (
          <Notice tone="critical" role="alert" title="The details were not saved">
            {formError}
          </Notice>
        ) : null}
        <PatientFields form={form} full />
      </form>
    </Dialog>
  );
}

function ClinicalRecordSections({ patientId }: { patientId: number }) {
  const clinical = useClinicalRecord(patientId);
  if (clinical.isPending) {
    return (
      <div className="flex flex-col gap-4" aria-busy>
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (clinical.isError) {
    // Allergies must never silently disappear: say clearly that they could not be shown.
    return (
      <Notice
        tone="critical"
        role="alert"
        title="Allergies and medication could not be loaded"
        action={
          <Button variant="secondary" onClick={() => void clinical.refetch()}>
            Try again
          </Button>
        }
      >
        Do not assume the patient has no allergies. {describeError(clinical.error)}
      </Notice>
    );
  }
  return (
    <>
      <AllergiesPanel patientId={patientId} allergies={clinical.data.allergies} />
      <MedicationsPanel patientId={patientId} medications={clinical.data.medications} />
    </>
  );
}

function PatientRecord({ patient }: { patient: Patient }) {
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<'deactivate' | 'reactivate' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const setActive = useSetPatientActive(patient.id);
  const active = patient.status === 'active';
  const note = preferredNote(patient);

  const changeStatus = (makeActive: boolean) => {
    setError(null);
    setActive.mutate(makeActive, {
      onSuccess: () => toast.success(makeActive ? 'Patient reactivated' : 'Patient deactivated'),
      onError: (failure) => setError(describeError(failure)),
      onSettled: () => setConfirm(null),
    });
  };

  return (
    <>
      <PageHeader
        before={<BackLink to="/patients">Patients</BackLink>}
        title={patient.full_legal_name}
        actions={<ScheduleLink type="patient" id={patient.id} />}
        description={
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
            <PatientStatus status={patient.status} />
            <span>
              Born <BirthDate date={patient.date_of_birth} />
            </span>
            {note ? <span>{note}</span> : null}
          </span>
        }
      />

      {error ? (
        <Notice tone="critical" role="alert" title="That did not work">
          {error}
        </Notice>
      ) : null}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <ClinicalRecordSections patientId={patient.id} />
          <DiagnosesPanel patientId={patient.id} />
          <AssessmentsPanel patientId={patient.id} />
          <ContactsPanel patientId={patient.id} />
          <ProfessionalsPanel patientId={patient.id} />
          <AssignmentsPanel
            side="patient"
            id={patient.id}
            name={patient.full_legal_name}
            deactivated={!active}
          />
          <HistoryPanel patientId={patient.id} />
        </div>

        <div className="flex flex-col gap-6">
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
              <DetailRow term="Preferred name">
                <OrNotRecorded value={patient.preferred_name} />
              </DetailRow>
              <DetailRow term="Gender">
                <OrNotRecorded value={patient.gender} />
              </DetailRow>
              <DetailRow term="Phone">
                <span className="tabular">
                  <OrNotRecorded value={patient.phone} />
                </span>
              </DetailRow>
              <DetailRow term="Email">
                <OrNotRecorded value={patient.email} />
              </DetailRow>
              <DetailRow term="Registered">{formatDate(patient.created_at)}</DetailRow>
            </dl>
          </RecordSection>

          <RecordSection id="address" title="Address">
            <dl className="flex flex-col gap-3">
              <DetailRow term="Address">
                <OrNotRecorded
                  value={[
                    patient.address_line_1,
                    patient.address_line_2,
                    patient.city,
                    patient.county,
                    patient.postcode,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                />
              </DetailRow>
              <DetailRow term="Access notes">
                <span className="whitespace-pre-line">
                  <OrNotRecorded value={patient.access_notes} />
                </span>
              </DetailRow>
            </dl>
          </RecordSection>

          <RecordSection id="about" title="About the patient">
            <dl className="flex flex-col gap-3">
              <DetailRow term="Languages">
                <OrNotRecorded value={patient.preferred_languages.join(', ')} />
              </DetailRow>
              <DetailRow term="Marital status">
                <OrNotRecorded value={patient.marital_status} />
              </DetailRow>
              <DetailRow term="Living arrangement">
                <OrNotRecorded value={patient.living_arrangement} />
              </DetailRow>
              <DetailRow term="Pets in the home">
                <OrNotRecorded
                  value={patient.has_pets === null ? null : patient.has_pets ? 'Yes' : 'No'}
                />
              </DetailRow>
            </dl>
          </RecordSection>

          <RecordSection id="directive" title="Hospital and advance directive">
            <dl className="flex flex-col gap-3">
              <DetailRow term="Preferred hospital">
                <OrNotRecorded value={patient.preferred_hospital_name} />
              </DetailRow>
              <DetailRow term="Hospital phone">
                <span className="tabular">
                  <OrNotRecorded value={patient.preferred_hospital_phone} />
                </span>
              </DetailRow>
              <DetailRow term="Code status">
                <OrNotRecorded value={patient.code_status} />
              </DetailRow>
              <DetailRow term="Directive kept">
                <span className="whitespace-pre-line">
                  <OrNotRecorded value={patient.advance_directive_location} />
                </span>
              </DetailRow>
            </dl>
          </RecordSection>

          <RecordSection id="account" title="Status">
            <p className="text-sm text-ink">
              {active
                ? 'Deactivating keeps the whole record and its history. Caregivers can no longer see the patient’s card.'
                : 'This patient is deactivated. The record is kept and can still be edited.'}
            </p>
            <div>
              {active ? (
                <Button variant="danger" onClick={() => setConfirm('deactivate')}>
                  Deactivate patient
                </Button>
              ) : (
                <Button variant="secondary" onClick={() => setConfirm('reactivate')}>
                  Reactivate patient
                </Button>
              )}
            </div>
          </RecordSection>
        </div>
      </div>

      <EditPatientDialog patient={patient} open={editing} onOpenChange={setEditing} />
      <ConfirmDialog
        open={confirm === 'deactivate'}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`Deactivate ${patient.full_legal_name}?`}
        confirmLabel="Deactivate patient"
        tone="danger"
        pending={setActive.isPending}
        onConfirm={() => changeStatus(false)}
      >
        <p>Caregivers can no longer see this patient&rsquo;s card in the app.</p>
        <p>
          The record, allergies, medication and history are kept. Current caregiver assignments are
          not ended automatically: end any that no longer apply.
        </p>
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === 'reactivate'}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`Reactivate ${patient.full_legal_name}?`}
        confirmLabel="Reactivate patient"
        pending={setActive.isPending}
        onConfirm={() => changeStatus(true)}
      >
        <p>Caregivers who are still assigned can see the patient&rsquo;s card again.</p>
      </ConfirmDialog>
    </>
  );
}

export function PatientRecordPage() {
  const id = Number(useParams().patientId);
  const valid = Number.isInteger(id) && id > 0;
  const query = usePatient(id, valid);
  // The tab title never carries the patient's name: tab titles leak into history and screen shares.
  useDocumentTitle('Patient record');

  if (!valid) return <NotFoundPage />;
  if (query.isPending) {
    return (
      <div className="flex flex-col gap-4" aria-busy>
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }
  if (query.isError) {
    if (isApiError(query.error) && query.error.kind === 'not_found') return <NotFoundPage />;
    return (
      <Notice
        tone="critical"
        title="Could not load this patient"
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
  return <PatientRecord patient={query.data} />;
}
