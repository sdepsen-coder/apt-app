import { AppError, toUserMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import type { UnitPayload } from '@/features/units/schemas';
import {
  compareUnits,
  mapProfileSummary,
  mapUnit,
  type ProfileSummary,
  type ProfileSummaryRow,
  type Relationship,
  type Unit,
  type UnitRow,
} from '@/types/units';
import type { UserRole } from '@/constants/roles';

// `profiles!<kolon>` ipuçları: units ↔ profiles arasında hem owner_profile_id hem unit_residents
// üzerinden iki yol olduğu için PostgREST'e hangi ilişkinin kullanılacağı açıkça söylenir.
const PROFILE_COLUMNS = 'id, full_name, email, phone, role, is_active';
const UNIT_SELECT = `
  *,
  owner:profiles!owner_profile_id (${PROFILE_COLUMNS}),
  unit_residents (
    id, unit_id, profile_id, relationship, is_active,
    profile:profiles!profile_id (${PROFILE_COLUMNS})
  )
`;

function fail(error: unknown): never {
  throw new AppError(toUserMessage(error), error);
}

/** Veritabanı kısıt hatalarını bu ekrana özel anlamlı mesajlara çevirir. */
function unitError(error: { code?: string; message?: string }): never {
  if (error.code === '23505' && /units_building_block_door/.test(error.message ?? '')) {
    throw new AppError('Bu blok ve kapı numarasıyla zaten bir daire var.', error);
  }
  if (error.code === '23505' && /unit_residents/.test(error.message ?? '')) {
    throw new AppError('Bu kullanıcı zaten bu daireye atanmış.', error);
  }
  return fail(error);
}

export async function listUnits(): Promise<Unit[]> {
  const { data, error } = await supabase.from('units').select(UNIT_SELECT).returns<UnitRow[]>();
  if (error) fail(error);
  return (data ?? []).map(mapUnit).sort(compareUnits);
}

export async function getUnit(id: string): Promise<Unit> {
  const { data, error } = await supabase
    .from('units')
    .select(UNIT_SELECT)
    .eq('id', id)
    .maybeSingle<UnitRow>();
  if (error) fail(error);
  if (!data) throw new AppError('Daire bulunamadı.');
  return mapUnit(data);
}

export async function createUnit(buildingId: string, payload: UnitPayload): Promise<string> {
  const { data, error } = await supabase
    .from('units')
    .insert({ ...payload, building_id: buildingId })
    .select('id')
    .single<{ id: string }>();
  if (error) unitError(error);
  return data.id;
}

export async function updateUnit(id: string, payload: UnitPayload): Promise<void> {
  const { error } = await supabase.from('units').update(payload).eq('id', id);
  if (error) unitError(error);
}

export async function setUnitOwner(unitId: string, profileId: string | null): Promise<void> {
  const { error } = await supabase
    .from('units')
    .update({ owner_profile_id: profileId })
    .eq('id', unitId);
  if (error) fail(error);
}

export async function addResident(
  unitId: string,
  profileId: string,
  relationship: Relationship,
): Promise<void> {
  const { error } = await supabase
    .from('unit_residents')
    .insert({ unit_id: unitId, profile_id: profileId, relationship, is_active: true });
  if (error) unitError(error);
}

export async function updateResident(
  residentId: string,
  patch: { relationship?: Relationship; isActive?: boolean },
): Promise<void> {
  const update: Record<string, unknown> = {};
  if (patch.relationship !== undefined) update.relationship = patch.relationship;
  if (patch.isActive !== undefined) update.is_active = patch.isActive;
  const { error } = await supabase.from('unit_residents').update(update).eq('id', residentId);
  if (error) fail(error);
}

export async function removeResident(residentId: string): Promise<void> {
  const { error } = await supabase.from('unit_residents').delete().eq('id', residentId);
  if (error) fail(error);
}

// ---- Kullanıcılar (profiller) --------------------------------------------------------------

export async function listProfiles(): Promise<ProfileSummary[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .order('full_name')
    .returns<ProfileSummaryRow[]>();
  if (error) fail(error);
  return (data ?? []).map(mapProfileSummary);
}

export async function updateProfileAdmin(
  profileId: string,
  patch: { role?: UserRole; isActive?: boolean },
): Promise<void> {
  const update: Record<string, unknown> = {};
  if (patch.role !== undefined) update.role = patch.role;
  if (patch.isActive !== undefined) update.is_active = patch.isActive;
  const { error } = await supabase.from('profiles').update(update).eq('id', profileId);
  if (error) fail(error);
}
