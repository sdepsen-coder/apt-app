/** Türk Lirası: `1.250,00 ₺` (Hermes'te Intl'e bağımlı olmadan, kuruş hassasiyetiyle). */
export function formatTRY(value: number | string | null | undefined): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return '0,00 ₺';
  const cents = Math.round(Math.abs(n) * 100);
  const lira = Math.floor(cents / 100);
  const kurus = String(cents % 100).padStart(2, '0');
  const grouped = String(lira).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const sign = n < 0 && cents > 0 ? '-' : '';
  return `${sign}${grouped},${kurus} ₺`;
}

/** Kullanıcının yazdığı tutarı sayıya çevirir: "1.250,50" → 1250.5. Geçersizse null. */
export function parseMoneyInput(input: string): number | null {
  const cleaned = input.replace(/[₺\s]/g, '');
  if (cleaned === '') return null;
  // Hem "1.250,50" (TR) hem "1250.50" / "1250,5" biçimlerini kabul et
  let normalized: string;
  if (cleaned.includes(',')) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    normalized = cleaned.replace(/\./g, ''); // "1.250" → binlik ayracı
  } else {
    normalized = cleaned;
  }
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return Number(normalized);
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** `GG.AA.YYYY`. "YYYY-MM-DD" metinleri saat dilimi kaymasına uğramadan işlenir. */
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '';
  if (typeof value === 'string') {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (m && value.length === 10) return `${m[3]}.${m[2]}.${m[1]}`;
  }
  const d = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return '';
  return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()}`;
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return '';
  const d = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return '';
  return `${formatDate(d)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

const MONTHS_TR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

/** "2026-12-01" → "Aralık 2026" */
export function formatPeriod(value: string): string {
  const m = /^(\d{4})-(\d{2})/.exec(value);
  if (!m) return value;
  return `${MONTHS_TR[Number(m[2]) - 1] ?? m[2]} ${m[1]}`;
}

/** Yerel saat dilimine göre bugünün "YYYY-MM-DD" karşılığı (DB `date` kolonları için). */
export function toDateOnly(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
