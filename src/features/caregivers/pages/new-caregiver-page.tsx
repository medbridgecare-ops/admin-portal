import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { Button, Notice, PageHeader, toast } from '@/design-system';
import { formErrorFrom } from '@/lib/api/form-errors';
import { BackLink } from '@/lib/ui/record';
import { useDocumentTitle } from '@/lib/use-document-title';
import { useCreateCaregiver } from '../api';
import { CaregiverFields, caregiverFields, caregiverSchema } from '../components/caregiver-fields';
import { CodeReveal } from '../components/code-reveal';
import type { CaregiverInput, CaregiverWithCode } from '../types';

export function BackToCaregivers() {
  return <BackLink to="/caregivers">Caregivers</BackLink>;
}

export function NewCaregiverPage() {
  const navigate = useNavigate();
  const [created, setCreated] = useState<CaregiverWithCode | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<CaregiverInput>({
    resolver: zodResolver(caregiverSchema),
    defaultValues: { name: '', email: '', phone: '' },
  });
  const create = useCreateCaregiver();
  useDocumentTitle(created ? 'Caregiver added' : 'Add caregiver');

  const submit = form.handleSubmit((values) => {
    setFormError(null);
    create.mutate(values, {
      onSuccess: setCreated,
      onError: (error) => setFormError(formErrorFrom(error, form.setError, caregiverFields)),
    });
  });

  if (created) {
    return (
      <>
        <PageHeader
          title={`${created.name} has been added`}
          description={`We have emailed ${created.email} a link to set their password. Their access code is below.`}
        />
        <div className="max-w-xl">
          <CodeReveal
            code={created.access_code}
            name={created.name}
            doneLabel="Go to caregiver"
            onDone={() => {
              toast.success('Caregiver added');
              navigate(`/caregivers/${created.id}`, { replace: true });
            }}
          />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        before={<BackToCaregivers />}
        title="Add caregiver"
        description="This creates their app account and an access code, and emails them a link to set their password."
      />
      <form noValidate onSubmit={submit} className="flex max-w-xl flex-col gap-5">
        {formError ? (
          <Notice tone="critical" role="alert" title="The caregiver was not added">
            {formError}
          </Notice>
        ) : null}
        <CaregiverFields form={form} emailHint="They sign in to the app with this address." />
        <div className="flex flex-wrap gap-3 pt-2">
          <Button type="submit" pending={create.isPending}>
            Add caregiver
          </Button>
          <Button asChild variant="secondary">
            <Link to="/caregivers">Cancel</Link>
          </Button>
        </div>
      </form>
    </>
  );
}
