import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, hasLocale, type Locale } from "@/i18n/dictionaries";
import { DEMO_COOKIE } from "@/lib/demo/constants";
import { supabaseEnv } from "@/lib/supabase/env";

const LOCALE_COOKIE = "NEXT_LOCALE";

function preferredLocale(request: NextRequest): Locale {
  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  if (saved && hasLocale(saved)) return saved;

  const accepted = request.headers.get("accept-language") ?? "";
  for (const part of accepted.split(",")) {
    const code = part.split(";")[0].trim().slice(0, 2).toLowerCase();
    if (hasLocale(code)) return code;
  }
  return defaultLocale;
}

/**
 * Runs before every page:
 * 1. Adds the language prefix (/es, /en) when it's missing.
 * 2. Refreshes the Supabase session cookie.
 * 3. Sends signed-out visitors to the login page, and signed-in ones away from it.
 *
 * Demo visitors have no Supabase session and never contact Supabase, so the
 * demo keeps working even when the project is paused or not configured.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const segment = pathname.split("/")[1] ?? "";

  // The API authenticates with personal keys, not with the session cookie
  if (pathname.startsWith("/api/") || pathname === "/manifest.webmanifest") return NextResponse.next();

  // The demo's entry point picks the language itself
  if (pathname === "/demo") return NextResponse.next();

  // Email confirmation links land on /auth/confirm, outside the language prefix
  const isAuthRoute = pathname.startsWith("/auth/");

  if (!isAuthRoute && !hasLocale(segment)) {
    const url = request.nextUrl.clone();
    url.pathname = `/${preferredLocale(request)}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(url);
  }

  const rememberLocale = (response: NextResponse) => {
    if (!isAuthRoute && request.cookies.get(LOCALE_COOKIE)?.value !== segment) {
      response.cookies.set(LOCALE_COOKIE, segment, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
    }
    return response;
  };

  // Demo pages only show sample data, so there's no session to check
  if (request.cookies.get(DEMO_COOKIE)?.value === "1") return rememberLocale(NextResponse.next({ request }));

  let response = NextResponse.next({ request });
  const { url: supabaseUrl, key } = supabaseEnv();

  const supabase = createServerClient(supabaseUrl, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
      },
    },
  });

  // Validates the JWT and refreshes the session if it's about to expire
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  if (isAuthRoute) return response;

  const locale = segment as Locale;
  const isLoginPage = pathname === `/${locale}/login`;

  const redirectTo = (path: string) => {
    const url = request.nextUrl.clone();
    url.pathname = path;
    url.search = "";
    const redirect = NextResponse.redirect(url);
    // Keep any refreshed session cookies on the redirect
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  };

  if (!signedIn && !isLoginPage) return redirectTo(`/${locale}/login`);
  if (signedIn && isLoginPage) return redirectTo(`/${locale}`);

  return rememberLocale(response);
}

export const config = {
  // Everything except Next.js internals and static files
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};

