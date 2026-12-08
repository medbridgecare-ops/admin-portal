import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import {
  Button,
  EmptyState,
  Field,
  PageHeader,
  Pagination,
  SearchInput,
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
import { ListBody } from '@/lib/list/list-body';
import { useListParams, type ListConfig } from '@/lib/list/use-list-params';
import { useDocumentTitle } from '@/lib/use-document-title';
import { useCaregivers } from '../api';
import { AccountStatus, CodeStatus } from '../components/caregiver-status';
import type { CaregiverFilter, CaregiverSort } from '../types';

const listConfig: ListConfig<CaregiverSort, CaregiverFilter> = {
  sortable: ['name', 'email', 'created_at'],
  defaultSort: { field: 'created_at', direction: 'desc' },
  filters: { status: ['active', 'deactivated'] },
  perPage: 25,
};

const COLUMNS = 6;

export function CaregiversListPage() {
  useDocumentTitle('Caregivers');
  const list = useListParams(listConfig);
  const query = useCaregivers(list.params);
  const page = query.data;
  const filtered = Boolean(list.search || list.filters.status);

  const sortProps = (field: CaregiverSort) => ({
    direction: list.sort.field === field ? list.sort.direction : undefined,
    onSort: (direction: 'asc' | 'desc') => list.setSort({ field, direction }),
  });

  return (
    <>
      <PageHeader
        title="Caregivers"
        description="Caregiver accounts and the access codes that let them open the Medbridge app."
        actions={
          <Button asChild>
            <Link to="/caregivers/new">
              <Plus aria-hidden />
              Add caregiver
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap items-end gap-4">
        <SearchInput
          label="Search caregivers"
          placeholder="Name, email or phone"
          value={list.search}
          onSearch={list.setSearch}
          className="w-full sm:w-80"
        />
        <Field label="Account status" hideRequirement className="w-48">
          <Select
            value={list.filters.status ?? ''}
            onChange={(event) => list.setFilter('status', event.target.value || undefined)}
          >
            <option value="">All</option>
            <option value="active">Active</option>
            <option value="deactivated">Deactivated</option>
          </Select>
        </Field>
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
        <Table caption="Caregivers">
          <THead>
            <tr>
              <SortableTh {...sortProps('name')}>Name</SortableTh>
              <SortableTh {...sortProps('email')} className="hidden lg:table-cell">
                Email
              </SortableTh>
              <Th>Phone</Th>
              <Th>Account</Th>
              <Th>Access code</Th>
              <SortableTh {...sortProps('created_at')} firstDirection="desc">
                Added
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
                    title="No caregivers match these filters"
                    action={
                      <Button variant="secondary" onClick={list.reset}>
                        Clear filters
                      </Button>
                    }
                  >
                    Check the spelling, or search by phone number or email instead.
                  </EmptyState>
                ) : (
                  <EmptyState
                    title="No caregivers yet"
                    action={
                      <Button asChild>
                        <Link to="/caregivers/new">Add caregiver</Link>
                      </Button>
                    }
                  >
                    Add a caregiver to create their account and access code. They get an email to
                    set their password.
                  </EmptyState>
                )
              }
              renderRow={(caregiver) => (
                <Tr key={caregiver.id} className="hover:bg-paper">
                  <Td>
                    <Link
                      to={`/caregivers/${caregiver.id}`}
                      className="font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      {caregiver.name}
                    </Link>
                    {/* Narrow screens: the email sits under the name instead of in its own column. */}
                    <span className="block text-xs text-ink-muted lg:hidden">
                      {caregiver.email}
                    </span>
                  </Td>
                  <Td className="hidden lg:table-cell">{caregiver.email}</Td>
                  <Td className="tabular whitespace-nowrap">{caregiver.phone}</Td>
                  <Td>
                    <AccountStatus status={caregiver.status} />
                  </Td>
                  <Td>
                    <CodeStatus
                      status={caregiver.access_code_status}
                      accountActive={caregiver.status === 'active'}
                    />
                  </Td>
                  <Td className="tabular whitespace-nowrap text-ink-muted">
                    {formatDate(caregiver.created_at)}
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
            noun="caregivers"
            onPageChange={list.setPage}
            className="border-t border-line px-4 py-3"
          />
        ) : null}
      </div>
    </>
  );
}
