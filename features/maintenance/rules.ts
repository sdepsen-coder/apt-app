import type { UserRole } from '@/constants/roles';
import type { MaintenanceStatus } from '@/types/maintenance';

/**
 * Durum akışı: Açık → Atandı → İşlemde → Tamamlandı  |  tamamlanmamış herhangi bir adım → İptal.
 * Bu tablo yalnızca butonları göstermek içindir; asıl kural veritabanındaki
 * `update_maintenance_status` / `assign_maintenance_request` RPC'lerindedir.
 */
export function availableStatusActions(params: {
  role: UserRole;
  status: MaintenanceStatus;
  isCreator: boolean;
  isAssignee: boolean;
}): MaintenanceStatus[] {
  const { role, status, isCreator, isAssignee } = params;
  if (role === 'admin') {
    if (status === 'assigned') return ['in_progress', 'cancelled'];
    if (status === 'in_progress') return ['completed', 'cancelled'];
    if (status === 'open') return ['cancelled'];
    return [];
  }
  if (role === 'vendor') {
    if (!isAssignee) return [];
    if (status === 'assigned') return ['in_progress'];
    if (status === 'in_progress') return ['completed'];
    return [];
  }
  // resident
  return isCreator && (status === 'open' || status === 'assigned') ? ['cancelled'] : [];
}

export const canAssign = (role: UserRole, status: MaintenanceStatus) =>
  role === 'admin' && (status === 'open' || status === 'assigned');

export const isFinalStatus = (s: MaintenanceStatus) => s === 'completed' || s === 'cancelled';

export const ACTION_LABELS: Record<MaintenanceStatus, string> = {
  open: 'Aç',
  assigned: 'Ata',
  in_progress: 'İşleme al',
  completed: 'Tamamlandı olarak işaretle',
  cancelled: 'Talebi iptal et',
};
