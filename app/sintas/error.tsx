/**
 * @file Authenticated App Error Boundary - Recoverable error view inside the /sintas shell with retry, safe copy, and support reference digest.
 */

"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ErrorState } from "@/components/feedback/ErrorState";
import { APP_ROUTES } from "@/constants/routes";

export default function SintasError({
  error,
  reset,
}: {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}) {
  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-10">
      <ErrorState
        title="Data halaman ini belum bisa dimuat"
        description="Koneksi ke server sedang bermasalah atau data sementara tidak tersedia. Perubahan Anda aman. Coba muat ulang, atau kembali ke peta."
        onRetry={reset}
        retryLabel="Muat Ulang Halaman"
        reference={error.digest ?? null}
        action={
          <Link
            href={APP_ROUTES.MAP}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] px-5 text-sm font-semibold text-[#014F2F] hover:bg-[#EBF4EC] transition-colors"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Kembali ke Peta</span>
          </Link>
        }
      />
    </div>
  );
}
