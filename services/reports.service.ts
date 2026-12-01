import { AppError, toUserMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import {
  mapCollection,
  mapIncomeExpense,
  mapUnpaid,
  type CollectionReport,
  type CollectionRow,
  type IncomeExpenseRow,
  type MaintenanceCount,
  type MonthlyIncomeExpense,
  type UnpaidRow,
  type UnpaidUnit,
} from '@/types/reports';

function fail(error: unknown): never {
  throw new AppError(toUserMessage(error), error);
}

export async function getCollectionReport(period: string): Promise<CollectionReport> {
  const { data, error } = await supabase.rpc('report_collection', { p_period: period });
  if (error) fail(error);
  const row = (data as CollectionRow[] | null)?.[0];
  if (!row) throw new AppError('Rapor oluşturulamadı.');
  return mapCollection(row);
}

export async function getUnpaidUnits(): Promise<UnpaidUnit[]> {
  const { data, error } = await supabase.rpc('report_unpaid_units');
  if (error) fail(error);
  return ((data as UnpaidRow[] | null) ?? []).map(mapUnpaid);
}

export async function getIncomeExpense(year: number): Promise<MonthlyIncomeExpense[]> {
  const { data, error } = await supabase.rpc('report_income_expense', { p_year: year });
  if (error) fail(error);
  return ((data as IncomeExpenseRow[] | null) ?? [])
    .map(mapIncomeExpense)
    .sort((a, b) => a.month - b.month);
}

export async function getMaintenanceStatus(): Promise<MaintenanceCount[]> {
  const { data, error } = await supabase.rpc('report_maintenance_status');
  if (error) fail(error);
  return (data as MaintenanceCount[] | null) ?? [];
}
