import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, hasLocale } from "@/i18n/dictionaries";
import { DEMO_COOKIE, DEMO_OPS_COOKIES } from "@/lib/demo/constants";

/**
 * GET /demo (optionally ?lang=en): starts a fresh demo with sample data, no
 * account needed, and opens Today.
 */
export function GET(request: NextRequest) {
  const wanted =
    request.nextUrl.searchParams.get("lang") ??
    request.cookies.get("NEXT_LOCALE")?.value ??
    request.headers.get("accept-language")?.slice(0, 2).toLowerCase() ??
    "";
  const locale = hasLocale(wanted) ? wanted : defaultLocale;

  // A relative address stays correct behind a hosting provider's proxy
  const response = new NextResponse(null, { status: 307, headers: { location: `/${locale}` } });
  response.cookies.set(DEMO_COOKIE, "1", { path: "/", sameSite: "lax", httpOnly: true, maxAge: 60 * 60 * 24 * 7 });
  for (const name of DEMO_OPS_COOKIES) response.cookies.delete(name);
  return response;
}
