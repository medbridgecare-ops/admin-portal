/** Keyed errors: validation messages per field, or refusals such as `errors.access_code`. */
export type ApiErrors = Record<string, string[]>;

export interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

/** The envelope every wrapped API response uses (API context 2A). */
export interface Envelope<T, M = null> {
  status: boolean;
  message: string;
  data: T;
  meta: M;
  errors: ApiErrors | null;
}

export interface Page<T> {
  data: T[];
  meta: PaginationMeta;
}

export type SortDirection = 'asc' | 'desc';

export interface SortField<F extends string = string> {
  field: F;
  direction: SortDirection;
}

/** List parameters accepted by every paginated endpoint (API-10). */
export interface ListParams<F extends string = string> {
  page?: number;
  perPage?: number;
  search?: string;
  sort?: SortField<F>[];
  filter?: Record<string, string | undefined>;
}

export type QueryValue = string | number | boolean | null | undefined;
export type Query = Record<string, QueryValue>;
