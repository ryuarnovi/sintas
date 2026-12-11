/**
 * @file FarmerLotRow Component - Hairline lot management row supporting grade downgrade & republishing and archiving.
 */

"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Archive, ArrowUpRight, CornerRightDown, Loader2, Package } from "lucide-react";
import { toast } from "sonner";
import { archiveLot, downgradeAndRepublishLot } from "@/actions/lots";
import { FarmerLotEditModal } from "@/components/common/FarmerLotEditModal";
import { Button } from "@/components/ui/Button";
import { GradeBadge } from "@/components/ui/GradeBadge";
import { APP_ROUTES } from "@/constants/routes";
import { formatRupiah } from "@/lib/format";
import { buildGradePriceLadder } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import type { Grade, GradePriceSchedule, LotStatus } from "@/types/domain";

const LOT_STATUS_META: Readonly<Record<LotStatus, { readonly label: string; readonly className: string }>> = {
  draft: { label: "Draf", className: "bg-[#EBF4EC] text-[#355242] border-[#C4DEC9]" },
  graded: { label: "Dinilai AI", className: "bg-[#EBF4EC] text-[#014F2F] border-[#65AF3E]/40" },
  published: { label: "Tayang di Peta", className: "bg-[#014F2F] text-[#FEFEFE] border-[#014F2F]" },
  ordered: { label: "Stok Dipesan", className: "bg-[#0B6B3A] text-[#FEFEFE] border-[#0B6B3A]" },
  completed: { label: "Selesai", className: "bg-[#EBF4EC] text-[#014F2F] border-[#C4DEC9]" },
  rejected: { label: "Ditolak Pembeli", className: "bg-[#FDF8EE] text-[#8C5A10] border-[#D48C2A]/40" },
  expired: { label: "Arsip / Habis", className: "bg-[#F3F5F3] text-[#567564] border-[#C4DEC9]" },
};

export interface FarmerLotRowItem {
  readonly id: string;
  readonly code: string;
  readonly commodityName: string;
  readonly variety: string | null;
  readonly locationLabel: string;
  readonly currentGrade: Grade | null;
  readonly initialWeightKg: number;
  readonly availableWeightKg: number;
  readonly finalPricePerKg: number | null;
  readonly gradePriceSchedule: GradePriceSchedule | null;
  readonly photoUrl: string | null;
  readonly status: LotStatus;
}

export function FarmerLotRow({ lot }: { readonly lot: FarmerLotRowItem }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showDowngrade, setShowDowngrade] = useState(false);
  const [newPrice, setNewPrice] = useState(
    String(Math.max(500, Math.round((lot.finalPricePerKg ?? 3000) * 0.75))),
  );

  const statusMeta = LOT_STATUS_META[lot.status];
  const canDowngrade =
    lot.availableWeightKg > 0 &&
    lot.currentGrade !== null &&
    lot.currentGrade !== "D" &&
    (lot.status === "rejected" || lot.status === "published");
  const canArchive = lot.status === "published" || lot.status === "draft" || lot.status === "graded";
  const canEditPublished =
    (lot.status === "published" || lot.status === "ordered") && lot.currentGrade !== null;
  const activeGrade = lot.currentGrade ?? "B";
  const activePrice = lot.finalPricePerKg ?? 3000;
  const resolvedSchedule =
    lot.gradePriceSchedule ?? buildGradePriceLadder(activeGrade, activePrice);

  function handleDowngrade(): void {
    startTransition(async () => {
      const result = await downgradeAndRepublishLot({
        lotId: lot.id,
        newPricePerKg: Number(newPrice),
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setShowDowngrade(false);
      toast.success(`Lot diturunkan ke Grade ${result.data.nextGrade} dan tayang ulang di peta.`);
      router.refresh();
    });
  }

  function handleArchive(): void {
    startTransition(async () => {
      const result = await archiveLot(lot.id);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success("Lot diarsipkan dari peta.");
      router.refresh();
    });
  }

  return (
    <div className="p-4 sm:p-5 bg-[#FEFEFE] hover:bg-[#EBF4EC]/25 transition-colors space-y-3">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="relative size-16 sm:size-[74px] shrink-0 overflow-hidden rounded-xl border border-[#C4DEC9] bg-[#EBF4EC] flex items-center justify-center">
            {lot.photoUrl ? (
              <Image
                src={lot.photoUrl}
                alt={lot.commodityName}
                fill
                sizes="74px"
                className="object-cover"
              />
            ) : (
              <Package size={22} className="text-[#4A6857]" aria-hidden="true" />
            )}
          </div>

          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-[#567564]">{lot.code}</span>
              <span
                className={cn(
                  "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold",
                  statusMeta.className,
                )}
              >
                {statusMeta.label}
              </span>
              {lot.currentGrade ? <GradeBadge grade={lot.currentGrade} size="sm" /> : null}
            </div>

            <p className="font-display text-base font-bold text-[#072E1B] truncate">
              {lot.commodityName}
              {lot.variety ? (
                <span className="font-normal text-[#567564]"> · {lot.variety}</span>
              ) : null}
            </p>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#355242]">
              <span>{lot.locationLabel}</span>
              <span className="text-[#C4DEC9]" aria-hidden="true">
                |
              </span>
              <span className="font-mono font-bold text-[#014F2F] tabular-nums">
                {lot.finalPricePerKg ? `${formatRupiah(lot.finalPricePerKg)}/kg` : "Belum ada harga"}
              </span>
              <span className="text-[#C4DEC9]" aria-hidden="true">
                |
              </span>
              <span className="font-mono tabular-nums">
                Sisa <strong className="text-[#072E1B]">{lot.availableWeightKg}</strong> /{" "}
                {lot.initialWeightKg} kg
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:justify-end shrink-0">
          {canEditPublished ? (
            <FarmerLotEditModal
              triggerVariant="primary"
              lot={{
                id: lot.id,
                code: lot.code,
                commodityName: lot.commodityName,
                variety: lot.variety,
                currentGrade: activeGrade,
                initialWeightKg: lot.initialWeightKg,
                availableWeightKg: lot.availableWeightKg,
                finalPricePerKg: activePrice,
                schedule: resolvedSchedule,
              }}
            />
          ) : null}

          {canDowngrade ? (
            <button
              type="button"
              disabled={isPending}
              onClick={() => setShowDowngrade((prev) => !prev)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50",
                showDowngrade
                  ? "border-amber-400 bg-amber-100 text-amber-900"
                  : "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 hover:border-amber-300",
              )}
            >
              <CornerRightDown size={14} aria-hidden="true" />
              <span>Turunkan Grade</span>
            </button>
          ) : null}

          {canArchive ? (
            <button
              type="button"
              disabled={isPending}
              onClick={handleArchive}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] px-3 py-2 text-xs font-semibold text-[#567564] hover:border-red-200 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isPending ? (
                <Loader2 size={14} className="animate-spin" aria-hidden="true" />
              ) : (
                <Archive size={14} aria-hidden="true" />
              )}
              <span>Arsipkan</span>
            </button>
          ) : null}

          <Link
            href={APP_ROUTES.LOT_DETAIL(lot.id)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#C4DEC9] bg-[#EBF4EC]/75 px-3 py-2 text-xs font-semibold text-[#014F2F] hover:border-[#014F2F] hover:bg-[#DCECE0] transition-colors"
          >
            <span>Detail</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {showDowngrade ? (
        <div className="rounded-xl border border-[#C4DEC9] bg-[#EBF4EC]/50 p-3.5 flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <label
              htmlFor={`downgrade-price-${lot.id}`}
              className="block text-xs font-semibold text-[#072E1B]"
            >
              Harga baru untuk grade berikutnya (Rp / kg)
            </label>
            <input
              id={`downgrade-price-${lot.id}`}
              type="number"
              min="100"
              step="50"
              value={newPrice}
              onChange={(event) => setNewPrice(event.target.value)}
              className="h-9 w-48 rounded-lg border border-[#C4DEC9] bg-[#FEFEFE] px-3 font-mono text-xs text-[#072E1B]"
            />
          </div>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={isPending}
            onClick={handleDowngrade}
          >
            Tayangkan Ulang ke Peta
          </Button>
        </div>
      ) : null}
    </div>
  );
}
