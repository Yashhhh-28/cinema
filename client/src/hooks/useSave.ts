import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';

/** Create (POST base) or update (PATCH base/:id), then refresh `invalidate` queries. */
export function useSave(base: string, invalidate: string[], onSaved?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: unknown }) =>
      api(id ? `${base}/${id}` : base, { method: id ? 'PATCH' : 'POST', body }),
    onSuccess: () => {
      invalidate.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      onSaved?.();
    },
  });
}

export function useRemove(base: string, invalidate: string[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api(`${base}/${id}`, { method: 'DELETE' }),
    onSuccess: () => invalidate.forEach((k) => qc.invalidateQueries({ queryKey: [k] })),
  });
}
