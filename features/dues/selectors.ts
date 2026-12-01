import { monthKey } from '@/lib/dates';
import type { Charge, ChargeStatus } from '@/types/finance';

export interface ChargeSummary {
  /** Henüz tam ödenmemiş (onaylanmamış) borçlar. */
  open: Charge[];
  paid: Charge[];
  /** Toplam açık bakiye (faiz dahil). Onay bekleyen ödemeler henüz düşülmez. */
  totalOpen: number;
  /** Bu ay vadesi gelen açık borçlar. */
  thisMonth: number;
  /** Şu an ödenmesi gereken: bu ay ve daha önce vadesi gelen açık borçlar (gecikenler dahil). */
  dueNow: number;
  /** Vadesi geçmiş (Gecikti) açık borçlar. */
  overdue: number;
  overdueCount: number;
  /** "Ödeme Bildirildi" durumunda onay bekleyen tutar. */
  awaitingApproval: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** `today`: "YYYY-MM-DD" (yerel). */
export function summarizeCharges(charges: Charge[], today: string): ChargeSummary {
  const open = charges.filter((c) => c.displayStatus !== 'approved' && c.remaining > 0);
  const paid = charges.filter((c) => c.displayStatus === 'approved');
  const sum = (xs: Charge[]) => round2(xs.reduce((s, c) => s + c.remaining, 0));
  const overdueCharges = open.filter((c) => c.displayStatus === 'overdue');
  return {
    open,
    paid,
    totalOpen: sum(open),
    thisMonth: sum(open.filter((c) => monthKey(c.dueDate) === monthKey(today))),
    dueNow: sum(open.filter((c) => monthKey(c.dueDate) <= monthKey(today))),
    overdue: sum(overdueCharges),
    overdueCount: overdueCharges.length,
    awaitingApproval: sum(open.filter((c) => c.displayStatus === 'payment_reported')),
  };
}

export const STATUS_TONE: Record<
  ChargeStatus,
  'neutral' | 'success' | 'warning' | 'danger' | 'brand'
> = {
  pending: 'neutral',
  payment_reported: 'brand',
  approved: 'success',
  overdue: 'danger',
};
