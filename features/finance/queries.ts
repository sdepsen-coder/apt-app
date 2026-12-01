import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import * as financeService from '@/services/finance.service';

export const useLedger = (month: string) =>
  useQuery({ queryKey: ['ledger', month], queryFn: () => financeService.listLedger(month) });

export const useExpense = (id: string) =>
  useQuery({
    queryKey: ['ledger', 'expense', id],
    queryFn: () => financeService.getExpense(id),
    enabled: !!id,
  });

function useInvalidateLedger() {
  const qc = useQueryClient();
  return () =>
    Promise.all(
      ['ledger', 'charges', 'reports', 'dashboard', 'notifications'].map((k) =>
        qc.invalidateQueries({ queryKey: [k] }),
      ),
    );
}

export function useCreateExpense() {
  const invalidate = useInvalidateLedger();
  return useMutation({ mutationFn: financeService.createExpense, onSuccess: invalidate });
}
export function useDeleteExpense() {
  const invalidate = useInvalidateLedger();
  return useMutation({ mutationFn: financeService.deleteExpense, onSuccess: invalidate });
}
export function useCreateIncome() {
  const invalidate = useInvalidateLedger();
  return useMutation({ mutationFn: financeService.createIncome, onSuccess: invalidate });
}
export function useDeleteIncome() {
  const invalidate = useInvalidateLedger();
  return useMutation({ mutationFn: financeService.deleteIncome, onSuccess: invalidate });
}
export function useDistributeExpense() {
  const invalidate = useInvalidateLedger();
  return useMutation({
    mutationFn: (v: { expenseId: string; dueDate: string }) =>
      financeService.distributeExpense(v.expenseId, v.dueDate),
    onSuccess: invalidate,
  });
}
