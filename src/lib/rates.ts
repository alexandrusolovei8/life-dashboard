import "server-only";
import { cacheLife } from "next/cache";
import { CURRENCIES, FALLBACK_EUR_RATES, rebase, type Rates } from "./currency";

/**
 * Live EUR-based exchange rates from open.er-api.com (free, no API key,
 * covers VND and THB, which the ECB feed doesn't). Cached on the server
 * for a few hours, with a built-in fallback if the service is down.
 */
async function getEurRates(): Promise<{ rates: Rates; live: boolean }> {
  "use cache";
  cacheLife("hours");

  try {
    const res = await fetch("https://open.er-api.com/v6/latest/EUR");
    if (!res.ok) throw new Error(`Rate service responded ${res.status}`);
    const data = (await res.json()) as { result?: string; rates?: Rates };
    if (data.result !== "success" || !data.rates) throw new Error("Unexpected rate payload");

    const rates: Rates = {};
    for (const code of CURRENCIES) {
      rates[code] = data.rates[code] ?? FALLBACK_EUR_RATES[code];
    }
    return { rates, live: true };
  } catch {
    return { rates: FALLBACK_EUR_RATES, live: false };
  }
}

/** Rates against the person's base currency. */
export async function getRates(base: string): Promise<{ rates: Rates; live: boolean }> {
  const { rates, live } = await getEurRates();
  return { rates: rebase(rates, base), live };
}
