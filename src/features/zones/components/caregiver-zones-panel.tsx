import { MapPinned } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Button, Checkbox, Dialog, Notice, SearchInput, Skeleton, toast } from '@/design-system';
import { useSession } from '@/features/auth/session';
import { describeError } from '@/lib/api';
import { RecordSection } from '@/lib/ui/record';
import { ALL_ZONES, useAllZones, useCaregiverZones, useSetCaregiverZones } from '../api';
import type { Zone } from '../types';

/** A search box appears once the list is longer than this. */
const SEARCH_FROM = 8;

function ChooseZonesDialog({
  caregiverId,
  name,
  current,
  open,
  onOpenChange,
}: {
  caregiverId: number;
  name: string;
  current: Zone[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const all = useAllZones({ enabled: open });
  const save = useSetCaregiverZones(caregiverId);
  const [chosen, setChosen] = useState(() => new Set(current.map((zone) => zone.id)));
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const zones = all.data?.data ?? [];
  const shown = zones.filter((zone) => zone.name.toLowerCase().includes(search.toLowerCase()));

  const close = (next: boolean) => {
    if (save.isPending) return;
    if (!next) {
      setChosen(new Set(current.map((zone) => zone.id)));
      setSearch('');
      setError(null);
    }
    onOpenChange(next);
  };

  const toggle = (id: number, on: boolean) =>
    setChosen((previous) => {
      const next = new Set(previous);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const submit = () => {
    setError(null);
    save.mutate(
      [...chosen].sort((a, b) => a - b),
      {
        onSuccess: () => {
          toast.success('Zones saved');
          onOpenChange(false);
        },
        onError: (failure) => setError(describeError(failure)),
      },
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={`Choose ${name}’s zones`}
      description="Tick every zone they work in."
      footer={
        <>
          <Button variant="secondary" disabled={save.isPending} onClick={() => close(false)}>
            Cancel
          </Button>
          <Button pending={save.isPending} disabled={!all.isSuccess} onClick={submit}>
            Save zones
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error ? (
          <Notice tone="critical" role="alert" title="The zones were not saved">
            {error}
          </Notice>
        ) : null}
        {all.isPending ? (
          <div className="flex flex-col gap-2" aria-busy>
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-5 w-40" />
          </div>
        ) : all.isError ? (
          <Notice
            tone="critical"
            title="Could not load zones"
            action={
              <Button variant="secondary" size="sm" onClick={() => void all.refetch()}>
                Try again
              </Button>
            }
          >
            {describeError(all.error)}
          </Notice>
        ) : zones.length === 0 ? (
          <p className="text-sm text-ink">
            No zones have been drawn yet.{' '}
            <Link
              to="/zones/new"
              className="font-semibold text-primary underline underline-offset-4"
            >
              Draw a zone
            </Link>
          </p>
        ) : (
          <>
            {zones.length > SEARCH_FROM ? (
              <SearchInput
                label="Search zones"
                placeholder="Zone name"
                value={search}
                onSearch={setSearch}
              />
            ) : null}
            <fieldset className="flex flex-col gap-3">
              <legend className="sr-only">Zones</legend>
              {shown.map((zone) => (
                <Checkbox
                  key={zone.id}
                  label={zone.name}
                  checked={chosen.has(zone.id)}
                  onChange={(event) => toggle(zone.id, event.target.checked)}
                />
              ))}
              {shown.length === 0 ? (
                <p className="text-sm text-ink-muted">No zone name contains “{search}”.</p>
              ) : null}
            </fieldset>
            <p className="text-sm text-ink-muted" aria-live="polite">
              {chosen.size === 0
                ? 'No zones chosen.'
                : chosen.size === 1
                  ? '1 zone chosen.'
                  : `${chosen.size} zones chosen.`}
            </p>
            {(all.data?.meta.total ?? 0) > ALL_ZONES ? (
              <Notice tone="caution" title={`Only the first ${ALL_ZONES} zones are listed`}>
                Search to find the others.
              </Notice>
            ) : null}
          </>
        )}
      </div>
    </Dialog>
  );
}

/** The caregiver's zones, on their record. Deactivated caregivers keep theirs (API ZN-5). */
export function CaregiverZonesPanel({ caregiverId, name }: { caregiverId: number; name: string }) {
  const { can } = useSession();
  const allowed = can('zones.manage');
  const query = useCaregiverZones(caregiverId, { enabled: allowed });
  const [choosing, setChoosing] = useState(false);
  const first = name.split(' ')[0] ?? name;
  if (!allowed) return null;

  return (
    <RecordSection
      id="zones"
      title="Zones"
      description={`The areas ${first} works in.`}
      actions={
        query.isSuccess ? (
          <Button variant="secondary" size="sm" onClick={() => setChoosing(true)}>
            <MapPinned aria-hidden />
            Change zones
          </Button>
        ) : null
      }
    >
      {query.isPending ? (
        <Skeleton className="h-5 w-56" />
      ) : query.isError ? (
        <Notice
          tone="critical"
          title="Could not load zones"
          action={
            <Button variant="secondary" size="sm" onClick={() => void query.refetch()}>
              Try again
            </Button>
          }
        >
          {describeError(query.error)}
        </Notice>
      ) : query.data.data.length === 0 ? (
        <p className="text-sm text-ink-muted">{first} has no zones yet.</p>
      ) : (
        <ul aria-label={`Zones for ${name}`} className="flex flex-wrap gap-2">
          {query.data.data.map((zone) => (
            <li key={zone.id}>
              <Link
                to={`/zones/${zone.id}`}
                className="inline-flex rounded-control border border-line px-2.5 py-1 text-sm font-semibold text-primary hover:border-primary hover:bg-primary-soft"
              >
                {zone.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {query.isSuccess ? (
        <ChooseZonesDialog
          key={query.data.data.map((zone) => zone.id).join(',')}
          caregiverId={caregiverId}
          name={name}
          current={query.data.data}
          open={choosing}
          onOpenChange={setChoosing}
        />
      ) : null}
    </RecordSection>
  );
}
