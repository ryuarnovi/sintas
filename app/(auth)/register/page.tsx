/**
 * @file Register Page (/register) - Editorial registration page allowing farmers and buyers to join SINTAS.
 */

import type { Metadata } from "next";
import { RegisterForm } from "@/components/forms/RegisterForm";

export const metadata: Metadata = {
  title: "Daftar Akun — SINTAS",
  description: "Daftar sebagai petani sayur atau pembeli di platform peta stok dan AI grading SINTAS.",
};

export default function RegisterPage() {
  return (
    <section className="space-y-6">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2.5">
          <span aria-hidden="true" className="h-[2px] w-6 bg-[#65AF3E]" />
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#014F2F]">
            Akun Baru
          </span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[#072E1B]">
          Bergabung ke SINTAS
        </h1>
        <p className="text-sm text-[#355242]">
          Pilih peran Anda untuk mulai menghubungkan panen dan pembeli tanpa sisa.
        </p>
      </div>

      <RegisterForm />
    </section>
  );
}
