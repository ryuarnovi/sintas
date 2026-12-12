/**
 * @file Supabase Session Proxy Helper - Refreshes auth cookies in Next.js 16 proxy.ts and enforces optimistic route guards for /sintas/*.
 */

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  APP_ROUTES,
  AUTH_PROTECTED_PREFIXES,
  GUEST_ONLY_ROUTES,
  PUBLIC_ROUTES,
} from "@/constants/routes";
import type { Database } from "@/types/database";

function isProtectedPath(pathname: string): boolean {
  return AUTH_PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function isGuestOnlyPath(pathname: string): boolean {
  return GUEST_ONLY_ROUTES.some((route) => pathname === route);
}

// Menyegarkan cookie sesi Supabase pada setiap request terfilter dan mengarahkan akses /sintas/* yang belum login ke /login.
export async function updateSupabaseSession(request: NextRequest): Promise<NextResponse> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  // getClaims tetap menyegarkan cookie sesi; verifikasi lokal tanpa round-trip bila JWT asimetris.
  const { data: claimsData } = await supabase.auth.getClaims();
  const user = claimsData?.claims ?? null;

  const { pathname, search } = request.nextUrl;

  if (!user && isProtectedPath(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = PUBLIC_ROUTES.LOGIN;
    loginUrl.search = "";
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (user && isGuestOnlyPath(pathname)) {
    const appUrl = request.nextUrl.clone();
    appUrl.pathname = APP_ROUTES.MAP;
    appUrl.search = "";
    return NextResponse.redirect(appUrl);
  }

  return response;
}
