const pad2 = (n: number) => String(n).padStart(2, '0');

export function toIso(y: number, m: number, d: number): string {
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

/** Yerel saate göre bugün: "YYYY-MM-DD". */
export function todayIso(now: Date = new Date()): string {
  return toIso(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/** "GG.AA.YYYY" (veya / ve - ayraçlı) → "YYYY-MM-DD"; gerçek bir tarih değilse null. */
export function parseDateInput(input: string): string | null {
  const m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(input.trim());
  if (!m) return null;
  const d = Number(m[1]);
  const mo = Number(m[2]);
  const y = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d)
    return null;
  return toIso(y, mo, d);
}

/** Ayın ilk günü: "2026-12-17" → "2026-12-01". */
export function monthStart(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

/** Ay kaydır: ("2026-12-01", 1) → "2027-01-01". */
export function shiftMonth(iso: string, delta: number): string {
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7)) - 1 + delta;
  return toIso(y + Math.floor(m / 12), (((m % 12) + 12) % 12) + 1, 1);
}

/** Ayın son günü: "2026-02-10" → "2026-02-28". */
export function monthEnd(iso: string): string {
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7));
  return toIso(y, m, new Date(Date.UTC(y, m, 0)).getUTCDate());
}

export const monthKey = (iso: string): string => iso.slice(0, 7);
