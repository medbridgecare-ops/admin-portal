import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type ListParams } from '@/lib/api';

/** Matches `Notice` in openapi.yaml. */
export interface Notice {
  id: number;
  title: string;
  body: string;
  posted_by: { id: number; name: string };
  created_at: string;
}

export type NoticeSort = 'created_at' | 'title';

export interface NoticeInput {
  title: string;
  body: string;
}

export function useNotices(params: ListParams<NoticeSort>) {
  return useQuery({
    queryKey: ['notices', params],
    queryFn: ({ signal }) => api.getPage<Notice>('/admin/notices', params, signal),
    placeholderData: keepPreviousData,
  });
}

export function usePostNotice() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: NoticeInput) => api.post<Notice>('/admin/notices', input),
    onSuccess: () => client.invalidateQueries({ queryKey: ['notices'] }),
  });
}
