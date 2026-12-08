import { ListFilter } from 'lucide-react';
import { Link } from 'react-router';
import {
  Button,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Pagination,
  Select,
  SortableTh,
  Table,
  TBody,
  Th,
  THead,
  Td,
  Tr,
} from '@/design-system';
import { formatDateTime, ukToday } from '@/lib/format/dates';
import { FilterChip } from '@/lib/list/filter-chip';
import { ListBody } from '@/lib/list/list-body';
import { isId, useListParams, type ListConfig } from '@/lib/list/use-list-params';
import { useDocumentTitle } from '@/lib/use-document-title';
import { useActivityLog } from '../api';
import {
  actionLabel,
  entryDetail,
  noActorLabel,
  recordRef,
  relatedOf,
  subjectOf,
  type RecordRef,
} from '../describe';
import type { ActivityEntry, ActivityFilter, ActivitySort } from '../types';
import { ACTION_GROUPS, ACTIONS, SUBJECT_TYPES } from '../vocabulary';

const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);

const listConfig: ListConfig<ActivitySort, ActivityFilter> = {
  sortable: ['id'],
  defaultSort: { field: 'id', direction: 'desc' },
  filters: {
    action: Object.keys(ACTIONS),
    subject_type: Object.keys(SUBJECT_TYPES),
    subject_id: isId,
    actor_id: isId,
    from: isDate,
    to: isDate,
  },
  perPage: 50,
};

const COLUMNS = 4;

const linkStyle = 'text-primary underline-offset-4 hover:underline';

/** A small button that narrows the log to one person or record. */
function NarrowButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button
      variant="ghost"
      size="sm"
      className="h-7 min-h-0 px-1.5 text-ink-muted"
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <ListFilter aria-hidden className="size-4" />
    </Button>
  );
}

function RecordName({ record }: { record: RecordRef }) {
  return record.to ? (
    <Link to={record.to} className={linkStyle}>
      {record.label}
    </Link>
  ) : (
    <span>{record.label}</span>
  );
}

const actionsByGroup = ACTION_GROUPS.map((group) => ({
  group,
  actions: Object.entries(ACTIONS).filter(([, info]) => info.group === group),
}));

export function ActivityLogPage() {
  useDocumentTitle('Activity log');
  const list = useListParams(listConfig);
  const query = useActivityLog(list.params);
  const page = query.data;
  const { filters } = list;
  const filtered = Object.values(filters).some(Boolean);
  const today = ukToday();
  const rangeError =
    filters.from && filters.to && filters.from > filters.to
      ? 'The end date is before the start date.'
      : undefined;

  const actorName =
    page?.data.find((entry) => String(entry.actor?.user_id) === filters.actor_id)?.actor?.name ??
    `User ${filters.actor_id ?? ''}`;
  const subject =
    filters.subject_type && filters.subject_id
      ? recordRef(filters.subject_type, Number(filters.subject_id))
      : null;

  const narrowToActor = (entry: ActivityEntry) => {
    if (entry.actor) list.setFilter('actor_id', String(entry.actor.user_id));
  };
  // Both values change at once, so they go in one URL update.
  const narrowToRecord = (record: RecordRef) => {
    list.setFilters({ subject_type: record.type, subject_id: String(record.id) });
  };

  return (
    <>
      <PageHeader
        title="Activity log"
        description="Every sign-in, change and patient record view, newest first. Entries cannot be changed or removed. Times are UK time."
      />

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start gap-4">
          <Field label="From" hideRequirement>
            <Input
              type="date"
              max={filters.to ?? today}
              className="tabular w-44"
              value={filters.from ?? ''}
              onChange={(event) => list.setFilter('from', event.target.value || undefined)}
            />
          </Field>
          <Field label="To" hideRequirement error={rangeError}>
            <Input
              type="date"
              min={filters.from}
              max={today}
              className="tabular w-44"
              value={filters.to ?? ''}
              onChange={(event) => list.setFilter('to', event.target.value || undefined)}
            />
          </Field>
          <Field label="Action" hideRequirement className="w-72">
            <Select
              value={filters.action ?? ''}
              onChange={(event) => list.setFilter('action', event.target.value || undefined)}
            >
              <option value="">All actions</option>
              {actionsByGroup.map(({ group, actions }) => (
                <optgroup key={group} label={group}>
                  {actions.map(([action, info]) => (
                    <option key={action} value={action}>
                      {info.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </Field>
          <Field label="Record type" hideRequirement className="w-56">
            <Select
              value={filters.subject_type ?? ''}
              onChange={(event) =>
                list.setFilters({
                  subject_type: event.target.value || undefined,
                  subject_id: undefined,
                })
              }
            >
              <option value="">All records</option>
              {Object.entries(SUBJECT_TYPES).map(([type, label]) => (
                <option key={type} value={type}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {filters.actor_id ? (
            <FilterChip
              label="By"
              removeLabel="Show activity by everyone"
              onRemove={() => list.setFilter('actor_id', undefined)}
            >
              {actorName}
            </FilterChip>
          ) : null}
          {subject ? (
            <FilterChip
              label="Record"
              removeLabel="Show activity for every record"
              onRemove={() => list.setFilters({ subject_type: undefined, subject_id: undefined })}
            >
              <RecordName record={subject} />
            </FilterChip>
          ) : null}
          {filtered ? (
            <Button variant="ghost" onClick={list.reset}>
              Clear filters
            </Button>
          ) : (
            <p className="text-sm text-ink-muted">
              To see one person’s or one record’s activity, use the{' '}
              <ListFilter aria-label="filter" className="inline size-4 align-text-bottom" /> button
              beside them.
            </p>
          )}
        </div>
      </div>

      <div
        className="overflow-hidden rounded-surface border border-line bg-surface"
        aria-busy={query.isFetching || undefined}
      >
        <Table caption="Activity log">
          <THead>
            <tr>
              <SortableTh
                direction={list.sort.direction}
                firstDirection="desc"
                onSort={(direction) => list.setSort({ field: 'id', direction })}
              >
                When
              </SortableTh>
              <Th>Who</Th>
              <Th>What</Th>
              <Th>Record</Th>
            </tr>
          </THead>
          <TBody>
            <ListBody
              columns={COLUMNS}
              isPending={query.isPending}
              error={query.isError ? query.error : null}
              onRetry={() => void query.refetch()}
              rows={page?.data}
              empty={
                filtered ? (
                  <EmptyState
                    title="No activity matches these filters"
                    action={
                      <Button variant="secondary" onClick={list.reset}>
                        Clear filters
                      </Button>
                    }
                  >
                    Try a wider date range or another action.
                  </EmptyState>
                ) : (
                  <EmptyState title="No activity yet">
                    Sign-ins, changes and patient record views appear here as they happen.
                  </EmptyState>
                )
              }
              renderRow={(entry) => {
                const detail = entryDetail(entry);
                const record = subjectOf(entry);
                const related = relatedOf(entry);
                return (
                  <Tr key={entry.id} className="align-top">
                    <Td className="whitespace-nowrap">
                      <span className="tabular">{formatDateTime(entry.created_at)}</span>
                      {entry.ip_address ? (
                        <span className="tabular block text-xs text-ink-muted">
                          IP {entry.ip_address}
                        </span>
                      ) : null}
                    </Td>
                    <Td>
                      {entry.actor ? (
                        <span className="flex items-center gap-1">
                          <span className="font-semibold">{entry.actor.name}</span>
                          {filters.actor_id ? null : (
                            <NarrowButton
                              label={`Show only activity by ${entry.actor.name}`}
                              onClick={() => narrowToActor(entry)}
                            />
                          )}
                        </span>
                      ) : (
                        <span className="text-ink-muted">{noActorLabel(entry)}</span>
                      )}
                    </Td>
                    <Td className="min-w-56">
                      {actionLabel(entry.action)}
                      {detail ? (
                        <span className="block text-xs text-ink-muted [overflow-wrap:anywhere]">
                          {detail}
                        </span>
                      ) : null}
                    </Td>
                    <Td>
                      {record ? (
                        <span className="flex items-center gap-1 whitespace-nowrap">
                          <RecordName record={record} />
                          {subject ? null : (
                            <NarrowButton
                              label={`Show only activity for ${record.label.toLowerCase()}`}
                              onClick={() => narrowToRecord(record)}
                            />
                          )}
                        </span>
                      ) : (
                        <span className="text-ink-muted">None</span>
                      )}
                      {related.length > 0 ? (
                        <span className="block text-xs text-ink-muted">
                          {related.map((item, index) => (
                            <span key={item.label}>
                              {index > 0 ? ', ' : 'For '}
                              <RecordName record={item} />
                            </span>
                          ))}
                        </span>
                      ) : null}
                    </Td>
                  </Tr>
                );
              }}
            />
          </TBody>
        </Table>
        {page && page.meta.total > 0 ? (
          <Pagination
            page={page.meta.current_page}
            lastPage={page.meta.last_page}
            perPage={page.meta.per_page}
            total={page.meta.total}
            noun="entries"
            onPageChange={list.setPage}
            className="border-t border-line px-4 py-3"
          />
        ) : null}
      </div>
    </>
  );
}
