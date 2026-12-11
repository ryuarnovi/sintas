/**
 * @file Auth Route Group Layout - Editorial split-screen shell pairing SINTAS harvest photography and Grade A-D identity with crisp form surface.
 */

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, MapPin } from "lucide-react";
import { SintasMark } from "@/components/common/SintasMark";
import { GRADE_ORDER, GRADES } from "@/constants/grades";
import { PUBLIC_ROUTES } from "@/constants/routes";

export default function AuthLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#FEFEFE] text-[#072E1B]">
      {/* Left Editorial Brand Panel (Desktop) */}
      <aside className="relative hidden lg:flex lg:col-span-5 xl:col-span-6 flex-col justify-between overflow-hidden bg-[#014F2F] text-[#FEFEFE] p-10 xl:p-14">
        <div className="absolute inset-0 z-0">
          <Image
            src="/images/hero-sintas.webp"
            alt="Petani sayur Indonesia bersama sistem pemetaan dan grading panen SINTAS"
            fill
            priority
            sizes="50vw"
            className="object-cover object-center opacity-35"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#014F2F] via-[#014F2F]/82 to-[#014F2F]/65"
          />
        </div>

        <div className="relative z-10 flex items-center justify-between">
          <Link
            href={PUBLIC_ROUTES.HOME}
            className="inline-flex items-center gap-2.5 text-[#FEFEFE] hover:opacity-90 transition-opacity"
          >
            <SintasMark size={32} />
            <span className="font-display font-bold text-xl tracking-tight">SINTAS</span>
          </Link>

          <Link
            href={PUBLIC_ROUTES.PUBLIC_MAP}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#FEFEFE]/25 bg-[#FEFEFE]/10 px-3.5 py-2 text-xs font-semibold text-[#FEFEFE] backdrop-blur-md hover:bg-[#FEFEFE]/20 transition-colors"
          >
            <MapPin size={14} aria-hidden="true" />
            <span>Jelajahi Peta Publik</span>
          </Link>
        </div>

        <div className="relative z-10 max-w-lg space-y-6">
          <div className="inline-flex items-center gap-3">
            <span aria-hidden="true" className="h-[2px] w-7 bg-[#65AF3E]" />
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#D6EBD9]">
              Peta Penjual · AI Gemini · Grade A–D
            </span>
          </div>

          <h2 className="font-display text-3xl xl:text-4xl font-bold leading-[1.12] tracking-[-0.025em] text-[#FEFEFE]">
            Panen terukur dari lahan,{" "}
            <span className="text-[#8FD16A]">tersalur langsung di peta.</span>
          </h2>

          <p className="text-sm leading-relaxed text-[#D6EBD9] max-w-[46ch]">
            Hubungkan lot panen sayur secara transparan ke Dapur MBG, katering, warung, hingga
            pengolah pakan dan kompos tanpa perantara gelap.
          </p>

          <div className="grid grid-cols-4 gap-2 pt-2 border-t border-[#FEFEFE]/15">
            {GRADE_ORDER.map((grade) => {
              const meta = GRADES[grade];
              return (
                <div key={grade} className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="size-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: meta.hexColor }}
                      aria-hidden="true"
                    />
                    <span className="font-mono text-xs font-bold text-[#FEFEFE]">
                      Grade {grade}
                    </span>
                  </div>
                  <p className="text-[11px] leading-snug text-[#D6EBD9]/80">{meta.label}</p>
                </div>
              );
            })}
          </div>
        </div>

        <p className="relative z-10 text-xs text-[#D6EBD9]/70">
          PT Nirsisa Teknologi Pangan · Wilayah Pilot Semarang & Sekitarnya
        </p>
      </aside>

      {/* Right Crisp Form Surface */}
      <div className="lg:col-span-7 xl:col-span-6 flex flex-col min-h-screen bg-[#FEFEFE]">
        <header className="flex items-center justify-between px-5 sm:px-8 h-16 border-b border-[#C4DEC9]/70 lg:border-b-0">
          <Link
            href={PUBLIC_ROUTES.HOME}
            className="inline-flex items-center gap-2 lg:hidden text-[#072E1B]"
          >
            <SintasMark size={28} />
            <span className="font-display font-bold text-lg tracking-tight">SINTAS</span>
          </Link>

          <div className="hidden lg:block" />

          <div className="flex items-center gap-4">
            <Link
              href={PUBLIC_ROUTES.PUBLIC_MAP}
              className="lg:hidden inline-flex items-center gap-1.5 text-xs font-semibold text-[#014F2F] hover:text-[#65AF3E]"
            >
              <MapPin size={14} aria-hidden="true" />
              <span>Peta</span>
            </Link>
            <Link
              href={PUBLIC_ROUTES.HOME}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#355242] hover:text-[#072E1B] transition-colors"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-5 sm:px-10 py-8 sm:py-12">
          <div className="w-full max-w-[420px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
