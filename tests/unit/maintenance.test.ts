import { describe, expect, it } from 'vitest';
import { availableStatusActions, canAssign, isFinalStatus } from '@/features/maintenance/rules';
import { mapRequest, type MaintenanceRequestRow } from '@/types/maintenance';

import { notificationHref } from '@/features/notifications/routing';
import { publishedAtFrom } from '@/features/announcements/publish';

const a = (
  role: 'admin' | 'resident' | 'vendor',
  status: Parameters<typeof availableStatusActions>[0]['status'],
  isCreator = false,
  isAssignee = false,
) => availableStatusActions({ role, status, isCreator, isAssignee });

describe('arıza durum eylemleri (DB kurallarıyla aynı)', () => {
  it('sakin yalnızca kendi açık/atanmış talebini iptal edebilir', () => {
    expect(a('resident', 'open', true)).toEqual(['cancelled']);
    expect(a('resident', 'assigned', true)).toEqual(['cancelled']);
    expect(a('resident', 'in_progress', true)).toEqual([]);
    expect(a('resident', 'open', false)).toEqual([]);
    expect(a('resident', 'completed', true)).toEqual([]);
  });
  it('teknisyen yalnızca atandığı talepte ilerletir', () => {
    expect(a('vendor', 'assigned', false, true)).toEqual(['in_progress']);
    expect(a('vendor', 'in_progress', false, true)).toEqual(['completed']);
    expect(a('vendor', 'assigned', false, false)).toEqual([]);
    expect(a('vendor', 'completed', false, true)).toEqual([]);
  });
  it('yönetici geçerli tüm geçişleri yapabilir; final durumdan çıkamaz', () => {
    expect(a('admin', 'open')).toEqual(['cancelled']);
    expect(a('admin', 'assigned')).toEqual(['in_progress', 'cancelled']);
    expect(a('admin', 'in_progress')).toEqual(['completed', 'cancelled']);
    expect(a('admin', 'completed')).toEqual([]);
    expect(a('admin', 'cancelled')).toEqual([]);
  });
  it('atama yalnızca yönetici ve açık/atanmış talepte', () => {
    expect(canAssign('admin', 'open')).toBe(true);
    expect(canAssign('admin', 'assigned')).toBe(true);
    expect(canAssign('admin', 'in_progress')).toBe(false);
    expect(canAssign('resident', 'open')).toBe(false);
    expect(isFinalStatus('completed') && isFinalStatus('cancelled') && !isFinalStatus('open')).toBe(
      true,
    );
  });
});

describe('mapRequest', () => {
  it('ilişkili alanları çevirir', () => {
    const row: MaintenanceRequestRow = {
      id: 'r',
      building_id: 'b',
      unit_id: null,
      created_by: 'p',
      title: 'Asansör',
      description: '',
      category: 'elevator',
      priority: 'high',
      status: 'open',
      assigned_to: null,
      photo_url: null,
      completed_at: null,
      created_at: '2026-12-01T10:00:00Z',
      unit: null,
      creator: { full_name: 'Ayşe' },
      assignee: null,
    };
    const r = mapRequest(row);
    expect(r.unit).toBeNull();
    expect(r.creatorName).toBe('Ayşe');
    expect(r.assigneeName).toBeNull();
  });
});

describe('notificationHref', () => {
  it('rol bazlı yönlendirme', () => {
    expect(notificationHref('admin', 'payments', 'p1')).toBe('/(admin)/finance/payments/p1');
    expect(notificationHref('resident', 'payments', 'p1')).toBe('/(resident)/dues/payment/p1');
    expect(notificationHref('resident', 'dues_charges', 'c1')).toBe('/(resident)/dues/c1');
    expect(notificationHref('vendor', 'maintenance_requests', 'm1')).toBe('/(vendor)/home/m1');
    expect(notificationHref('admin', 'announcements', 'a1')).toBe('/(admin)/home/announcements/a1');
    expect(notificationHref('vendor', 'announcements', 'a1')).toBeNull();
    expect(notificationHref('resident', null, null)).toBeNull();
    expect(notificationHref('resident', 'unknown', 'x')).toBeNull();
  });
});

describe('publishedAtFrom', () => {
  const now = new Date(2026, 11, 5, 14, 30);
  it('bugün veya geçmiş tarih hemen yayınlanır', () => {
    expect(publishedAtFrom('2026-12-05', now)).toBe(now.toISOString());
    expect(publishedAtFrom('2026-11-01', now)).toBe(now.toISOString());
  });
  it('ileri tarih o gün 09:00 yerel saatte yayınlanır', () => {
    expect(publishedAtFrom('2026-12-10', now)).toBe(new Date(2026, 11, 10, 9, 0, 0).toISOString());
  });
});
