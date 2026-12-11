/** DDDs válidos no Brasil (Anatel). */
const VALID_DDDS = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19,
  21, 22, 24, 27, 28,
  31, 32, 33, 34, 35, 37, 38,
  41, 42, 43, 44, 45, 46, 47, 48, 49,
  51, 53, 54, 55,
  61, 62, 63, 64, 65, 66, 67, 68, 69,
  71, 73, 74, 75, 77, 79,
  81, 82, 83, 84, 85, 86, 87, 88, 89,
  91, 92, 93, 94, 95, 96, 97, 98, 99,
]);

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

/** Remove o +55 / 0 inicial que algumas pessoas digitam antes do DDD. */
export function normalizePhone(value: string): string {
  let digits = onlyDigits(value);
  if (digits.length > 11 && digits.startsWith('55')) digits = digits.slice(2);
  if (digits.length > 10 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

/**
 * Telefone brasileiro com DDD:
 * - celular: DDD + 9 + 8 dígitos (11 dígitos)
 * - fixo:    DDD + [2-5] + 7 dígitos (10 dígitos)
 */
export function isValidBrazilianPhone(value: string): boolean {
  const digits = normalizePhone(value);
  if (digits.length !== 10 && digits.length !== 11) return false;

  const ddd = Number(digits.slice(0, 2));
  if (!VALID_DDDS.has(ddd)) return false;

  const firstDigit = digits[2];
  if (digits.length === 11) return firstDigit === '9';
  return firstDigit !== undefined && '2345'.includes(firstDigit);
}

/** Máscara para exibição: (11) 98765-4321 ou (11) 3456-7890. */
export function formatPhone(value: string): string {
  const d = normalizePhone(value).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}
