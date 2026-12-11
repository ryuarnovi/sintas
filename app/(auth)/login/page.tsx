/**
 * @file Login Page (/login) - Editorial authentication page forwarding post-login redirect targets via Suspense-wrapped searchParams.
 */

import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/forms/LoginForm";

export const metadata: Metadata = {
  title: "Masuk — SINTAS",
  description: "Masuk ke aplikasi web SINTAS untuk memposting panen atau memesan sayur langsung dari peta.",
};

interface LoginPageProps {
  readonly searchParams: Promise<{
    readonly next?: string;
    readonly error?: string;
  }>;
}

async function LoginFormSection({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  return (
    <LoginForm
      nextPath={params.next}
      callbackError={params.error === "auth_callback_failed"}
    />
  );
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <section className="space-y-7">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2.5">
          <span aria-hidden="true" className="h-[2px] w-6 bg-[#65AF3E]" />
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#014F2F]">
            Masuk Akun
          </span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[#072E1B]">
          Selamat datang kembali
        </h1>
        <p className="text-sm text-[#355242]">
          Masuk untuk mengakses workspace peta, posting panen, dan pesanan aktif Anda.
        </p>
      </div>

      <Suspense fallback={<div className="h-52 rounded-xl bg-[#EBF4EC] animate-pulse" />}>
        <LoginFormSection searchParams={searchParams} />
      </Suspense>
    </section>
  );
}
