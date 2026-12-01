import type { UserRole } from '@/constants/roles';

export type Relationship = 'owner' | 'tenant' | 'family' | 'other';

export const RELATIONSHIP_LABELS: Record<Relationship, string> = {
  owner: 'Malik (oturan)',
  tenant: 'Kiracı',
  family: 'Aile üyesi',
  other: 'Diğer',
};

export interface ProfileSummary {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  isActive: boolean;
}

export interface Building {
  id: string;
  name: string;
  address: string | null;
  iban: string | null;
  managerProfileId: string | null;
  defaultMonthlyDues: number;
  lateFeeEnabled: boolean;
  lateFeeRate: number;
}

export interface UnitResident {
  id: string;
  unitId: string;
  profileId: string;
  relationship: Relationship;
  isActive: boolean;
  profile: ProfileSummary | null;
}

export interface Unit {
  id: string;
  buildingId: string;
  block: string | null;
  floor: number | null;
  doorNo: string;
  unitType: string | null;
  areaM2: number | null;
  monthlyDuesAmount: number | null;
  isActive: boolean;
  ownerProfileId: string | null;
  owner: ProfileSummary | null;
  residents: UnitResident[];
}

/** "A Blok Daire 1" / "Daire 7" */
export function unitLabel(u: Pick<Unit, 'block' | 'doorNo'>): string {
  return `${u.block ? `${u.block} Blok ` : ''}Daire ${u.doorNo}`;
}

// ---- PostgREST satırları (snake_case) ----------------------------------------------------

export interface ProfileSummaryRow {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  is_active: boolean;
}

export interface BuildingRow {
  id: string;
  name: string;
  address: string | null;
  iban: string | null;
  manager_user_id: string | null;
  default_monthly_dues: number | string;
  late_fee_enabled: boolean;
  late_fee_rate: number | string;
}

export interface UnitResidentRow {
  id: string;
  unit_id: string;
  profile_id: string;
  relationship: Relationship;
  is_active: boolean;
  profile: ProfileSummaryRow | null;
}

export interface UnitRow {
  id: string;
  building_id: string;
  block: string | null;
  floor: number | null;
  door_no: string;
  unit_type: string | null;
  area_m2: number | string | null;
  monthly_dues_amount: number | string | null;
  is_active: boolean;
  owner_profile_id: string | null;
  owner: ProfileSummaryRow | null;
  unit_residents: UnitResidentRow[] | null;
}

const num = (v: number | string | null): number | null =>
  v === null || v === undefined ? null : Number(v);

export function mapProfileSummary(r: ProfileSummaryRow): ProfileSummary {
  return {
    id: r.id,
    fullName: r.full_name,
    email: r.email,
    phone: r.phone,
    role: r.role,
    isActive: r.is_active,
  };
}

export function mapBuilding(r: BuildingRow): Building {
  return {
    id: r.id,
    name: r.name,
    address: r.address,
    iban: r.iban,
    managerProfileId: r.manager_user_id,
    defaultMonthlyDues: Number(r.default_monthly_dues),
    lateFeeEnabled: r.late_fee_enabled,
    lateFeeRate: Number(r.late_fee_rate),
  };
}

export function mapUnitResident(r: UnitResidentRow): UnitResident {
  return {
    id: r.id,
    unitId: r.unit_id,
    profileId: r.profile_id,
    relationship: r.relationship,
    isActive: r.is_active,
    profile: r.profile ? mapProfileSummary(r.profile) : null,
  };
}

export function mapUnit(r: UnitRow): Unit {
  return {
    id: r.id,
    buildingId: r.building_id,
    block: r.block,
    floor: r.floor,
    doorNo: r.door_no,
    unitType: r.unit_type,
    areaM2: num(r.area_m2),
    monthlyDuesAmount: num(r.monthly_dues_amount),
    isActive: r.is_active,
    ownerProfileId: r.owner_profile_id,
    owner: r.owner ? mapProfileSummary(r.owner) : null,
    residents: (r.unit_residents ?? []).map(mapUnitResident),
  };
}

/** Doğal sıralama: blok, sonra kapı numarası (sayısal). */
export function compareUnits(a: Unit, b: Unit): number {
  return (
    (a.block ?? '').localeCompare(b.block ?? '', 'tr') ||
    a.doorNo.localeCompare(b.doorNo, 'tr', { numeric: true })
  );
}
