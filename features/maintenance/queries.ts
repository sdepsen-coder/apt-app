import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import * as service from '@/services/maintenance.service';
import type { MaintenanceStatus } from '@/types/maintenance';

export const useRequests = (filter: { status?: MaintenanceStatus } = {}) =>
  useQuery({
    queryKey: ['maintenance', 'list', filter],
    queryFn: () => service.listRequests(filter),
  });
export const useRequest = (id: string) =>
  useQuery({
    queryKey: ['maintenance', 'detail', id],
    queryFn: () => service.getRequest(id),
    enabled: !!id,
  });
export const useRequestUpdates = (id: string) =>
  useQuery({
    queryKey: ['maintenance', 'updates', id],
    queryFn: () => service.listUpdates(id),
    enabled: !!id,
  });

function useInvalidate() {
  const qc = useQueryClient();
  return () =>
    Promise.all(
      ['maintenance', 'notifications', 'dashboard', 'reports'].map((k) =>
        qc.invalidateQueries({ queryKey: [k] }),
      ),
    );
}

export function useCreateRequest() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: service.createRequest, onSuccess: invalidate });
}
export function useAddComment() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: service.addComment, onSuccess: invalidate });
}
export function useAssignRequest() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (v: { requestId: string; vendorId: string }) =>
      service.assignRequest(v.requestId, v.vendorId),
    onSuccess: invalidate,
  });
}
export function useUpdateStatus() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: service.updateStatus, onSuccess: invalidate });
}
