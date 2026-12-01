import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import * as service from '@/services/notifications.service';

const POLL_MS = 30_000; // TODO: Supabase Realtime ile anlık güncelleme

export const useNotifications = () =>
  useQuery({
    queryKey: ['notifications', 'list'],
    queryFn: () => service.listNotifications(),
    refetchInterval: POLL_MS,
  });

export const useUnreadCount = () =>
  useQuery({
    queryKey: ['notifications', 'unread'],
    queryFn: service.countUnread,
    refetchInterval: POLL_MS,
  });

export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: service.markRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
}

export function useMarkAllRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: service.markAllRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
}
