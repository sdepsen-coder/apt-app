import type { Expense, Income } from '@/types/finance';

export interface LedgerSummary {
  income: number;
  expense: number;
  net: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function summarizeLedger(expenses: Expense[], incomes: Income[]): LedgerSummary {
  const income = round2(incomes.reduce((s, i) => s + i.amount, 0));
  const expense = round2(expenses.reduce((s, e) => s + e.amount, 0));
  return { income, expense, net: round2(income - expense) };
}

export type LedgerEntry =
  | { kind: 'income'; id: string; date: string; amount: number; label: string; income: Income }
  | { kind: 'expense'; id: string; date: string; amount: number; label: string; expense: Expense };

/** Gelir ve giderleri tek listede, tarihe göre (yeni → eski) sıralar. */
export function toLedgerEntries(
  expenses: Expense[],
  incomes: Income[],
  labels: { expense: (e: Expense) => string; income: (i: Income) => string },
): LedgerEntry[] {
  const entries: LedgerEntry[] = [
    ...incomes.map((income) => ({
      kind: 'income' as const,
      id: income.id,
      date: income.incomeDate,
      amount: income.amount,
      label: labels.income(income),
      income,
    })),
    ...expenses.map((expense) => ({
      kind: 'expense' as const,
      id: expense.id,
      date: expense.expenseDate,
      amount: expense.amount,
      label: labels.expense(expense),
      expense,
    })),
  ];
  return entries.sort((a, b) => b.date.localeCompare(a.date));
}
