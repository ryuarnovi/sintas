/**
 * @file Next.js 16 Request Proxy - Entry point for Supabase session refresh and /sintas/* authentication boundary.
 */

import type { NextRequest, NextResponse } from "next/server";
import { updateSupabaseSession } from "@/lib/supabase/session";

export async function proxy(request: NextRequest): Promise<NextResponse> {
  return updateSupabaseSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|mjs|css|js)$).*)",
  ],
};
