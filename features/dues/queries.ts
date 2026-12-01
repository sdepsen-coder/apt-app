import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import * as duesService from '@/services/dues.service';
import * as paymentsService from '@/services/payments.service';
import type { PaymentStatus } from '@/types/finance';

export const duesKeys = {
  charges: ['charges'] as const,
  charge: (id: string) => ['charges', id] as const,
  periods: ['periods'] as const,
  periodCharges: (id: string) => ['periods', id, 'charges'] as const,
  payments: (filter: object = {}) => ['payments', filter] as const,
  payment: (id: string) => ['payments', 'detail', id] as const,
};

export const useCharges = () =>
  useQuery({ queryKey: duesKeys.charges, queryFn: duesService.listCharges });
export const useCharge = (id: string) =>
  useQuery({
    queryKey: duesKeys.charge(id),
    queryFn: () => duesService.getCharge(id),
    enabled: !!id,
  });
export const usePeriods = () =>
  useQuery({ queryKey: duesKeys.periods, queryFn: duesService.listPeriods });
export const usePeriodCharges = (periodId: string | undefined) =>
  useQuery({
    queryKey: duesKeys.periodCharges(periodId ?? ''),
    queryFn: () => duesService.listChargesByPeriod(periodId!),
    enabled: !!periodId,
  });
export const usePayments = (filter: { status?: PaymentStatus; chargeId?: string } = {}) =>
  useQuery({
    queryKey: duesKeys.payments(filter),
    queryFn: () => paymentsService.listPayments(filter),
  });
export const usePayment = (id: string) =>
  useQuery({
    queryKey: duesKeys.payment(id),
    queryFn: () => paymentsService.getPayment(id),
    enabled: !!id,
  });

/** Borç, ödeme, rapor, bildirim ve ana ekran önbelleklerini birlikte yeniler. */
function useInvalidateFinance() {
  const qc = useQueryClient();
  return () =>
    Promise.all(
      ['charges', 'periods', 'payments', 'reports', 'notifications', 'dashboard', 'ledger'].map(
        (k) => qc.invalidateQueries({ queryKey: [k] }),
      ),
    );
}

export function useReportPayment() {
  const invalidate = useInvalidateFinance();
  return useMutation({ mutationFn: paymentsService.reportPayment, onSuccess: invalidate });
}

export function useReviewPayment() {
  const invalidate = useInvalidateFinance();
  return useMutation({ mutationFn: paymentsService.reviewPayment, onSuccess: invalidate });
}

export function useGeneratePeriod() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: (v: { buildingId: string; period: string; dueDate: string }) =>
      duesService.generatePeriod(v.buildingId, v.period, v.dueDate),
    onSuccess: invalidate,
  });
}

export function useAddExtraCharge() {
  const invalidate = useInvalidateFinance();
  return useMutation({ mutationFn: duesService.addExtraCharge, onSuccess: invalidate });
}
