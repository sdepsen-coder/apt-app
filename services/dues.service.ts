import { AppError, toUserMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import {
  mapCharge,
  mapPeriod,
  type Charge,
  type ChargeRow,
  type DuesPeriod,
  type PeriodRow,
} from '@/types/finance';

function fail(error: unknown): never {
  throw new AppError(toUserMessage(error), error);
}

/** RLS: sakin yalnızca kendi dairelerinin borçlarını, yönetici hepsini görür. */
export async function listCharges(): Promise<Charge[]> {
  const { data, error } = await supabase
    .from('v_dues_charges')
    .select('*')
    .order('due_date', { ascending: false })
    .returns<ChargeRow[]>();
  if (error) fail(error);
  return (data ?? []).map(mapCharge);
}

export async function getCharge(id: string): Promise<Charge> {
  const { data, error } = await supabase
    .from('v_dues_charges')
    .select('*')
    .eq('id', id)
    .maybeSingle<ChargeRow>();
  if (error) fail(error);
  if (!data) throw new AppError('Borç kaydı bulunamadı.');
  return mapCharge(data);
}

export async function listPeriods(): Promise<DuesPeriod[]> {
  const { data, error } = await supabase
    .from('dues_periods')
    .select('*')
    .order('period', { ascending: false })
    .returns<PeriodRow[]>();
  if (error) fail(error);
  return (data ?? []).map(mapPeriod);
}

export async function listChargesByPeriod(periodId: string): Promise<Charge[]> {
  const { data, error } = await supabase
    .from('v_dues_charges')
    .select('*')
    .eq('dues_period_id', periodId)
    .returns<ChargeRow[]>();
  if (error) fail(error);
  return (data ?? []).map(mapCharge);
}

export async function generatePeriod(
  buildingId: string,
  period: string,
  dueDate: string,
): Promise<string> {
  const { data, error } = await supabase.rpc('generate_dues_period', {
    p_building_id: buildingId,
    p_period: period,
    p_due_date: dueDate,
  });
  if (error) fail(error);
  return data as string;
}

export async function addExtraCharge(p: {
  unitId: string;
  amount: number;
  description: string;
  dueDate: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc('add_extra_charge', {
    p_unit_id: p.unitId,
    p_amount: p.amount,
    p_description: p.description,
    p_due_date: p.dueDate,
  });
  if (error) fail(error);
  return data as string;
}
