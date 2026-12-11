/**
 * @file Auth Server Actions - Handles sign-in, sign-up with role metadata, sign-out, and onboarding updates via Supabase Auth.
 */

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { APP_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  onboardingSchema,
  signInSchema,
  signUpSchema,
  type OnboardingInput,
  type SignInInput,
  type SignUpInput,
} from "@/lib/validators/auth";
import type { ActionResult } from "@/types/common";

// Mencegah open redirect dengan memastikan path tujuan hanya berupa rute internal relatif.
function sanitizeNextPath(rawNext: string | undefined): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return APP_ROUTES.MAP;
  }
  return rawNext;
}

export async function signInWithPassword(
  input: SignInInput,
): Promise<ActionResult<{ readonly redirectTo: string }>> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Periksa kembali email dan kata sandi Anda.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    if (error.status === 429 || error.code === "over_request_rate_limit") {
      return {
        ok: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Terlalu banyak percobaan login. Tunggu sebentar lalu coba lagi.",
        },
      };
    }

    if (error.code === "email_not_confirmed") {
      return {
        ok: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Akun belum dikonfirmasi. Periksa email konfirmasi Anda.",
        },
      };
    }

    return {
      ok: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Email atau kata sandi salah. Pastikan tidak ada spasi tambahan.",
      },
    };
  }

  const redirectTo = sanitizeNextPath(parsed.data.next);
  revalidatePath(APP_ROUTES.ROOT, "layout");
  return { ok: true, data: { redirectTo } };
}

export async function signUpWithProfile(
  input: SignUpInput,
): Promise<ActionResult<{ readonly needsEmailConfirmation: boolean; readonly redirectTo: string }>> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Beberapa data pendaftaran belum valid.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  const supabase = await createServerSupabaseClient();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const emailRedirectTo = `${appUrl}${PUBLIC_ROUTES.AUTH_CALLBACK}?next=${encodeURIComponent(
    parsed.data.role === "farmer" ? APP_ROUTES.PROFILE : APP_ROUTES.MAP,
  )}`;

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo,
      data: {
        role: parsed.data.role,
        full_name: parsed.data.fullName,
        farmer_group: parsed.data.farmerGroup || null,
        buyer_segment: parsed.data.buyerSegment || null,
        phone: parsed.data.phone || null,
      },
    },
  });

  if (error) {
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message: error.message || "Pendaftaran gagal. Email mungkin sudah terdaftar.",
      },
    };
  }

  const needsEmailConfirmation = data.session === null;
  const redirectTo = parsed.data.role === "farmer" ? APP_ROUTES.PROFILE : APP_ROUTES.MAP;

  if (!needsEmailConfirmation) {
    revalidatePath(APP_ROUTES.ROOT, "layout");
  }

  return {
    ok: true,
    data: {
      needsEmailConfirmation,
      redirectTo,
    },
  };
}

export async function completeOnboarding(
  input: OnboardingInput,
): Promise<ActionResult<{ readonly updated: boolean }>> {
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Data onboarding belum lengkap.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Silakan masuk terlebih dahulu.",
      },
    };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      farmer_group: parsed.data.farmerGroup ?? null,
      buyer_segment: parsed.data.buyerSegment ?? null,
    })
    .eq("id", user.id);

  if (error) {
    return {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Gagal menyimpan profil akun.",
      },
    };
  }

  revalidatePath(APP_ROUTES.ROOT, "layout");
  return { ok: true, data: { updated: true } };
}

export async function signOut(): Promise<never> {
  const supabase = await createServerSupabaseClient();
  await supabase.auth.signOut();
  revalidatePath(PUBLIC_ROUTES.HOME, "layout");
  redirect(PUBLIC_ROUTES.LOGIN);
}
