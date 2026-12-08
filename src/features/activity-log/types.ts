/** Matches `ActivityLogEntry` in openapi.yaml. */
export interface ActivityEntry {
  id: number;
  action: string;
  /** The signed-in person. Null for failed sign-ins and server commands. */
  actor: { user_id: number; name: string } | null;
  subject_type: string | null;
  subject_id: number | null;
  metadata: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: string;
}

/** ListActivityLogRequest: `-id` is newest first. */
export type ActivitySort = 'id';
export type ActivityFilter = 'actor_id' | 'action' | 'subject_type' | 'subject_id' | 'from' | 'to';
