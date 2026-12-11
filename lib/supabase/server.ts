/**
 * @file Supabase Server Client - Cookie-aware typed server client for React Server Components, Server Actions, and Route Handlers.
 */

import "server-only";

import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { io } from "next/cache";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";

function getServerSupabaseConfig(): { readonly url: string; readonly key: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      "Konfigurasi Supabase server belum lengkap (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY).",
    );
  }

  return { url, key };
}

// Memanggil await io() lebih dulu agar inisialisasi internal @supabase/ssr (yang membaca Date.now) tidak dijalankan saat prerender.
export async function createServerSupabaseClient(): Promise<SupabaseClient<Database>> {
  await io();
  const cookieStore = await cookies();
  const { url, key } = getServerSupabaseConfig();

  return createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Diabaikan saat dipanggil dari Server Component read-only; refresh cookie ditangani oleh proxy.ts.
        }
      },
    },
  });
}
