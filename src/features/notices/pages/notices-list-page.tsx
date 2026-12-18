import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import {
  Button,
  EmptyState,
  PageHeader,
  Pagination,
  SearchInput,
  SortableTh,
  Table,
  TBody,
  Th,
  THead,
  Td,
  Tr,
} from '@/design-system';
import { formatDateTime } from '@/lib/format/dates';
import { ListBody } from '@/lib/list/list-body';
import { useListParams, type ListConfig } from '@/lib/list/use-list-params';
import { useDocumentTitle } from '@/lib/use-document-title';
import { useNotices, type NoticeSort } from '../api';

const listConfig: ListConfig<NoticeSort, never> = {
  sortable: ['created_at', 'title'],
  defaultSort: { field: 'created_at', direction: 'desc' },
  perPage: 25,
};

export function NoticesListPage() {
  useDocumentTitle('Notice board');
  const list = useListParams(listConfig);
  const query = useNotices(list.params);
  const page = query.data;

  const sortProps = (field: NoticeSort) => ({
    direction: list.sort.field === field ? list.sort.direction : undefined,
    onSort: (direction: 'asc' | 'desc') => list.setSort({ field, direction }),
  });

  return (
    <>
      <PageHeader
        title="Notice board"
        description="Messages to all caregivers, shown in the Medbridge app."
        actions={
          <Button asChild>
            <Link to="/notices/new">
              <Plus aria-hidden />
              Write a notice
            </Link>
          </Button>
        }
      />

      <SearchInput
        label="Search notices"
        placeholder="Words in the title or message"
        value={list.search}
        onSearch={list.setSearch}
        className="max-w-sm"
      />

      <div
        className="overflow-hidden rounded-surface border border-line bg-surface"
        aria-busy={query.isFetching || undefined}
      >
        <Table caption="Notices">
          <THead>
            <tr>
              <SortableTh {...sortProps('title')}>Notice</SortableTh>
              <Th className="hidden md:table-cell">Posted by</Th>
              <SortableTh {...sortProps('created_at')} firstDirection="desc">
                Posted
              </SortableTh>
            </tr>
          </THead>
          <TBody>
            <ListBody
              columns={3}
              isPending={query.isPending}
              error={query.isError ? query.error : null}
              onRetry={() => void query.refetch()}
              rows={page?.data}
              empty={
                list.search ? (
                  <EmptyState
                    title={`No notices match ‘${list.search}’`}
                    action={
                      <Button variant="secondary" onClick={list.reset}>
                        Clear search
                      </Button>
                    }
                  >
                    Try a word from the title or the message.
                  </EmptyState>
                ) : (
                  <EmptyState
                    title="No notices posted yet"
                    action={
                      <Button asChild>
                        <Link to="/notices/new">Write a notice</Link>
                      </Button>
                    }
                  >
                    A notice reaches every active caregiver in the app, with a push notification.
                  </EmptyState>
                )
              }
              renderRow={(notice) => (
                <Tr key={notice.id}>
                  <Td className="align-top">
                    <details>
                      <summary className="cursor-pointer font-semibold text-ink [overflow-wrap:anywhere]">
                        {notice.title}
                      </summary>
                      <p className="max-w-prose pt-2 text-sm whitespace-pre-line text-ink [overflow-wrap:anywhere]">
                        {notice.body}
                      </p>
                    </details>
                  </Td>
                  <Td className="hidden align-top whitespace-nowrap md:table-cell">
                    {notice.posted_by.name}
                  </Td>
                  <Td className="tabular align-top whitespace-nowrap text-ink-muted">
                    {formatDateTime(notice.created_at)}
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
            noun="notices"
            onPageChange={list.setPage}
            className="border-t border-line px-4 py-3"
          />
        ) : null}
      </div>
    </>
  );
}
