import type { Href } from 'expo-router';

import type { UserRole } from '@/constants/roles';

/** Bildirimin ilişkili kaydına giden rota (rol bazlı). Bilinmiyorsa null. */
export function notificationHref(
  role: UserRole,
  table: string | null,
  id: string | null,
): Href | null {
  if (!table || !id) return null;
  switch (table) {
    case 'payments':
      return role === 'admin'
        ? `/(admin)/finance/payments/${id}`
        : role === 'resident'
          ? `/(resident)/dues/payment/${id}`
          : null;
    case 'dues_charges':
      return role === 'resident' ? `/(resident)/dues/${id}` : null;
    case 'maintenance_requests':
      return role === 'admin'
        ? `/(admin)/maintenance/${id}`
        : role === 'vendor'
          ? `/(vendor)/home/${id}`
          : `/(resident)/maintenance/${id}`;
    case 'announcements':
      return role === 'admin'
        ? `/(admin)/home/announcements/${id}`
        : role === 'resident'
          ? `/(resident)/announcements/${id}`
          : null;
    default:
      return null;
  }
}

export const notificationsHref = (role: UserRole): Href =>
  role === 'admin'
    ? '/(admin)/home/notifications'
    : role === 'vendor'
      ? '/(vendor)/notifications'
      : '/(resident)/notifications';
