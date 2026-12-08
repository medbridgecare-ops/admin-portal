import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { Button, Field, Input, Notice, PageHeader, toast } from '@/design-system';
import { formErrorFrom } from '@/lib/api/form-errors';
import { BackLink } from '@/lib/ui/record';
import { useDocumentTitle } from '@/lib/use-document-title';
import { useAllZones, useCreateZone } from '../api';
import {
  shapeErrorFrom,
  shapeProblem,
  useUnsavedShapeGuard,
  zoneNameSchema,
  type ZoneNameForm,
} from '../components/zone-form';
import { ZoneMap } from '../components/zone-map';
import type { Boundary } from '../types';

export function NewZonePage() {
  useDocumentTitle('New zone');
  const navigate = useNavigate();
  const create = useCreateZone();
  const others = useAllZones();
  const context = useMemo(() => others.data?.data ?? [], [others.data]);
  const [boundary, setBoundary] = useState<Boundary | null>(null);
  const [shapeError, setShapeError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<ZoneNameForm>({
    resolver: zodResolver(zoneNameSchema),
    defaultValues: { name: '' },
  });
  const guard = useUnsavedShapeGuard(boundary !== null && !create.isSuccess);

  const submit = form.handleSubmit(
    (values) => {
      const problem = shapeProblem(boundary);
      setShapeError(problem);
      setFormError(null);
      if (problem || !boundary) return;
      create.mutate(
        { name: values.name, boundary },
        {
          onSuccess: (zone) => {
            toast.success(`${zone.name} saved`);
            guard.allowLeaving();
            navigate(`/zones/${zone.id}`, { replace: true });
          },
          onError: (error) => {
            const shape = shapeErrorFrom(error);
            setShapeError(shape);
            const message = formErrorFrom(error, form.setError, ['name']);
            setFormError(shape ? null : message);
          },
        },
      );
    },
    // Report a missing shape together with a missing name.
    () => setShapeError(shapeProblem(boundary)),
  );

  return (
    <>
      <PageHeader
        before={<BackLink to="/zones">Zones</BackLink>}
        title="New zone"
        description="Name the zone and draw its outline. Other zones show in grey, so you can line it up with them."
      />

      <form noValidate onSubmit={submit} className="flex flex-col gap-6">
        {formError ? (
          <Notice tone="critical" role="alert" title="The zone was not saved">
            {formError}
          </Notice>
        ) : null}

        <Field
          label="Name"
          required
          error={form.formState.errors.name?.message}
          hint="For example, the town or district it covers."
          className="max-w-md"
        >
          <Input autoComplete="off" {...form.register('name')} />
        </Field>

        <section aria-labelledby="shape" className="flex flex-col gap-3">
          <h2 id="shape" className="text-lg font-semibold text-ink">
            Outline
          </h2>
          {shapeError ? (
            <Notice tone="critical" role="alert" title="Check the outline">
              {shapeError}
            </Notice>
          ) : null}
          <ZoneMap
            label="Map for drawing the zone"
            zones={context}
            edit={{
              boundary: null,
              resetKey: 0,
              onChange: (next) => {
                setBoundary(next);
                if (next) setShapeError(null);
              },
            }}
            mapClassName="h-[28rem] lg:h-[36rem]"
          />
        </section>

        <div className="flex flex-wrap gap-3">
          <Button type="submit" pending={create.isPending}>
            Save zone
          </Button>
          <Button asChild variant="secondary">
            <Link to="/zones">Cancel</Link>
          </Button>
        </div>
      </form>
      {guard.dialog}
    </>
  );
}
