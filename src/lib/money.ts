/** All money is integer paise (₹1 = 100). Never floats. */

/** 10000000 → "₹1,00,000", 23933 → "₹239.33", -10000 → "-₹100". */
export function formatINR(paise: number): string {
  if (!Number.isSafeInteger(paise)) throw new RangeError(`paise must be an integer, got ${paise}`);
  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / 100).toString();
  const fraction = abs % 100;
  const lastThree = rupees.slice(-3);
  const lakhs = rupees.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ',');
  const whole = lakhs ? `${lakhs},${lastThree}` : lastThree;
  const decimals = fraction ? `.${String(fraction).padStart(2, '0')}` : '';
  return `${paise < 0 ? '-' : ''}₹${whole}${decimals}`;
}

/** "1,00,000" → 10000000, "239.33" → 23933. Returns null unless it is a positive amount with ≤ 2 decimals. */
export function parseRupees(input: string): number | null {
  // Commas only group digits. "12,50" is a mistake, not ₹1,250.
  const match = /^(\d+|\d{1,3}(?:,\d{2,3})*,\d{3})(?:\.(\d{1,2}))?$/.exec(input.trim());
  if (!match) return null;
  const paise = Number(match[1].replaceAll(',', '')) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return paise > 0 && Number.isSafeInteger(paise) ? paise : null;
}

/** A balance or budget: like parseRupees, but ₹0 is fine. Unreadable text becomes NaN, which the engine refuses. */
export const parseBalance = (input: string): number =>
  /^0+(\.0{1,2})?$/.test(input.trim()) ? 0 : (parseRupees(input) ?? Number.NaN);
