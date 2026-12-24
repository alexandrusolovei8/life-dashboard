export const CURRENCIES = [
  "EUR",
  "USD",
  "GBP",
  "CNY",
  "HKD",
  "VND",
  "THB",
  "JPY",
  "KRW",
  "SGD",
  "MYR",
  "RON",
  "CHF",
  "MXN",
  "AUD",
  "CAD",
  "TWD",
  "BRL",
] as const;

export type Currency = (typeof CURRENCIES)[number];

export function isCurrency(value: string): value is Currency {
  return (CURRENCIES as readonly string[]).includes(value);
}

/** Rates expressed as "1 unit of base = rates[X] units of X". */
export type Rates = Record<string, number>;

/**
 * Approximate EUR-based rates used only when the live rate service
 * can't be reached, so saving an expense never fails because of it.
 */
export const FALLBACK_EUR_RATES: Rates = {
  EUR: 1,
  USD: 1.08,
  GBP: 0.85,
  CNY: 7.8,
  HKD: 8.4,
  VND: 27500,
  THB: 38,
  JPY: 165,
  KRW: 1480,
  SGD: 1.45,
  MYR: 5.0,
  RON: 4.97,
  CHF: 0.95,
  MXN: 19.5,
  AUD: 1.65,
  CAD: 1.5,
  TWD: 35,
  BRL: 6.0,
};

/** Re-express EUR-based rates against another base currency. */
export function rebase(eurRates: Rates, base: string): Rates {
  const baseRate = eurRates[base];
  if (!baseRate) throw new Error(`Unknown currency: ${base}`);
  return Object.fromEntries(Object.entries(eurRates).map(([code, rate]) => [code, rate / baseRate]));
}

/**
 * How many units of the base currency one unit of `from` is worth.
 * With rates where 1 base = rates[from] units of `from`, that is 1 / rates[from].
 */
export function rateToBase(rates: Rates, from: string): number {
  const rate = rates[from];
  if (!rate) throw new Error(`Unknown currency: ${from}`);
  return 1 / rate;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatMoney(amount: number, currency: string, locale: string): string {
  const zeroDecimals = ["VND", "JPY", "KRW"].includes(currency);
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: zeroDecimals ? 0 : 2,
    minimumFractionDigits: zeroDecimals ? 0 : 2,
  }).format(amount);
}
