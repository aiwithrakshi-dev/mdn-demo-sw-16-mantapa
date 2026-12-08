/*!
 * Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

/** Money is always represented as integer paise. */
export type Paise = number & { readonly __paise: unique symbol };

export const paise = (value: number): Paise => {
  if (!Number.isSafeInteger(value)) throw new Error("Money must be an integer number of paise");
  return value as Paise;
};

export const rupeesToPaise = (rupees: number): Paise => {
  if (!Number.isFinite(rupees)) throw new Error("Rupees must be finite");
  return paise(Math.round(rupees * 100));
};

export const paiseToRupees = (value: Paise | number): number => value / 100;

export const addPaise = (...values: Array<Paise | number>): Paise => paise(values.reduce((sum, value) => sum + value, 0));
export const subtractPaise = (left: Paise | number, right: Paise | number): Paise => paise(left - right);

/** Banker's rounding is deliberately not used: GST and quote arithmetic rounds halves away from zero. */
export const multiplyPaise = (value: Paise | number, factor: number): Paise => {
  if (!Number.isFinite(factor)) throw new Error("Money multiplier must be finite");
  return paise(Math.round(value * factor));
};

export const percentageOfPaise = (value: Paise | number, percentage: number): Paise => {
  if (!Number.isFinite(percentage) || percentage < 0) throw new Error("Percentage must be non-negative");
  return paise(Math.round((value * percentage) / 100));
};

export const splitTax = (taxable: Paise | number, rate: number, interstate = false) => {
  const totalTax = percentageOfPaise(taxable, rate);
  return interstate
    ? { taxable: paise(taxable), totalTax, cgst: paise(0), sgst: paise(0), igst: totalTax }
    : { taxable: paise(taxable), totalTax, cgst: paise(Math.floor(totalTax / 2)), sgst: paise(totalTax - Math.floor(totalTax / 2)), igst: paise(0) };
};

export const formatPaise = (value: Paise | number, locale = "en-IN"): string =>
  new Intl.NumberFormat(locale, { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(paiseToRupees(value));

export const assertNonNegativePaise = (value: Paise | number, field = "amount"): Paise => {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error(`${field} must be a non-negative integer number of paise`);
  return value as Paise;
};
