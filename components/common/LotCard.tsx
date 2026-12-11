/**
 * @file LotCard Component - Compact, high-contrast harvest lot row displaying photo, Grade A-D badge, stock weight, price, and freshness.
 */

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Package, Timer } from "lucide-react";
import { GradeBadge } from "@/components/ui/GradeBadge";
import { APP_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";
import { formatHours, formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { WithClassName } from "@/types/common";
import type { SellerLotSummary } from "@/types/map";

export interface LotCardProps extends WithClassName {
  readonly lot: SellerLotSummary;
  readonly mode: "public" | "authenticated";
}

export function LotCard({ lot, mode, className }: LotCardProps) {
  const detailPath = APP_ROUTES.LOT_DETAIL(lot.id);
  const targetHref =
    mode === "public"
      ? `${PUBLIC_ROUTES.LOGIN}?next=${encodeURIComponent(detailPath)}`
      : detailPath;

  return (
    <Link
      href={targetHref}
      className={cn(
        "group flex items-center gap-3 rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] p-2.5 hover:border-[#014F2F] hover:bg-[#EBF4EC]/40 transition-colors",
        className,
      )}
    >
      <div className="relative size-14 rounded-lg bg-[#EBF4EC] overflow-hidden shrink-0 flex items-center justify-center">
        {lot.primaryPhotoUrl ? (
          <Image
            src={lot.primaryPhotoUrl}
            alt={lot.commodityName}
            fill
            sizes="56px"
            className="object-cover"
          />
        ) : (
          <Package size={18} className="text-[#567564]" aria-hidden="true" />
        )}
      </div>

      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-sm text-[#072E1B] truncate">
            {lot.commodityName}
          </span>
          <GradeBadge grade={lot.grade} size="sm" prefix="" />
        </div>

        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-[#355242]">
          <span className="font-mono font-bold text-[#014F2F] tabular-nums">
            {formatRupiah(lot.finalPricePerKg)}/kg
          </span>
          <span className="text-[#C4DEC9]" aria-hidden="true">
            |
          </span>
          <span className="font-mono tabular-nums">{lot.availableWeightKg} kg</span>
          {lot.remainingFreshHours !== null ? (
            <>
              <span className="text-[#C4DEC9]" aria-hidden="true">
                |
              </span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#567564]">
                <Timer size={11} aria-hidden="true" />
                {formatHours(lot.remainingFreshHours)}
              </span>
            </>
          ) : null}
        </div>
      </div>

      <span className="shrink-0 size-8 rounded-lg border border-[#C4DEC9] bg-[#FEFEFE] text-[#014F2F] group-hover:bg-[#014F2F] group-hover:text-[#FEFEFE] group-hover:border-[#014F2F] inline-flex items-center justify-center transition-colors">
        <ArrowUpRight size={15} aria-hidden="true" />
      </span>
    </Link>
  );
}
