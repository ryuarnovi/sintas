/**
 * @file Auth Callback Route Handler - Exchanges Supabase auth code for a session cookie and redirects safely to internal routes.
 */

import { NextResponse, type NextRequest } from "next/server";
import { APP_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function getSafeRedirectPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return APP_ROUTES.MAP;
  }
  return rawNext;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const nextPath = getSafeRedirectPath(searchParams.get("next"));

  if (code) {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${nextPath}`);
    }
  }

  return NextResponse.redirect(`${origin}${PUBLIC_ROUTES.LOGIN}?error=auth_callback_failed`);
}
