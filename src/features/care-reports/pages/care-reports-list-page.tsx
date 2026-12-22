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
import { formatCalendarDate, formatDateTime, formatTime, ukDateOf } from '@/lib/format/dates';
import { FilterChip } from '@/lib/list/filter-chip';
import { ListBody } from '@/lib/list/list-body';
import { isId, useListParams, type ListConfig } from '@/lib/list/use-list-params';
import { useDocumentTitle } from '@/lib/use-document-title';
import { useCareReports } from '../api';
import { CareReportStatusPill } from '../components/report-status';
import type { CareReportFilter, CareReportSort } from '../types';

const listConfig: ListConfig<CareReportSort, CareReportFilter> = {
  sortable: ['updated_at', 'created_at'],
  defaultSort: { field: 'updated_at', direction: 'desc' },
  filters: {
    status: ['submitted', 'returned', 'approved'],
    caregiver_id: isId,
    shift_id: isId,
  },
  perPage: 25,
};

export function CareReportsListPage() {
  useDocumentTitle('Care reports');
  const list = useListParams(listConfig);
  const query = useCareReports(list.params);
  const page = query.data;
  const { caregiver_id: caregiverId, shift_id: shiftId, status } = list.filters;
  const filtered = Boolean(status || caregiverId || shiftId);

  const sortProps = (field: CareReportSort) => ({
    direction: list.sort.field === field ? list.sort.direction : undefined,
    onSort: (direction: 'asc' | 'desc') => list.setSort({ field, direction }),
  });

  return (
    <>
      <PageHeader
        title="Care reports"
        description="What caregivers wrote about each visit. Approve a report, or return it with a comment for the caregiver to correct. Patients named on this page are recorded as viewed in the activity log."
      />

      <div className="flex flex-wrap items-end gap-4">
        <Field label="Status" hideRequirement className="w-60">
          <Select
            value={status ?? ''}
            onChange={(event) => list.setFilter('status', event.target.value || undefined)}
          >
            <option value="">All submitted reports</option>
            <option value="submitted">Waiting for review</option>
            <option value="returned">Returned to caregiver</option>
            <option value="approved">Approved</option>
          </Select>
        </Field>
        {caregiverId ? (
          <FilterChip
            label="Caregiver"
            removeLabel="Show reports from every caregiver"
            onRemove={() => list.setFilter('caregiver_id', undefined)}
          >
            <Link
              to={`/caregivers/${caregiverId}`}
              className="text-primary underline-offset-4 hover:underline"
            >
              {page?.data[0]?.caregiver.name ?? 'this caregiver'}
            </Link>
          </FilterChip>
        ) : null}
        {shiftId ? (
          <FilterChip
            label="Visit"
            removeLabel="Show reports from every visit"
            onRemove={() => list.setFilter('shift_id', undefined)}
          >
            One visit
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
        <Table caption="Care reports">
          <THead>
            <tr>
              <Th>Visit</Th>
              <Th className="hidden md:table-cell">Caregiver</Th>
              <Th>Status</Th>
              <Th className="hidden lg:table-cell">Version</Th>
              <SortableTh {...sortProps('updated_at')} firstDirection="desc">
                Last changed
              </SortableTh>
            </tr>
          </THead>
          <TBody>
            <ListBody
              columns={5}
              isPending={query.isPending}
              error={query.isError ? query.error : null}
              onRetry={() => void query.refetch()}
              rows={page?.data}
              empty={
                filtered ? (
                  <EmptyState
                    title="No care reports match these filters"
                    action={
                      <Button variant="secondary" onClick={list.reset}>
                        Clear filters
                      </Button>
                    }
                  >
                    Try another status.
                  </EmptyState>
                ) : (
                  <EmptyState title="No care reports submitted yet">
                    A report appears here when a caregiver submits it from the Medbridge app.
                    Reports still being written are not shown.
                  </EmptyState>
                )
              }
              renderRow={(report) => (
                <Tr key={report.id}>
                  <Td>
                    <Link
                      to={`/care-reports/${report.id}`}
                      className="font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      {report.shift.patient.full_legal_name}
                    </Link>
                    <span className="tabular block text-sm text-ink-muted">
                      {formatCalendarDate(ukDateOf(report.shift.starts_at))},{' '}
                      {formatTime(report.shift.starts_at)} to {formatTime(report.shift.ends_at)}
                    </span>
                    <span className="block text-sm text-ink-muted md:hidden">
                      {report.caregiver.name}
                    </span>
                  </Td>
                  <Td className="hidden md:table-cell">
                    <Link
                      to={`/caregivers/${report.caregiver.id}`}
                      className="text-primary underline-offset-4 hover:underline"
                    >
                      {report.caregiver.name}
                    </Link>
                  </Td>
                  <Td>
                    <CareReportStatusPill status={report.status} />
                  </Td>
                  <Td className="tabular hidden text-ink-muted lg:table-cell">
                    {report.latest_version}
                  </Td>
                  <Td className="tabular whitespace-nowrap text-ink-muted">
                    {formatDateTime(report.updated_at)}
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
            noun="care reports"
            onPageChange={list.setPage}
            className="border-t border-line px-4 py-3"
          />
        ) : null}
      </div>
    </>
  );
}
