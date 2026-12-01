/**
 * Duyuru tarihinden yayın zamanını üretir.
 * Bugün veya geçmiş: hemen yayınlanır (şimdi). İleri tarih: o gün 09:00 (yerel) yayınlanır.
 */
export function publishedAtFrom(dateIso: string, now: Date = new Date()): string {
  const [y, m, d] = dateIso.split('-').map(Number) as [number, number, number];
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(y, m - 1, d, 9, 0, 0);
  return (
    target.getTime() <= todayStart.getTime() + 24 * 3600 * 1000 - 1 ? now : target
  ).toISOString();
}

/** Yayın zamanı henüz gelmediyse (planlanmış duyuru) true. */
export function isScheduled(publishedAtIso: string, now: number = Date.now()): boolean {
  return new Date(publishedAtIso).getTime() > now;
}
