/** Boşlukları atar, büyük harfe çevirir. */
export function normalizeIban(input: string): string {
  return input.replace(/\s+/g, '').toUpperCase();
}

/** `TR33 0006 1005 1978 6457 8413 26` biçimi. */
export function formatIban(input: string): string {
  return normalizeIban(input)
    .replace(/(.{4})/g, '$1 ')
    .trim();
}

/** Türk IBAN'ı: TR + 24 hane ve ISO 13616 mod-97 sağlama toplamı. */
export function isValidTrIban(input: string): boolean {
  const iban = normalizeIban(input);
  if (!/^TR\d{24}$/.test(iban)) return false;
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  const numeric = rearranged.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let remainder = 0;
  for (const ch of numeric) remainder = (remainder * 10 + Number(ch)) % 97;
  return remainder === 1;
}
