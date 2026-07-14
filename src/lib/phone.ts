/**
 * Normalize phone numbers so formats like these all match:
 * +12345678910, +1(234)567-8910, (234) 567-8910, 234-567-8910, 1.234.567.8910
 */
export function normalizePhone(raw: string): string {
  if (!raw) return "";

  let digits = raw.replace(/\D/g, "");

  // International dial prefix 00…
  if (digits.startsWith("00") && digits.length > 2) {
    digits = digits.slice(2);
  }

  // US/Canada: strip leading country code so 10-digit forms match +1 forms
  if (digits.length === 11 && digits.startsWith("1")) {
    return digits.slice(1);
  }

  return digits;
}

export function phonesMatch(a: string, b: string): boolean {
  const na = normalizePhone(a);
  const nb = normalizePhone(b);
  return na.length > 0 && na === nb;
}
