import {
  Button,
  EmptyState,
  Field,
  PageHeader,
  Pagination,
  Select,
  SortableTh,
  StatusPill,
  statusIcons,
  Table,
  TBody,
  Th,
  THead,
  Td,
  Tr,
  type Tone,
} from '@/design-system';
import { formatDateTime } from '@/lib/format/dates';
import { FilterChip } from '@/lib/list/filter-chip';
import { ListBody } from '@/lib/list/list-body';
import { isId, useListParams, type ListConfig } from '@/lib/list/use-list-params';
import { useDocumentTitle } from '@/lib/use-document-title';
import {
  useDeliveries,
  type Delivery,
  type DeliveryChannel,
  type DeliveryFilter,
  type DeliverySort,
  type DeliveryStatus,
} from '../api';

const CHANNELS: Record<DeliveryChannel, string> = {
  database: 'In the app',
  push: 'Push notification',
  mail: 'Email',
};

const STATUSES: Record<
  DeliveryStatus,
  { tone: Tone; icon: keyof typeof statusIcons; label: string }
> = {
  queued: { tone: 'neutral', icon: 'pending', label: 'Queued' },
  sent: { tone: 'info', icon: 'info', label: 'Sent' },
  delivered: { tone: 'positive', icon: 'active', label: 'Delivered' },
  failed: { tone: 'critical', icon: 'warning', label: 'Failed' },
};

/** The API gives short codes. A code not listed here is the push service's own reason. */
const FAILURES: Record<string, string> = {
  no_registered_device: 'No phone is signed in to the app. The in-app copy still arrives.',
  not_delivered: 'The push service did not pass it to any phone.',
  push_service_unavailable: 'The push service could not be reached.',
};

const listConfig: ListConfig<DeliverySort, DeliveryFilter> = {
  sortable: ['queued_at', 'sent_at'],
  defaultSort: { field: 'queued_at', direction: 'desc' },
  filters: {
    status: Object.keys(STATUSES),
    channel: Object.keys(CHANNELS),
    user_id: isId,
  },
  perPage: 25,
};

function failureText(delivery: Delivery): string | null {
  if (!delivery.failure_reason) return null;
  return FAILURES[delivery.failure_reason] ?? `Reason given: ${delivery.failure_reason}`;
}

/** The latest moment in a delivery's life, labelled by what happened. */
function lastEvent(delivery: Delivery): string {
  if (delivery.failed_at) return `Failed ${formatDateTime(delivery.failed_at)}`;
  if (delivery.delivered_at) return `Delivered ${formatDateTime(delivery.delivered_at)}`;
  if (delivery.sent_at) return `Sent ${formatDateTime(delivery.sent_at)}`;
  return 'Not sent yet';
}

export function DeliveriesPage() {
  useDocumentTitle('Notification delivery');
  const list = useListParams(listConfig);
  const query = useDeliveries(list.params);
  const page = query.data;
  const { status, channel, user_id: userId } = list.filters;
  const filtered = Boolean(status || channel || userId);

  const sortProps = (field: DeliverySort) => ({
    direction: list.sort.field === field ? list.sort.direction : undefined,
    onSort: (direction: 'asc' | 'desc') => list.setSort({ field, direction }),
  });

  return (
    <>
      <PageHeader
        title="Notification delivery"
        description="Whether each notification to a caregiver was sent. A push marked Delivered was handed to Apple or Google, which does not confirm the phone received it. Email to an address set up for leave requests is not listed."
      />

      <div className="flex flex-wrap items-end gap-4">
        <Field label="Status" hideRequirement className="w-48">
          <Select
            value={status ?? ''}
            onChange={(event) => list.setFilter('status', event.target.value || undefined)}
          >
            <option value="">All</option>
            {Object.entries(STATUSES).map(([value, { label }]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Channel" hideRequirement className="w-56">
          <Select
            value={channel ?? ''}
            onChange={(event) => list.setFilter('channel', event.target.value || undefined)}
          >
            <option value="">All</option>
            {Object.entries(CHANNELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        {userId ? (
          <FilterChip
            label="Recipient"
            removeLabel="Show notifications for every recipient"
            onRemove={() => list.setFilter('user_id', undefined)}
          >
            {page?.data[0]?.recipient.name ?? 'One recipient'}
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
        <Table caption="Notification delivery">
          <THead>
            <tr>
              <Th>Notification</Th>
              <Th className="hidden md:table-cell">Channel</Th>
              <Th>Status</Th>
              <SortableTh {...sortProps('queued_at')} firstDirection="desc">
                Queued
              </SortableTh>
              <Th className="hidden lg:table-cell">Attempts</Th>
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
                    title="No notifications match these filters"
                    action={
                      <Button variant="secondary" onClick={list.reset}>
                        Clear filters
                      </Button>
                    }
                  >
                    Try another status or channel.
                  </EmptyState>
                ) : (
                  <EmptyState title="No notifications sent yet">
                    Each notification to a caregiver, and whether it arrived, is listed here.
                  </EmptyState>
                )
              }
              renderRow={(delivery) => {
                const { tone, icon, label } = STATUSES[delivery.status];
                const failure = failureText(delivery);
                return (
                  <Tr key={delivery.id}>
                    <Td className="align-top">
                      <span className="font-semibold [overflow-wrap:anywhere]">
                        {delivery.title ?? 'No in-app copy'}
                      </span>
                      <button
                        type="button"
                        onClick={() => list.setFilter('user_id', String(delivery.recipient.id))}
                        className="block text-left text-sm text-primary underline-offset-4 hover:underline"
                        aria-label={`Show only notifications for ${delivery.recipient.name}`}
                      >
                        {delivery.recipient.name}
                      </button>
                      <span className="block text-sm text-ink-muted md:hidden">
                        {CHANNELS[delivery.channel]}
                      </span>
                    </Td>
                    <Td className="hidden align-top md:table-cell">{CHANNELS[delivery.channel]}</Td>
                    <Td className="align-top">
                      <StatusPill tone={tone} icon={statusIcons[icon]}>
                        {label}
                      </StatusPill>
                      <span className="tabular mt-1 block text-sm text-ink-muted">
                        {lastEvent(delivery)}
                      </span>
                      {failure ? (
                        <span className="mt-1 block max-w-72 text-sm text-ink">{failure}</span>
                      ) : null}
                    </Td>
                    <Td className="tabular align-top whitespace-nowrap text-ink-muted">
                      {delivery.queued_at ? formatDateTime(delivery.queued_at) : 'Not recorded'}
                    </Td>
                    <Td className="tabular hidden align-top text-ink-muted lg:table-cell">
                      {delivery.attempts}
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
            noun="notifications"
            onPageChange={list.setPage}
            className="border-t border-line px-4 py-3"
          />
        ) : null}
      </div>
    </>
  );
}
