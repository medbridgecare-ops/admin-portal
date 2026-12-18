import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import {
  Button,
  EmptyState,
  Field,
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
import { formatDate } from '@/lib/format/dates';
import { FilterChip } from '@/lib/list/filter-chip';
import { ListBody } from '@/lib/list/list-body';
import { isId, useListParams, type ListConfig } from '@/lib/list/use-list-params';
import { useDocumentTitle } from '@/lib/use-document-title';
import { useLeave } from '../api';
import { LeaveDates } from '../components/leave-dates';
import { LeaveStatusPill } from '../components/leave-status';
import type { LeaveFilter, LeaveSort } from '../types';

const listConfig: ListConfig<LeaveSort, LeaveFilter> = {
  sortable: ['starts_on', 'created_at'],
  defaultSort: { field: 'starts_on', direction: 'desc' },
  filters: { status: ['pending', 'approved', 'declined'], caregiver_id: isId },
  perPage: 25,
};

const COLUMNS = 5;

export function LeaveListPage() {
  useDocumentTitle('Leave');
  const list = useListParams(listConfig);
  const query = useLeave(list.params);
  const page = query.data;
  const caregiverId = list.filters.caregiver_id;
  const caregiverName = page?.data[0]?.caregiver.name;
  const filtered = Boolean(list.filters.status || caregiverId);
  const newLink = caregiverId ? `/leave/new?caregiver=${caregiverId}` : '/leave/new';

  const sortProps = (field: LeaveSort) => ({
    direction: list.sort.field === field ? list.sort.direction : undefined,
    onSort: (direction: 'asc' | 'desc') => list.setSort({ field, direction }),
  });

  return (
    <>
      <PageHeader
        title="Leave"
        description="Days caregivers are away, and their requests for time off. Leave you record here is approved straight away."
        actions={
          <Button asChild>
            <Link to={newLink}>
              <Plus aria-hidden />
              Record leave
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap items-end gap-4">
        <Field label="Status" hideRequirement className="w-56">
          <Select
            value={list.filters.status ?? ''}
            onChange={(event) => list.setFilter('status', event.target.value || undefined)}
          >
            <option value="">All</option>
            <option value="approved">Approved</option>
            <option value="pending">Waiting for a decision</option>
            <option value="declined">Declined</option>
          </Select>
        </Field>
        {caregiverId ? (
          <FilterChip
            label="Caregiver"
            removeLabel="Show leave for every caregiver"
            onRemove={() => list.setFilter('caregiver_id', undefined)}
          >
            <Link
              to={`/caregivers/${caregiverId}`}
              className="text-primary underline-offset-4 hover:underline"
            >
              {caregiverName ?? 'this caregiver'}
            </Link>
          </FilterChip>
        ) : null}
        {filtered ? (
          <Button variant="ghost" onClick={list.reset}>
            Clear filters
          </Button>
        ) : null}
      </div>

      <div
        className="overflow-hidden rounded-surface border border-line bg-surface"
        aria-busy={query.isFetching || undefined}
      >
        <Table caption="Leave">
          <THead>
            <tr>
              <Th>Caregiver</Th>
              <SortableTh {...sortProps('starts_on')} firstDirection="desc">
                Dates
              </SortableTh>
              <Th className="hidden md:table-cell">Reason</Th>
              <Th>Status</Th>
              <SortableTh
                {...sortProps('created_at')}
                firstDirection="desc"
                className="hidden lg:table-cell"
              >
                Recorded
              </SortableTh>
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
                    title="No leave matches these filters"
                    action={
                      <Button variant="secondary" onClick={list.reset}>
                        Clear filters
                      </Button>
                    }
                  >
                    {caregiverId
                      ? 'No leave has been recorded for this caregiver.'
                      : 'Try another status.'}
                  </EmptyState>
                ) : (
                  <EmptyState
                    title="No leave recorded yet"
                    action={
                      <Button asChild>
                        <Link to="/leave/new">Record leave</Link>
                      </Button>
                    }
                  >
                    Record the days a caregiver is away, so their time off is on record before
                    visits are planned.
                  </EmptyState>
                )
              }
              renderRow={(leave) => (
                <Tr key={leave.id}>
                  <Td>
                    <Link
                      to={`/caregivers/${leave.caregiver.id}`}
                      className="font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      {leave.caregiver.name}
                    </Link>
                  </Td>
                  <Td>
                    <LeaveDates leave={leave} />
                  </Td>
                  <Td className="hidden max-w-72 md:table-cell">
                    {leave.reason ? (
                      <span className="line-clamp-2 [overflow-wrap:anywhere]">{leave.reason}</span>
                    ) : (
                      <span className="text-ink-muted">Not given</span>
                    )}
                  </Td>
                  <Td>
                    <LeaveStatusPill status={leave.status} />
                    {leave.requested_by_caregiver ? (
                      <Link
                        to={`/leave/${leave.id}`}
                        className="mt-1 block text-sm font-semibold text-primary underline-offset-4 hover:underline"
                      >
                        {leave.status === 'pending' ? 'Review request' : 'View request'}
                      </Link>
                    ) : null}
                  </Td>
                  <Td className="tabular hidden whitespace-nowrap text-ink-muted lg:table-cell">
                    {formatDate(leave.created_at)}
                  </Td>
                </Tr>
              )}
            />
          </TBody>
        </Table>
        {page && page.meta.total > 0 ? (
          <Pagination
            page={page.meta.current_page}
            lastPage={page.meta.last_page}
            perPage={page.meta.per_page}
            total={page.meta.total}
            noun="leave records"
            onPageChange={list.setPage}
            className="border-t border-line px-4 py-3"
          />
        ) : null}
      </div>
    </>
  );
}
