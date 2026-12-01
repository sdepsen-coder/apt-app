import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import * as service from '@/services/announcements.service';

export const useAnnouncements = (limit?: number) =>
  useQuery({
    queryKey: ['announcements', 'list', limit ?? 'all'],
    queryFn: () => service.listAnnouncements(limit),
  });
export const useAnnouncement = (id: string) =>
  useQuery({
    queryKey: ['announcements', 'detail', id],
    queryFn: () => service.getAnnouncement(id),
    enabled: !!id,
  });

function useInvalidate() {
  const qc = useQueryClient();
  return () =>
    Promise.all(
      ['announcements', 'dashboard', 'notifications'].map((k) =>
        qc.invalidateQueries({ queryKey: [k] }),
      ),
    );
}
export function useCreateAnnouncement() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: service.createAnnouncement, onSuccess: invalidate });
}
export function useDeleteAnnouncement() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: service.deleteAnnouncement, onSuccess: invalidate });
}
