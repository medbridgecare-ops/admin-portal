import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  Button,
  cn,
  EmptyState,
  Notice,
  PageHeader,
  Pagination,
  SearchInput,
  Skeleton,
} from '@/design-system';
import { describeError } from '@/lib/api';
import { formatDate } from '@/lib/format/dates';
import { useListParams, type ListConfig } from '@/lib/list/use-list-params';
import { useDocumentTitle } from '@/lib/use-document-title';
import { useZones } from '../api';
import { partsLabel } from '../boundary';
import { ZoneMap } from '../components/zone-map';
import { caregiverCount } from '../text';
import type { ZoneSort } from '../types';

const listConfig: ListConfig<ZoneSort, never> = {
  sortable: ['name', 'created_at'],
  defaultSort: { field: 'name', direction: 'asc' },
  filters: {},
  perPage: 25,
};

export function ZonesListPage() {
  useDocumentTitle('Zones');
  const navigate = useNavigate();
  const list = useListParams(listConfig);
  const query = useZones(list.params);
  const page = query.data;
  const zones = useMemo(() => page?.data ?? [], [page]);
  const [highlighted, setHighlighted] = useState<number | null>(null);
  const empty = page && page.meta.total === 0;

  return (
    <>
      <PageHeader
        title="Zones"
        description="The areas caregivers work in. Choose each caregiver’s zones on their record."
        actions={
          <Button asChild>
            <Link to="/zones/new">
              <Plus aria-hidden />
              New zone
            </Link>
          </Button>
        }
      />

      {empty && !list.search ? (
        <EmptyState
          title="No zones yet"
          action={
            <Button asChild>
              <Link to="/zones/new">Draw a zone</Link>
            </Button>
          }
        >
          Draw the areas your caregivers cover on a map, then give each caregiver their zones.
        </EmptyState>
      ) : (
        <>
          <SearchInput
            label="Search zones"
            placeholder="Zone name"
            value={list.search}
            onSearch={list.setSearch}
            className="w-full sm:w-80"
          />

          <div className="grid gap-4 lg:grid-cols-[minmax(17rem,22rem)_1fr]">
            <div
              className="flex flex-col self-start overflow-hidden rounded-surface border border-line bg-surface lg:order-first"
              aria-busy={query.isFetching || undefined}
            >
              {query.isPending ? (
                <div className="flex flex-col gap-3 p-4" aria-busy>
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-5 w-32" />
                  <Skeleton className="h-5 w-44" />
                </div>
              ) : query.isError ? (
                <div className="p-4">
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
                </div>
              ) : zones.length === 0 ? (
                <EmptyState
                  title="No zones match"
                  action={
                    <Button variant="secondary" onClick={list.reset}>
                      Clear search
                    </Button>
                  }
                >
                  No zone name contains “{list.search}”.
                </EmptyState>
              ) : (
                <ul aria-label="Zones" className="flex flex-col divide-y divide-line">
                  {zones.map((zone) => {
                    const parts = partsLabel(zone.boundary);
                    return (
                      <li key={zone.id}>
                        <Link
                          to={`/zones/${zone.id}`}
                          onMouseEnter={() => setHighlighted(zone.id)}
                          onMouseLeave={() => setHighlighted(null)}
                          onFocus={() => setHighlighted(zone.id)}
                          onBlur={() => setHighlighted(null)}
                          className={cn(
                            'flex flex-col gap-0.5 border-l-4 px-4 py-3 transition-colors duration-150 hover:bg-primary-soft focus-visible:bg-primary-soft',
                            highlighted === zone.id ? 'border-primary' : 'border-transparent',
                          )}
                        >
                          <span className="font-semibold text-primary">{zone.name}</span>
                          <span className="text-sm text-ink-muted">
                            {caregiverCount(zone.caregiver_ids.length)}
                            {parts ? `, ${parts}` : ''}
                          </span>
                          <span className="text-xs text-ink-muted">
                            Changed {formatDate(zone.updated_at)}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
              {page && page.meta.last_page > 1 ? (
                <Pagination
                  page={page.meta.current_page}
                  lastPage={page.meta.last_page}
                  perPage={page.meta.per_page}
                  total={page.meta.total}
                  noun="zones"
                  onPageChange={list.setPage}
                  className="mt-auto border-t border-line px-4 py-3"
                />
              ) : null}
            </div>

            <ZoneMap
              label="Map of the zones in the list"
              zones={zones}
              highlightedId={highlighted}
              onZoneHover={setHighlighted}
              onZoneSelect={(id) => navigate(`/zones/${id}`)}
              className="order-first"
              mapClassName="h-80 lg:h-[34rem]"
            />
          </div>
        </>
      )}
    </>
  );
}
