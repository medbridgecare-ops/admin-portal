import { zodResolver } from '@hookform/resolvers/zod';
import { useQueries } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router';
import {
  Button,
  ConfirmDialog,
  Dialog,
  Field,
  Input,
  Notice,
  PageHeader,
  Skeleton,
  toast,
} from '@/design-system';
import { NotFoundPage } from '@/app/pages/status-pages';
import { ActivityLink } from '@/features/activity-log/activity-link';
import { caregiverKeys } from '@/features/caregivers/api';
import type { Caregiver } from '@/features/caregivers/types';
import { api, describeError, isApiError } from '@/lib/api';
import { formErrorFrom } from '@/lib/api/form-errors';
import { formatDate } from '@/lib/format/dates';
import { AccountStatus } from '@/lib/ui/account-status';
import { BackLink, RecordSection } from '@/lib/ui/record';
import { useDocumentTitle } from '@/lib/use-document-title';
import { useAllZones, useRemoveZone, useUpdateZone, useZone } from '../api';
import { partsLabel, sameBoundary } from '../boundary';
import {
  shapeErrorFrom,
  shapeProblem,
  useUnsavedShapeGuard,
  zoneNameSchema,
  type ZoneNameForm,
} from '../components/zone-form';
import { ZoneMap } from '../components/zone-map';
import { caregiverCount } from '../text';
import type { Boundary, Zone } from '../types';

function RenameDialog({
  zone,
  open,
  onOpenChange,
}: {
  zone: Zone;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const update = useUpdateZone(zone.id);
  const [formError, setFormError] = useState<string | null>(null);
  const initial = { name: zone.name };
  const form = useForm<ZoneNameForm>({ resolver: zodResolver(zoneNameSchema), values: initial });

  const submit = form.handleSubmit((values) => {
    setFormError(null);
    if (values.name === zone.name) return onOpenChange(false);
    update.mutate(
      { name: values.name },
      {
        onSuccess: () => {
          toast.success('Zone renamed');
          onOpenChange(false);
        },
        onError: (error) => setFormError(formErrorFrom(error, form.setError, ['name'])),
      },
    );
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
      title="Rename zone"
      size="sm"
      footer={
        <>
          <Button
            variant="secondary"
            disabled={update.isPending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="submit" form="rename-zone" pending={update.isPending}>
            Rename zone
          </Button>
        </>
      }
    >
      <form id="rename-zone" noValidate onSubmit={submit} className="flex flex-col gap-5">
        {formError ? (
          <Notice tone="critical" role="alert" title="The zone was not renamed">
            {formError}
          </Notice>
        ) : null}
        <Field label="Name" required error={form.formState.errors.name?.message}>
          <Input autoComplete="off" {...form.register('name')} />
        </Field>
      </form>
    </Dialog>
  );
}

/** The caregivers in a zone. Zones carry only caregiver IDs, so each is fetched (IMP-44). */
function ZoneCaregivers({ ids }: { ids: number[] }) {
  const results = useQueries({
    queries: ids.map((id) => ({
      queryKey: caregiverKeys.detail(id),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        api.get<Caregiver>(`/admin/caregivers/${id}`, { signal }),
    })),
  });

  return (
    <RecordSection
      id="caregivers"
      title="Caregivers"
      description="To change who works in this zone, open the caregiver’s record and choose their zones."
    >
      {ids.length === 0 ? (
        <p className="text-sm text-ink-muted">No caregivers work in this zone yet.</p>
      ) : (
        <ul aria-label="Caregivers in this zone" className="flex flex-col divide-y divide-line">
          {results.map((result, index) => (
            <li
              key={ids[index]}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
            >
              {result.isPending ? (
                <Skeleton className="h-5 w-40" />
              ) : result.isError ? (
                <span className="text-sm text-ink-muted">
                  Caregiver {ids[index]} could not be loaded: {describeError(result.error)}
                </span>
              ) : (
                <>
                  <Link
                    to={`/caregivers/${result.data.id}`}
                    className="text-sm font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    {result.data.name}
                  </Link>
                  {result.data.status === 'active' ? null : (
                    <AccountStatus status={result.data.status} />
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </RecordSection>
  );
}

function ZoneRecord({ zone }: { zone: Zone }) {
  const navigate = useNavigate();
  const update = useUpdateZone(zone.id);
  const remove = useRemoveZone(zone.id);
  const all = useAllZones();
  const others = useMemo(
    () => (all.data?.data ?? []).filter((other) => other.id !== zone.id),
    [all.data, zone.id],
  );
  const [renaming, setRenaming] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Boundary | null>(zone.boundary);
  const [resetKey, setResetKey] = useState(0);
  const [shapeError, setShapeError] = useState<string | null>(null);
  const dirty = !sameBoundary(draft, zone.boundary);
  const guard = useUnsavedShapeGuard(dirty);
  const parts = partsLabel(zone.boundary);
  const count = zone.caregiver_ids.length;

  const discard = () => {
    setDraft(zone.boundary);
    setShapeError(null);
    setResetKey((key) => key + 1);
  };

  const saveShape = () => {
    const problem = shapeProblem(draft);
    setShapeError(problem);
    if (problem || !draft) return;
    update.mutate(
      { boundary: draft },
      {
        onSuccess: (saved) => {
          // The saved shape, as the API rounded it, becomes the starting point.
          setDraft(saved.boundary);
          setResetKey((key) => key + 1);
          toast.success('Shape saved');
        },
        onError: (error) => setShapeError(shapeErrorFrom(error) ?? describeError(error)),
      },
    );
  };

  const removeZone = () => {
    setRemoveError(null);
    remove.mutate(undefined, {
      onSuccess: () => {
        toast.success(`${zone.name} removed`);
        guard.allowLeaving();
        navigate('/zones', { replace: true });
      },
      onError: (error) => {
        setConfirmRemove(false);
        setRemoveError(describeError(error));
      },
    });
  };

  return (
    <>
      <PageHeader
        before={<BackLink to="/zones">Zones</BackLink>}
        title={zone.name}
        description={
          <>
            {caregiverCount(count)}
            {parts ? `, ${parts}` : ''}. Changed {formatDate(zone.updated_at)}.
          </>
        }
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => setRenaming(true)}>
              Rename
            </Button>
            <ActivityLink type="service_area" id={zone.id} />
          </>
        }
      />

      <RecordSection
        id="outline"
        title="Outline"
        description="Saving a new outline keeps the earlier ones, so past records still show the shape they used."
      >
        {shapeError ? (
          <Notice tone="critical" role="alert" title="The outline was not saved">
            {shapeError}
          </Notice>
        ) : null}
        <ZoneMap
          label={`Map of ${zone.name}`}
          zones={others}
          edit={{ boundary: zone.boundary, resetKey, onChange: setDraft }}
          mapClassName="h-[26rem] lg:h-[34rem]"
        />
        {dirty ? (
          <div className="flex flex-wrap items-center gap-3">
            <Button pending={update.isPending} onClick={saveShape}>
              Save outline
            </Button>
            <Button variant="secondary" disabled={update.isPending} onClick={discard}>
              Discard changes
            </Button>
            <span className="text-sm text-ink-muted">The outline has unsaved changes.</span>
          </div>
        ) : null}
      </RecordSection>

      <div className="grid gap-6 xl:grid-cols-2">
        <ZoneCaregivers ids={zone.caregiver_ids} />

        <RecordSection id="remove" title="Remove zone">
          {removeError ? (
            <Notice tone="critical" role="alert" title="The zone was not removed">
              {removeError}
            </Notice>
          ) : null}
          <p className="text-sm text-ink">
            {count > 0
              ? `Removing takes this zone off the records of ${caregiverCount(count).toLowerCase()}. `
              : ''}
            The zone and its earlier outlines are kept for history, but no longer listed.
          </p>
          <div>
            <Button variant="danger" onClick={() => setConfirmRemove(true)}>
              Remove zone
            </Button>
          </div>
        </RecordSection>
      </div>

      <RenameDialog zone={zone} open={renaming} onOpenChange={setRenaming} />
      <ConfirmDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title={`Remove ${zone.name}?`}
        confirmLabel="Remove zone"
        tone="danger"
        pending={remove.isPending}
        onConfirm={removeZone}
      >
        {count > 0 ? (
          <p>
            {caregiverCount(count)} will no longer have this zone. Their other zones are not
            changed.
          </p>
        ) : null}
        <p>Its history is kept, and its name can be used for a new zone.</p>
      </ConfirmDialog>
      {guard.dialog}
    </>
  );
}

export function ZonePage() {
  const id = Number(useParams().zoneId);
  const valid = Number.isInteger(id) && id > 0;
  const query = useZone(id, { enabled: valid });
  useDocumentTitle(query.data?.name ?? 'Zone');

  if (!valid) return <NotFoundPage />;
  if (query.isPending) {
    return (
      <div className="flex flex-col gap-4" aria-busy>
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }
  if (query.isError) {
    if (isApiError(query.error) && query.error.kind === 'not_found') return <NotFoundPage />;
    return (
      <Notice
        tone="critical"
        title="Could not load this zone"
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
  return <ZoneRecord key={query.data.id} zone={query.data} />;
}
