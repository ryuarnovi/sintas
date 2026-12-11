/**
 * @file Public Map Error Boundary - Recoverable error view for /peta preserving the public marketing layout.
 */

"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ErrorState } from "@/components/feedback/ErrorState";
import { PUBLIC_ROUTES } from "@/constants/routes";

export default function PublicMapError({
  error,
  reset,
}: {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}) {
  return (
    <main id="konten-utama" className="flex-1 bg-[#FEFEFE] pt-28 pb-16 px-4 sm:px-6 lg:px-8">
      <ErrorState
        title="Peta penjual sayur belum bisa dimuat"
        description="Koneksi ke server data stok sedang mengalami gangguan. Silakan muat ulang peta atau kembali ke beranda."
        onRetry={reset}
        retryLabel="Muat Ulang Peta"
        reference={error.digest ?? null}
        action={
          <Link
            href={PUBLIC_ROUTES.HOME}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] px-5 text-sm font-semibold text-[#014F2F] hover:bg-[#EBF4EC] transition-colors"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </Link>
        }
      />
    </main>
  );
}
