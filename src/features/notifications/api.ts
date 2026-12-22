import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api, type ListParams } from '@/lib/api';

/** Matches `NotificationDelivery` in openapi.yaml: one row per notification and channel (FR-NT-4). */
export type DeliveryStatus = 'queued' | 'sent' | 'delivered' | 'failed';
export type DeliveryChannel = 'database' | 'push' | 'mail';

export interface Delivery {
  id: number;
  notification_id: string;
  /** The fixed wording. Null for email sent to a configured address. */
  title: string | null;
  recipient: { id: number; name: string };
  channel: DeliveryChannel;
  status: DeliveryStatus;
  attempts: number;
  failure_reason: string | null;
  queued_at: string | null;
  sent_at: string | null;
  delivered_at: string | null;
  failed_at: string | null;
}

export type DeliverySort = 'queued_at' | 'sent_at';
export type DeliveryFilter = 'status' | 'channel' | 'user_id';

/** Notifications hold no patient data, and reading them is not logged, so ordinary query settings. */
export function useDeliveries(params: ListParams<DeliverySort>) {
  return useQuery({
    queryKey: ['notification-deliveries', params],
    queryFn: ({ signal }) =>
      api.getPage<Delivery>('/admin/notification-deliveries', params, signal),
    placeholderData: keepPreviousData,
  });
}
