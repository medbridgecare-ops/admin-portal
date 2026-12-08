import type { ListParams, Query } from './types';

/** Serialises list parameters the way the API expects (API-10). Empty values are omitted. */
export function listParamsToQuery(params: ListParams): Query {
  const query: Query = {};
  if (params.page && params.page > 1) query.page = params.page;
  if (params.perPage) query.per_page = params.perPage;
  const search = params.search?.trim();
  if (search) query.search = search;
  if (params.sort?.length) {
    query.sort = params.sort
      .map((s) => (s.direction === 'desc' ? `-${s.field}` : s.field))
      .join(',');
  }
  for (const [key, value] of Object.entries(params.filter ?? {})) {
    if (value !== undefined && value !== '') query[`filter[${key}]`] = value;
  }
  return query;
}

export function toSearchString(query: Query | undefined): string {
  if (!query) return '';
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    search.append(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}
