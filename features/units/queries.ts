import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { UserRole } from '@/constants/roles';
import * as buildingService from '@/services/building.service';
import * as unitsService from '@/services/units.service';
import type { Relationship } from '@/types/units';
import type { UnitPayload } from './schemas';

export const keys = {
  building: ['building'] as const,
  units: ['units'] as const,
  unit: (id: string) => ['units', id] as const,
  profiles: ['profiles'] as const,
};

export const useBuilding = () =>
  useQuery({ queryKey: keys.building, queryFn: buildingService.getBuilding });

export const useUnits = () => useQuery({ queryKey: keys.units, queryFn: unitsService.listUnits });

export const useUnit = (id: string) =>
  useQuery({ queryKey: keys.unit(id), queryFn: () => unitsService.getUnit(id), enabled: !!id });

export const useProfiles = () =>
  useQuery({ queryKey: keys.profiles, queryFn: unitsService.listProfiles });

/** Daire/sakin/kullanıcı değişikliklerinde ilgili önbellekleri yeniler. */
function useInvalidate() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: keys.units }),
      qc.invalidateQueries({ queryKey: keys.profiles }),
      qc.invalidateQueries({ queryKey: keys.building }),
    ]);
}

export function useSaveBuilding() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (v: {
      id: string | null;
      payload: Parameters<typeof buildingService.saveBuilding>[1];
    }) => buildingService.saveBuilding(v.id, v.payload),
    onSuccess: invalidate,
  });
}

export function useCreateUnit() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (v: { buildingId: string; payload: UnitPayload }) =>
      unitsService.createUnit(v.buildingId, v.payload),
    onSuccess: invalidate,
  });
}

export function useUpdateUnit() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (v: { id: string; payload: UnitPayload }) =>
      unitsService.updateUnit(v.id, v.payload),
    onSuccess: invalidate,
  });
}

export function useSetOwner() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (v: { unitId: string; profileId: string | null }) =>
      unitsService.setUnitOwner(v.unitId, v.profileId),
    onSuccess: invalidate,
  });
}

export function useAddResident() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (v: { unitId: string; profileId: string; relationship: Relationship }) =>
      unitsService.addResident(v.unitId, v.profileId, v.relationship),
    onSuccess: invalidate,
  });
}

export function useUpdateResident() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (v: {
      residentId: string;
      patch: { relationship?: Relationship; isActive?: boolean };
    }) => unitsService.updateResident(v.residentId, v.patch),
    onSuccess: invalidate,
  });
}

export function useRemoveResident() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: unitsService.removeResident, onSuccess: invalidate });
}

export function useUpdateProfileAdmin() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (v: { profileId: string; patch: { role?: UserRole; isActive?: boolean } }) =>
      unitsService.updateProfileAdmin(v.profileId, v.patch),
    onSuccess: invalidate,
  });
}
