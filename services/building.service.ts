import { AppError, toUserMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { mapBuilding, type Building, type BuildingRow } from '@/types/units';

type BuildingPayload = {
  name: string;
  address: string | null;
  iban: string | null;
  default_monthly_dues: number;
  late_fee_enabled: boolean;
  late_fee_rate: number;
  manager_user_id: string | null;
};

/** MVP'de tek apartman vardır; yoksa null döner. */
export async function getBuilding(): Promise<Building | null> {
  const { data, error } = await supabase
    .from('buildings')
    .select('*')
    .limit(1)
    .maybeSingle<BuildingRow>();
  if (error) throw new AppError(toUserMessage(error), error);
  return data ? mapBuilding(data) : null;
}

export async function saveBuilding(id: string | null, payload: BuildingPayload): Promise<Building> {
  const query = id
    ? supabase.from('buildings').update(payload).eq('id', id)
    : supabase.from('buildings').insert(payload);
  const { data, error } = await query.select('*').single<BuildingRow>();
  if (error) throw new AppError(toUserMessage(error), error);
  return mapBuilding(data);
}
