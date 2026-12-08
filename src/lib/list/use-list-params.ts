import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import type { ListParams, SortField } from '@/lib/api';

export type FilterRule = readonly string[] | ((value: string) => boolean);

/** A positive whole number, e.g. a record id. */
export const isId = (value: string) => /^[1-9][0-9]*$/.test(value);

export interface ListConfig<S extends string, F extends string> {
  /** Sortable fields the endpoint accepts. Anything else in the URL is ignored, avoiding a 422. */
  sortable: readonly S[];
  defaultSort: SortField<S>;
  /**
   * Filter names and their allowed values, or a check for open-ended values such as an id.
   * Values that fail are ignored, so a hand-edited URL never causes a 422.
   */
  filters?: Record<F, FilterRule>;
  perPage?: number;
}

export interface ListState<S extends string, F extends string> {
  params: ListParams<S>;
  page: number;
  search: string;
  sort: SortField<S>;
  filters: Partial<Record<F, string>>;
  setPage: (page: number) => void;
  setSearch: (search: string) => void;
  setSort: (sort: SortField<S>) => void;
  setFilter: (name: F, value: string | undefined) => void;
  /** Several filters in one URL update, e.g. a record's type and id together. */
  setFilters: (changes: Partial<Record<F, string | undefined>>) => void;
  reset: () => void;
}

function parseSort<S extends string>(
  raw: string | null,
  config: ListConfig<S, string>,
): SortField<S> {
  if (!raw) return config.defaultSort;
  const direction = raw.startsWith('-') ? 'desc' : 'asc';
  const field = raw.replace(/^-/, '') as S;
  return config.sortable.includes(field) ? { field, direction } : config.defaultSort;
}

const sortToString = (sort: SortField) =>
  sort.direction === 'desc' ? `-${sort.field}` : sort.field;

/**
 * List state (page, search, sort, filters) kept in the URL query string, so lists are
 * shareable and survive the back button (TD-5). Changing search, sort or a filter returns
 * to page one.
 */
export function useListParams<S extends string, F extends string = never>(
  config: ListConfig<S, F>,
): ListState<S, F> {
  const [searchParams, setSearchParams] = useSearchParams();

  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);
  const search = searchParams.get('search') ?? '';
  const sortRaw = searchParams.get('sort');
  const sort = useMemo(() => parseSort(sortRaw, config), [sortRaw, config]);

  const filterKey = Object.keys(config.filters ?? {})
    .map((name) => `${name}=${searchParams.get(name) ?? ''}`)
    .join('&');
  const filters = useMemo(() => {
    const result: Partial<Record<F, string>> = {};
    for (const [name, rule] of Object.entries(config.filters ?? {}) as [F, FilterRule][]) {
      const value = searchParams.get(name);
      if (!value) continue;
      if (typeof rule === 'function' ? rule(value) : rule.includes(value)) result[name] = value;
    }
    return result;
    // filterKey captures the relevant part of searchParams.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey, config.filters]);

  const update = useCallback(
    (changes: Record<string, string | undefined>, resetPage: boolean) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          for (const [key, value] of Object.entries(changes)) {
            if (value === undefined || value === '') next.delete(key);
            else next.set(key, value);
          }
          if (resetPage) next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const params = useMemo<ListParams<S>>(
    () => ({
      page,
      perPage: config.perPage,
      search: search || undefined,
      sort: [sort],
      filter: filters,
    }),
    [page, config.perPage, search, sort, filters],
  );

  return {
    params,
    page,
    search,
    sort,
    filters,
    setPage: (value) => update({ page: value > 1 ? String(value) : undefined }, false),
    setSearch: (value) => update({ search: value.trim() || undefined }, true),
    setSort: (value) => {
      const text = sortToString(value);
      update({ sort: text === sortToString(config.defaultSort) ? undefined : text }, true);
    },
    setFilter: (name, value) => update({ [name]: value }, true),
    setFilters: (changes) => update(changes as Record<string, string | undefined>, true),
    reset: () => setSearchParams(new URLSearchParams(), { replace: true }),
  };
}
