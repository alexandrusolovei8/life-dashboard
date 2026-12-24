import "server-only";
import { cacheLife } from "next/cache";
import { CURRENCIES, FALLBACK_EUR_RATES, rebase, type Rates } from "./currency";

/**
 * Live EUR-based exchange rates from open.er-api.com (free, no API key,
 * covers VND and THB, which the ECB feed doesn't). Cached on the server
 * for a few hours.
 *
 * It throws when the service fails: errors are never cached, so approximate
 * rates are not kept around as if they were live ones.
 */
async function getLiveEurRates(): Promise<Rates> {
  "use cache";
  cacheLife("hours");

  const res = await fetch("https://open.er-api.com/v6/latest/EUR", { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`Rate service responded ${res.status}`);
  const data = (await res.json()) as { result?: string; rates?: Rates };
  if (data.result !== "success" || !data.rates) throw new Error("Unexpected rate payload");

  const rates: Rates = {};
  for (const code of CURRENCIES) {
    rates[code] = data.rates[code] ?? FALLBACK_EUR_RATES[code];
  }
  return rates;
}

/**
 * Rates against the person's base currency. `live` is false when the service
 * couldn't be reached and the built-in approximate rates are being used.
 */
export async function getRates(base: string): Promise<{ rates: Rates; live: boolean }> {
  try {
    return { rates: rebase(await getLiveEurRates(), base), live: true };
  } catch (error) {
    console.warn("Using approximate exchange rates:", error instanceof Error ? error.message : error);
    return { rates: rebase(FALLBACK_EUR_RATES, base), live: false };
  }
}
