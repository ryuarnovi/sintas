/**
 * @file Supabase Browser Client - Typed client-side Supabase instance for lightweight browser interactions and Realtime subscriptions.
 */

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

let cachedBrowserClient: SupabaseClient<Database> | null = null;

function getPublicSupabaseConfig(): { readonly url: string; readonly key: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      "Konfigurasi Supabase publik belum lengkap (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY).",
    );
  }

  return { url, key };
}

export function createBrowserSupabaseClient(): SupabaseClient<Database> {
  if (cachedBrowserClient !== null) {
    return cachedBrowserClient;
  }

  const { url, key } = getPublicSupabaseConfig();
  cachedBrowserClient = createBrowserClient<Database>(url, key);
  return cachedBrowserClient;
}
