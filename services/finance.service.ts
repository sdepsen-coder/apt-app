import * as Crypto from 'expo-crypto';

import { shiftMonth } from '@/lib/dates';
import { AppError, toUserMessage } from '@/lib/errors';
import type { PickedFile } from '@/lib/files';
import { supabase } from '@/lib/supabase';
import {
  mapExpense,
  mapIncome,
  type Expense,
  type ExpenseCategory,
  type ExpenseRow,
  type Income,
  type IncomeCategory,
  type IncomeRow,
} from '@/types/finance';
import { removeFile, uploadFile } from './storage.service';

function fail(error: unknown): never {
  throw new AppError(toUserMessage(error), error);
}

/** `month`: ayın ilk günü ("YYYY-MM-01"). */
export async function listLedger(
  month: string,
): Promise<{ expenses: Expense[]; incomes: Income[] }> {
  const next = shiftMonth(month, 1);
  const [e, i] = await Promise.all([
    supabase
      .from('expenses')
      .select('*')
      .gte('expense_date', month)
      .lt('expense_date', next)
      .order('expense_date', { ascending: false })
      .returns<ExpenseRow[]>(),
    supabase
      .from('incomes')
      .select('*')
      .gte('income_date', month)
      .lt('income_date', next)
      .order('income_date', { ascending: false })
      .returns<IncomeRow[]>(),
  ]);
  if (e.error) fail(e.error);
  if (i.error) fail(i.error);
  return { expenses: (e.data ?? []).map(mapExpense), incomes: (i.data ?? []).map(mapIncome) };
}

export async function getExpense(id: string): Promise<Expense> {
  const { data, error } = await supabase
    .from('expenses')
    .select('*')
    .eq('id', id)
    .maybeSingle<ExpenseRow>();
  if (error) fail(error);
  if (!data) throw new AppError('Gider kaydı bulunamadı.');
  return mapExpense(data);
}

export async function createExpense(p: {
  buildingId: string;
  category: ExpenseCategory;
  amount: number;
  expenseDate: string;
  description: string | null;
  file: PickedFile | null;
  onProgress?: (fraction: number) => void;
}): Promise<string> {
  const id = Crypto.randomUUID();
  const receiptPath = p.file
    ? await uploadFile({
        bucket: 'expense-receipts',
        recordId: id,
        fileId: Crypto.randomUUID(),
        file: p.file,
        onProgress: p.onProgress,
      })
    : null;

  const { error } = await supabase.from('expenses').insert({
    id,
    building_id: p.buildingId,
    category: p.category,
    amount: p.amount,
    expense_date: p.expenseDate,
    description: p.description,
    receipt_url: receiptPath,
  });
  if (error) {
    if (receiptPath) await removeFile('expense-receipts', receiptPath);
    fail(error);
  }
  return id;
}

export async function deleteExpense(id: string): Promise<void> {
  const { error } = await supabase.from('expenses').delete().eq('id', id);
  if (error) fail(error);
}

export async function createIncome(p: {
  buildingId: string;
  category: IncomeCategory;
  amount: number;
  incomeDate: string;
  description: string | null;
}): Promise<void> {
  const { error } = await supabase.from('incomes').insert({
    building_id: p.buildingId,
    category: p.category,
    amount: p.amount,
    income_date: p.incomeDate,
    description: p.description,
  });
  if (error) fail(error);
}

export async function deleteIncome(id: string): Promise<void> {
  const { error } = await supabase.from('incomes').delete().eq('id', id);
  if (error) fail(error);
}

/** Gideri dairelere dağıtır (ilk sürüm: eşit). Oluşan borç kaydı sayısını döner. */
export async function distributeExpense(expenseId: string, dueDate: string): Promise<number> {
  const { data, error } = await supabase.rpc('distribute_expense', {
    p_expense_id: expenseId,
    p_due_date: dueDate,
    p_method: 'equal',
  });
  if (error) fail(error);
  return data as number;
}
