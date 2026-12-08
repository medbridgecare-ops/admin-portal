import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { Button, Notice, PageHeader, toast } from '@/design-system';
import { formErrorFrom } from '@/lib/api/form-errors';
import { BackLink } from '@/lib/ui/record';
import { useDocumentTitle } from '@/lib/use-document-title';
import { useRegisterPatient } from '../api';
import {
  emptyPatientForm,
  PatientFields,
  patientFields,
  patientSchema,
  type PatientFormValues,
} from '../components/patient-fields';
import type { PatientInput } from '../types';

export function RegisterPatientPage() {
  useDocumentTitle('Register patient');
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<PatientFormValues, unknown, PatientInput>({
    resolver: zodResolver(patientSchema),
    defaultValues: emptyPatientForm,
  });
  const register = useRegisterPatient();

  const submit = form.handleSubmit((values) => {
    setFormError(null);
    register.mutate(values, {
      onSuccess: (patient) => {
        toast.success('Patient registered');
        navigate(`/patients/${patient.id}`, { replace: true });
      },
      onError: (error) => setFormError(formErrorFrom(error, form.setError, patientFields)),
    });
  });

  return (
    <>
      <PageHeader
        before={<BackLink to="/patients">Patients</BackLink>}
        title="Register patient"
        description="Record who the patient is. You can add allergies, prescribed medication and caregivers on their record next."
      />
      <form noValidate onSubmit={submit} className="flex max-w-xl flex-col gap-8">
        {formError ? (
          <Notice tone="critical" role="alert" title="The patient was not registered">
            {formError}
          </Notice>
        ) : null}
        <PatientFields form={form} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" pending={register.isPending}>
            Register patient
          </Button>
          <Button asChild variant="secondary">
            <Link to="/patients">Cancel</Link>
          </Button>
        </div>
      </form>
    </>
  );
}
