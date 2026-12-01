import type { Unit } from '@/types/units';

/** Bir daireye malik veya aktif sakin olarak bağlı profil id'leri. */
export function assignedProfileIds(units: Unit[]): Set<string> {
  const ids = new Set<string>();
  for (const u of units) {
    if (u.ownerProfileId) ids.add(u.ownerProfileId);
    for (const r of u.residents) if (r.isActive) ids.add(r.profileId);
  }
  return ids;
}

/** Bir profilin bağlı olduğu daireler (malik veya sakin; sakin kaydı pasif olabilir). */
export function unitsOfProfile(units: Unit[], profileId: string) {
  return units
    .map((u) => ({
      unit: u,
      isOwner: u.ownerProfileId === profileId,
      resident: u.residents.find((r) => r.profileId === profileId) ?? null,
    }))
    .filter((x) => x.isOwner || x.resident);
}

/** Ad, e-posta veya telefona göre (Türkçe büyük/küçük harf duyarlı) arama. */
export function matchesProfile(
  p: { fullName: string; email: string | null; phone: string | null },
  query: string,
): boolean {
  const q = query.trim().toLocaleLowerCase('tr');
  if (!q) return true;
  const digits = q.replace(/\D/g, '');
  const haystack = `${p.fullName} ${p.email ?? ''}`.toLocaleLowerCase('tr');
  return (
    haystack.includes(q) ||
    (digits.length >= 3 && (p.phone ?? '').replace(/\D/g, '').includes(digits))
  );
}
