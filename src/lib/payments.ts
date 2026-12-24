import { isCurrency } from "./currency";

/**
 * Reads the amount an iPhone Shortcut sends for an Apple Pay payment.
 * Depending on the phone's language it can arrive as "3,50 €", "€3.50",
 * "CN¥25.00", "¥1,234", "25" or a plain number, so we pull out the
 * currency and normalise the number ourselves.
 */

// Prefixed dollar signs come first: every one of them also contains a plain "$"
const SYMBOLS: [RegExp, string][] = [
  [/US\$/i, "USD"],
  [/HK\$/i, "HKD"],
  [/MX\$/i, "MXN"],
  [/NT\$/i, "TWD"],
  [/(?<![A-Z])(A|AU)\$/i, "AUD"],
  [/(?<![A-Z])(C|CA)\$/i, "CAD"],
  [/(?<![A-Z])(R|BR)\$/i, "BRL"],
  [/(?<![A-Z])(S|SG)\$/i, "SGD"],
  [/CN¥|CN￥|RMB|元/i, "CNY"],
  [/JP¥/i, "JPY"],
  [/€/, "EUR"],
  [/£/, "GBP"],
  [/₫/, "VND"],
  [/฿/, "THB"],
  [/₩/, "KRW"],
  [/\bRM\b/, "MYR"],
  [/\blei\b/i, "RON"],
  [/\$/, "USD"],
  // A bare yen/yuan sign: in this app it's almost always Chinese yuan
  [/[¥￥]/, "CNY"],
];

export function detectCurrency(input: string): string | null {
  const code = input.toUpperCase().match(/\b[A-Z]{3}\b/g)?.find((c) => isCurrency(c));
  if (code) return code;
  for (const [pattern, currency] of SYMBOLS) {
    if (pattern.test(input)) return currency;
  }
  return null;
}

/**
 * "1.234,56" → 1234.56, "1,234.56" → 1234.56, "3,50" → 3.5, "1,234" → 1234.
 * A lone separator followed by exactly three digits is read as thousands.
 */
export function parseLocalizedNumber(input: string): number {
  const match = input.match(/-?\d[\d.,\s  ']*/);
  if (!match) return NaN;
  let raw = match[0].replace(/[\s  ']/g, "").replace(/[.,]$/, "");

  const lastDot = raw.lastIndexOf(".");
  const lastComma = raw.lastIndexOf(",");

  if (lastDot !== -1 && lastComma !== -1) {
    const decimal = lastDot > lastComma ? "." : ",";
    const thousands = decimal === "." ? "," : ".";
    raw = raw.split(thousands).join("").replace(decimal, ".");
  } else if (lastDot !== -1 || lastComma !== -1) {
    const sep = lastDot !== -1 ? "." : ",";
    const parts = raw.split(sep);
    const tail = parts[parts.length - 1];
    raw = parts.length > 2 || tail.length === 3 ? parts.join("") : parts.join(".");
  }
  return Number(raw);
}

export function parseWalletAmount(
  input: unknown,
  fallbackCurrency: string,
): { amount: number; currency: string } | null {
  if (typeof input === "number") {
    return Number.isFinite(input) && input > 0 ? { amount: Math.abs(input), currency: fallbackCurrency } : null;
  }
  if (typeof input !== "string" || !input.trim()) return null;

  const amount = Math.abs(parseLocalizedNumber(input));
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return { amount, currency: detectCurrency(input) ?? fallbackCurrency };
}
