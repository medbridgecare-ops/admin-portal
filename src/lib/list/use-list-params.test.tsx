import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { isId, useListParams, type ListConfig } from './use-list-params';

const config: ListConfig<'name' | 'created_at', 'status' | 'caregiver_id'> = {
  sortable: ['name', 'created_at'],
  defaultSort: { field: 'created_at', direction: 'desc' },
  filters: { status: ['active', 'deactivated'], caregiver_id: isId },
};

function setup(path: string) {
  let router!: ReturnType<typeof createMemoryRouter>;
  const wrapper = ({ children }: { children: ReactNode }) => {
    router ??= createMemoryRouter([{ path: '*', element: children }], { initialEntries: [path] });
    return <RouterProvider router={router} />;
  };
  const hook = renderHook(() => useListParams(config), { wrapper });
  return { hook, search: () => router.state.location.search };
}

describe('useListParams', () => {
  it('reads list state from the URL', () => {
    const { hook } = setup('/patients?page=3&search=oka&sort=name&status=active');
    expect(hook.result.current.params).toEqual({
      page: 3,
      perPage: undefined,
      search: 'oka',
      sort: [{ field: 'name', direction: 'asc' }],
      filter: { status: 'active' },
    });
  });

  it('ignores values the endpoint would refuse', () => {
    const { hook } = setup('/patients?page=-2&sort=-password&status=archived');
    expect(hook.result.current.page).toBe(1);
    expect(hook.result.current.sort).toEqual(config.defaultSort);
    expect(hook.result.current.filters).toEqual({});
  });

  it('checks open-ended filters such as ids', () => {
    expect(setup('/leave?caregiver_id=42').hook.result.current.filters).toEqual({
      caregiver_id: '42',
    });
    for (const bad of ['0', '-1', '4.5', 'abc', '07']) {
      expect(setup(`/leave?caregiver_id=${bad}`).hook.result.current.filters).toEqual({});
    }
  });

  it('returns to page one when search, sort or a filter changes', () => {
    const { hook, search } = setup('/patients?page=4');
    act(() => hook.result.current.setSearch('  smith '));
    expect(search()).toBe('?search=smith');
    act(() => hook.result.current.setPage(2));
    act(() => hook.result.current.setFilter('status', 'deactivated'));
    expect(new URLSearchParams(search()).get('page')).toBeNull();
    act(() => hook.result.current.setSort({ field: 'name', direction: 'desc' }));
    expect(new URLSearchParams(search()).get('sort')).toBe('-name');
  });

  it('keeps the default sort out of the URL', () => {
    const { hook, search } = setup('/patients?sort=name');
    act(() => hook.result.current.setSort({ field: 'created_at', direction: 'desc' }));
    expect(search()).toBe('');
  });
});
