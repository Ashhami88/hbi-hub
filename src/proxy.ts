import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import {
  isSupabaseConfigured,
  supabasePublishableKey,
  supabaseUrl,
} from "@/lib/supabase/env";
import { sides } from "@/config/sides";
import { isStagingTest } from "@/lib/staging";

const protectedPrefixes = [...sides.map((s) => s.path), "/set-password"];

function isProtected(pathname: string) {
  return protectedPrefixes.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

/**
 * Runs before every page: keeps the sign-in session fresh and sends signed-out
 * visitors from any side to the sign-in screen. This is the first lock; each
 * screen checks again on the server, and the database checks a third time.
 */
export async function proxy(request: NextRequest) {
  // Staging test copy only: the whole site sits behind a shared passcode so
  // only the founder can open it. (Browser asks once; user name can be anything.)
  if (isStagingTest) {
    const passcode = (process.env.STAGING_PASSCODE ?? "")
      .trim()
      .replace(/^["']|["']$/g, "");
    let given = "";
    try {
      given = atob(
        (request.headers.get("authorization") ?? "").replace(/^Basic /i, ""),
      ).split(":").slice(1).join(":").trim();
    } catch {
      given = "";
    }
    if (!passcode || given !== passcode)
      return new NextResponse("Passcode needed.", {
        status: 401,
        headers: { "WWW-Authenticate": 'Basic realm="HBI Hub test copy"' },
      });
  }
  let response = NextResponse.next({ request });
  if (!isSupabaseConfigured) {
    return isProtected(request.nextUrl.pathname)
      ? NextResponse.redirect(new URL("/sign-in", request.url))
      : response;
  }

  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers).forEach(([key, value]) =>
          response.headers.set(key, value),
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && isProtected(request.nextUrl.pathname)) {
    const url = new URL("/sign-in", request.url);
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|icon.svg|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
