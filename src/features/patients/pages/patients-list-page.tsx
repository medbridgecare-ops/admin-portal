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
import { usePatients } from '../api';
import { PatientStatus } from '../components/patient-fields';
import { BirthDate, preferredNote } from '../components/patient-name';
import type { PatientFilter, PatientSort } from '../types';

const listConfig: ListConfig<PatientSort, PatientFilter> = {
  sortable: ['full_legal_name', 'date_of_birth', 'created_at'],
  defaultSort: { field: 'created_at', direction: 'desc' },
  filters: { status: ['active', 'deactivated'] },
  perPage: 25,
};

const COLUMNS = 5;

export function PatientsListPage() {
  useDocumentTitle('Patients');
  const list = useListParams(listConfig);
  const query = usePatients(list.params);
  const page = query.data;
  const filtered = Boolean(list.search || list.filters.status);

  const sortProps = (field: PatientSort, firstDirection: 'asc' | 'desc' = 'asc') => ({
    direction: list.sort.field === field ? list.sort.direction : undefined,
    onSort: (direction: 'asc' | 'desc') => list.setSort({ field, direction }),
    firstDirection,
  });

  return (
    <>
      <PageHeader
        title="Patients"
        description="Every patient shown here is recorded as viewed in the activity log."
        actions={
          <Button asChild>
            <Link to="/patients/new">
              <Plus aria-hidden />
              Register patient
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap items-end gap-4">
        <SearchInput
          label="Search patients"
          placeholder="Name, phone or email"
          value={list.search}
          onSearch={list.setSearch}
          debounceMs={600}
          className="w-full sm:w-80"
        />
        <Field label="Status" hideRequirement className="w-48">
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
        <Table caption="Patients">
          <THead>
            <tr>
              <SortableTh {...sortProps('full_legal_name')}>Name</SortableTh>
              <SortableTh {...sortProps('date_of_birth')}>Date of birth (age)</SortableTh>
              <Th className="hidden lg:table-cell">Phone</Th>
              <Th>Status</Th>
              <SortableTh {...sortProps('created_at', 'desc')}>Registered</SortableTh>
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
                    title="No patients match these filters"
                    action={
                      <Button variant="secondary" onClick={list.reset}>
                        Clear filters
                      </Button>
                    }
                  >
                    Check the spelling, or search by preferred name, phone number or email.
                  </EmptyState>
                ) : (
                  <EmptyState
                    title="No patients registered yet"
                    action={
                      <Button asChild>
                        <Link to="/patients/new">Register patient</Link>
                      </Button>
                    }
                  >
                    Register a patient to record their details, allergies and prescribed medication.
                  </EmptyState>
                )
              }
              renderRow={(patient) => {
                const note = preferredNote(patient);
                return (
                  <Tr key={patient.id} className="hover:bg-paper">
                    <Td>
                      <Link
                        to={`/patients/${patient.id}`}
                        className="font-semibold text-primary underline-offset-4 hover:underline"
                      >
                        {patient.full_legal_name}
                      </Link>
                      {note ? <span className="block text-xs text-ink-muted">{note}</span> : null}
                    </Td>
                    <Td>
                      <BirthDate date={patient.date_of_birth} />
                    </Td>
                    <Td className="tabular hidden whitespace-nowrap lg:table-cell">
                      {patient.phone ?? <span className="text-ink-muted">Not recorded</span>}
                    </Td>
                    <Td>
                      <PatientStatus status={patient.status} />
                    </Td>
                    <Td className="tabular whitespace-nowrap text-ink-muted">
                      {formatDate(patient.created_at)}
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
            noun="patients"
            onPageChange={list.setPage}
            className="border-t border-line px-4 py-3"
          />
        ) : null}
      </div>
    </>
  );
}
