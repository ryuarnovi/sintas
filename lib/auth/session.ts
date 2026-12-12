/**
 * @file Auth Context (read path) - Per-request memoized session + profile for Server Components.
 */

import "server-only";

import { cache } from "react";
import { createServerSupabaseClient } from "@/lib/supabase/server";

// Verifikasi JWT lewat getClaims (lokal bila project memakai signing key asimetris) + satu query profil,
// dibagi layout dan page dalam satu request. Server Action yang menulis data tetap memakai getUser().
export const getAuthContext = cache(async () => {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (!claims) {
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, role, verification_status, buyer_segment")
    .eq("id", claims.sub)
    .maybeSingle();

  return {
    supabase,
    userId: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    profile,
  };
});
