/**
 * @file PriceWaterfallCard Component - Crisp financial ledger displaying pricing engine breakdown, floor cost, and harvest decision signal.
 */

import { CircleCheck, Clock } from "lucide-react";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { WithClassName } from "@/types/common";
import type { PriceBreakdown } from "@/types/domain";

export interface PriceWaterfallCardProps extends WithClassName {
  readonly pricing: PriceBreakdown;
}

export function PriceWaterfallCard({ pricing, className }: PriceWaterfallCardProps) {
  const isHarvestNow = pricing.recommendation === "PANEN_SEKARANG";

  return (
    <div
      className={cn(
        "rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] overflow-hidden",
        className,
      )}
    >
      <div className="p-5 bg-[#EBF4EC]/60 border-b border-[#C4DEC9] flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#355242]">
            Harga Saran Rekomendasi
          </p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#072E1B] tabular-nums mt-0.5">
            {formatRupiah(pricing.recommendedPricePerKg)}
            <span className="text-xs font-sans font-normal text-[#567564]"> / kg</span>
          </p>
        </div>

        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border",
            isHarvestNow
              ? "border-[#65AF3E]/40 bg-[#FEFEFE] text-[#014F2F]"
              : "border-[#D48C2A]/40 bg-[#FDF8EE] text-[#8C5A10]",
          )}
        >
          {isHarvestNow ? (
            <CircleCheck size={15} className="text-[#65AF3E]" aria-hidden="true" />
          ) : (
            <Clock size={15} className="text-[#D48C2A]" aria-hidden="true" />
          )}
          <span>{isHarvestNow ? "Panen Sekarang" : "Tunda Panen / Jalur Alternatif"}</span>
        </span>
      </div>

      <dl className="p-5 divide-y divide-[#C4DEC9]/60 text-xs">
        <div className="pb-2.5 flex items-center justify-between gap-3">
          <dt className="text-[#355242]">
            Estimasi harga pembeli (acuan {formatRupiah(pricing.referencePricePerKg)} ×{" "}
            {pricing.gradeMultiplier.toFixed(2)})
          </dt>
          <dd className="font-mono font-semibold text-[#072E1B] tabular-nums shrink-0">
            {formatRupiah(pricing.buyerPricePerKg)}
          </dd>
        </div>
        <div className="py-2.5 flex items-center justify-between gap-3">
          <dt className="text-[#567564]">Estimasi biaya antar</dt>
          <dd className="font-mono text-[#567564] tabular-nums">
            −{formatRupiah(pricing.deliveryEstimatePerKg)}
          </dd>
        </div>
        <div className="py-2.5 flex items-center justify-between gap-3">
          <dt className="text-[#567564]">Biaya layanan platform</dt>
          <dd className="font-mono text-[#567564] tabular-nums">
            −{formatRupiah(pricing.platformFeePerKg)}
          </dd>
        </div>
        <div className="py-2.5 flex items-center justify-between gap-3">
          <dt className="text-[#567564]">Cadangan risiko susut</dt>
          <dd className="font-mono text-[#567564] tabular-nums">
            −{formatRupiah(pricing.riskReservePerKg)}
          </dd>
        </div>
        <div className="py-2.5 flex items-center justify-between gap-3">
          <dt className="font-semibold text-[#072E1B]">Harga bersih petani</dt>
          <dd className="font-mono font-bold text-[#014F2F] tabular-nums">
            {formatRupiah(pricing.netFarmerPricePerKg)}
          </dd>
        </div>
        <div className="pt-2.5 flex items-center justify-between gap-3">
          <dt className="font-semibold text-[#B87314]">Batas bawah biaya petani</dt>
          <dd className="font-mono font-bold text-[#B87314] tabular-nums">
            {formatRupiah(pricing.floorPricePerKg)}
          </dd>
        </div>
      </dl>

      <div className="px-5 py-3 border-t border-[#C4DEC9]/70 bg-[#EBF4EC]/30 text-[11px] text-[#567564]">
        Rincian ini adalah rekomendasi transparan, bukan penetapan harga. Anda bebas menetapkan
        harga jual akhir.
      </div>
    </div>
  );
}
