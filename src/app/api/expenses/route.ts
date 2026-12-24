import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { formatMoney, isCurrency, rateToBase, roundMoney } from "@/lib/currency";
import { todayIn } from "@/lib/dates";
import { dictionaries } from "@/i18n/dictionaries";
import { isCategory } from "@/lib/expenses";
import { categorize } from "@/lib/import/categorize";
import { parseWalletAmount } from "@/lib/payments";
import { getRates } from "@/lib/rates";
import type { Database } from "@/lib/supabase/database.types";
import { supabaseEnv } from "@/lib/supabase/env";

/**
 * POST /api/expenses
 * Logs one expense for the owner of a personal API key. Built for an
 * iPhone Shortcuts automation that runs after every Apple Pay payment.
 *
 * Headers: Authorization: Bearer <key from Settings>
 * Body (JSON): { amount: "3,50 €" | 3.5, merchant: "Starbucks",
 *                currency?: "EUR", category?: "food" | "Comida", lang?: "es" | "en" }
 * Also used by a manual "Add expense" shortcut that asks for the amount,
 * description, currency and category.
 */

const messages = {
  es: {
    saved: (what: string) => `Guardado en tu panel: ${what}`,
    repeated: (what: string) => `Ya estaba guardado: ${what}`,
    unauthorized: "La clave no es válida. Genera una nueva en Ajustes del panel.",
    badAmount: "No se ha podido leer el importe del pago.",
    badCurrency: (c: string) => `La moneda ${c} no está disponible en el panel.`,
    approximate: "(cambio aproximado)",
    failed: "No se pudo guardar el gasto. Inténtalo de nuevo.",
  },
  en: {
    saved: (what: string) => `Saved to your dashboard: ${what}`,
    repeated: (what: string) => `Already saved: ${what}`,
    unauthorized: "That key isn't valid. Create a new one in the dashboard's Settings.",
    badAmount: "The payment amount couldn't be read.",
    badCurrency: (c: string) => `${c} isn't available in the dashboard.`,
    approximate: "(approximate exchange rate)",
    failed: "The expense couldn't be saved. Try again.",
  },
};

/** Accepts a category key ("food") or its name in either language ("Comida", "Food"). */
function resolveCategory(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const wanted = value.trim().toLowerCase();
  if (isCategory(wanted)) return wanted;
  for (const dict of Object.values(dictionaries)) {
    for (const [key, label] of Object.entries(dict.expenses.categories)) {
      if (label.toLowerCase() === wanted) return key;
    }
  }
  return null;
}

function reply(status: number, ok: boolean, message: string) {
  // `message` is plain text so the shortcut can show it in a notification as is
  return NextResponse.json({ ok, message }, { status });
}

export async function POST(request: NextRequest) {
  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    // Treated as an empty body: the amount check below explains what's missing
  }

  const t = messages[body.lang === "en" ? "en" : "es"];
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() ?? "";
  if (!token || token.length > 200) return reply(401, false, t.unauthorized);

  const { url, key } = supabaseEnv();
  const supabase = createClient<Database>(url, key, { auth: { persistSession: false } });

  const { data: profiles } = await supabase.rpc("api_token_profile", { p_token: token });
  const profile = profiles?.[0];
  if (!profile) return reply(401, false, t.unauthorized);

  const requestedCurrency = typeof body.currency === "string" ? body.currency.toUpperCase() : "";
  const parsed = parseWalletAmount(body.amount, isCurrency(requestedCurrency) ? requestedCurrency : profile.base_currency);
  if (!parsed) return reply(422, false, t.badAmount);
  if (!isCurrency(parsed.currency)) return reply(422, false, t.badCurrency(parsed.currency));

  const merchant = typeof body.merchant === "string" && body.merchant.trim() ? body.merchant.trim().slice(0, 160) : "Apple Pay";
  const category = resolveCategory(body.category) ?? categorize({ counterparty: merchant });

  const { rates, live } = await getRates(profile.base_currency);
  const rate = rateToBase(rates, parsed.currency);
  const amount = roundMoney(parsed.amount);
  const now = new Date();
  const spentOn = todayIn(profile.timezone, now);
  const minute = new Intl.DateTimeFormat("en-GB", { timeZone: profile.timezone, hour: "2-digit", minute: "2-digit" }).format(now);

  const { data, error } = await supabase.rpc("api_log_expense", {
    p_token: token,
    p_description: merchant,
    p_category: category,
    p_amount: amount,
    p_currency: parsed.currency,
    p_rate_to_base: rate,
    p_spent_on: spentOn,
    p_source: body.source === "manual" ? "shortcut" : "applepay",
    // The same payment sent twice within a minute (automation retries) is stored once
    p_external_id: `${spentOn} ${minute}|${merchant}|${amount}|${parsed.currency}`,
  });
  if (error || !data) return reply(500, false, t.failed);

  const locale = body.lang === "en" ? "en-GB" : "es-ES";
  const approximate = live || parsed.currency === profile.base_currency ? "" : ` ${t.approximate}`;
  const what = `${merchant} · ${formatMoney(amount, parsed.currency, locale)}${approximate}`;
  return reply(data.inserted ? 201 : 200, true, data.inserted ? t.saved(what) : t.repeated(what));
}

/** GET /api/expenses — checks a key without saving anything. */
export async function GET(request: NextRequest) {
  const t = messages[request.nextUrl.searchParams.get("lang") === "en" ? "en" : "es"];
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() ?? "";
  if (!token || token.length > 200) return reply(401, false, t.unauthorized);

  const { url, key } = supabaseEnv();
  const supabase = createClient<Database>(url, key, { auth: { persistSession: false } });
  const { data } = await supabase.rpc("api_token_profile", { p_token: token });
  if (!data?.[0]) return reply(401, false, t.unauthorized);

  return reply(200, true, request.nextUrl.searchParams.get("lang") === "en" ? "Your key works." : "Tu clave funciona.");
}
