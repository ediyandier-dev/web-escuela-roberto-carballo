/**
 * IVA incluido en el precio.
 *
 * El precio que cobras (el de la clase / mensualidad) es el PRECIO FINAL con el 21 % ya dentro:
 *   total = base + IVA   →   base = total / 1,21   →   IVA = total − base
 *
 * Todo se calcula en céntimos enteros y el IVA se obtiene por diferencia, así que
 * base + IVA == total siempre, al céntimo, sin descuadres por redondeo.
 * Ejemplos: 50,00 € → base 41,32 + IVA 8,68 · 35,00 € → base 28,93 + IVA 6,07.
 */
export const VAT_RATE = 21;

export type VatSplit = { base: number; vat: number; total: number; rate: number };

export function splitGross(gross: number, rate: number = VAT_RATE): VatSplit {
  const totalCents = Math.round(gross * 100);
  const baseCents = Math.round((totalCents * 100) / (100 + rate));
  const vatCents = totalCents - baseCents;
  return { base: baseCents / 100, vat: vatCents / 100, total: totalCents / 100, rate };
}

