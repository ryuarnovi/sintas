/**
 * @file BuyerFreshnessReviewPanel Component - Side-by-side comparison of initial lot photo vs farmer's latest photo with buyer Confirm or Cancel actions.
 */

"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, ExternalLink, Loader2, ShieldAlert, Truck, X } from "lucide-react";
import { toast } from "sonner";
import { buyerRespondFreshnessPhoto } from "@/actions/orders";
import { Button } from "@/components/ui/Button";
import { formatRupiah, formatWibDateTime } from "@/lib/format";
import type { DeliveryMethod, Grade } from "@/types/domain";

const REJECT_PRESET_REASONS = [
  "Kondisi sayur pada foto terbaru tidak sesuai dengan grade yang tertera.",
  "Kesegaran menurun dibanding foto awal karena waktu penyimpanan.",
  "Terdapat memar/layu/bercak yang tidak sesuai kebutuhan saya.",
] as const;

export interface BuyerFreshnessReviewPanelProps {
  readonly orderId: string;
  readonly orderCode: string;
  readonly lotGrade: Grade | null;
  readonly deliveryMethod: DeliveryMethod;
  readonly deliveryAddress: string | null;
  readonly subtotalAmount: number;
  readonly deliveryFeeFinal: number;
  readonly totalAmount: number;
  readonly initialLotPhotoUrl: string | null;
  readonly latestPhotoUrl: string | null;
  readonly farmerNote: string | null;
  readonly uploadedAt: string | null;
}

export function BuyerFreshnessReviewPanel({
  orderId,
  orderCode,
  lotGrade,
  deliveryMethod,
  deliveryAddress,
  subtotalAmount,
  deliveryFeeFinal,
  totalAmount,
  initialLotPhotoUrl,
  latestPhotoUrl,
  farmerNote,
  uploadedAt,
}: BuyerFreshnessReviewPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectReason, setRejectReason] = useState<string>(REJECT_PRESET_REASONS[0]);

  function handleConfirmContinue(): void {
    startTransition(async () => {
      const result = await buyerRespondFreshnessPhoto({
        orderId,
        decision: "confirm",
      });

      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      toast.success(`Foto terbaru ${orderCode} disetujui! Lanjutkan ke pembayaran.`);
      router.refresh();
    });
  }

  function handleCancelMismatch(): void {
    startTransition(async () => {
      const result = await buyerRespondFreshnessPhoto({
        orderId,
        decision: "reject",
        reason: rejectReason,
      });

      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      toast.info(`Pesanan ${orderCode} dibatalkan dan stok dikembalikan ke petani.`);
      router.refresh();
    });
  }

  return (
    <div className="rounded-2xl border border-sky-200 bg-sky-50/55 p-4 sm:p-5 space-y-4">
      <div className="space-y-1">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-sky-900">
          Verifikasi Foto Terbaru Sebelum Pembayaran
        </p>
        <p className="text-xs text-[#355242]">
          Bandingkan foto awal lot dengan foto kondisi terbaru dari petani. Konfirmasi untuk lanjut
          membayar, atau batalkan gratis jika kondisi tidak sesuai{" "}
          {lotGrade ? `Grade ${lotGrade}` : "ekspektasi"}.
        </p>
      </div>

      {/* Side-by-side comparison */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#567564]">
              Foto Awal Posting
            </span>
            {initialLotPhotoUrl ? (
              <a
                href={initialLotPhotoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#014F2F] hover:underline"
              >
                <span>Perbesar</span>
                <ExternalLink size={11} aria-hidden="true" />
              </a>
            ) : null}
          </div>

          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-[#DCECE0] bg-[#EBF4EC]/40 flex items-center justify-center">
            {initialLotPhotoUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={initialLotPhotoUrl}
                alt="Foto awal lot panen"
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="text-xs text-[#567564]">Foto awal tidak tersedia</span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-sky-300 bg-[#FEFEFE] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-sky-900">
              Foto Terbaru dari Petani
            </span>
            {latestPhotoUrl ? (
              <a
                href={latestPhotoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#014F2F] hover:underline"
              >
                <span>Perbesar</span>
                <ExternalLink size={11} aria-hidden="true" />
              </a>
            ) : null}
          </div>

          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-sky-200 bg-sky-50/40 flex items-center justify-center">
            {latestPhotoUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={latestPhotoUrl}
                alt="Foto kondisi terbaru dari petani"
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="text-xs text-[#567564]">Memuat foto terbaru...</span>
            )}
          </div>

          <div className="space-y-0.5 text-[11px] text-[#355242]">
            {uploadedAt ? (
              <p className="font-mono text-[10px] text-[#567564]">
                Dikirim {formatWibDateTime(uploadedAt)}
              </p>
            ) : null}
            {farmerNote ? <p>Catatan petani: &ldquo;{farmerNote}&rdquo;</p> : null}
          </div>
        </div>
      </div>

      {/* Final Price & Shipping Confirmation Box */}
      <div className="rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] p-3.5 space-y-1.5 text-xs">
        <div className="flex items-center justify-between text-[#355242]">
          <span>Subtotal sayur</span>
          <span className="font-mono font-semibold tabular-nums">
            {formatRupiah(subtotalAmount)}
          </span>
        </div>
        <div className="flex items-center justify-between text-[#355242]">
          <span className="inline-flex items-center gap-1.5">
            <Truck size={13} className="text-[#014F2F]" aria-hidden="true" />
            <span>
              {deliveryMethod === "farmer_delivery"
                ? "Ongkir final (Diantar Petani)"
                : "Pengambilan (Ambil Sendiri)"}
            </span>
          </span>
          <span className="font-mono font-semibold tabular-nums">
            {deliveryFeeFinal > 0 ? formatRupiah(deliveryFeeFinal) : "Rp0"}
          </span>
        </div>
        {deliveryMethod === "farmer_delivery" && deliveryAddress ? (
          <p className="text-[11px] text-[#567564]">Tujuan: {deliveryAddress}</p>
        ) : null}
        <div className="pt-1.5 border-t border-[#DCECE0] flex items-center justify-between font-bold text-[#072E1B]">
          <span>Total Pembayaran Akhir</span>
          <span className="font-mono text-base text-[#014F2F] tabular-nums">
            {formatRupiah(totalAmount)}
          </span>
        </div>
      </div>

      {/* Buyer decision controls */}
      {!showRejectBox ? (
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <Button
            type="button"
            variant="primary"
            size="md"
            disabled={isPending}
            onClick={handleConfirmContinue}
            leadingIcon={
              isPending ? (
                <Loader2 size={15} className="animate-spin" aria-hidden="true" />
              ) : (
                <Check size={15} aria-hidden="true" />
              )
            }
          >
            {isPending ? "Memproses..." : "Ya, Sesuai — Lanjut ke Pembayaran"}
          </Button>

          <button
            type="button"
            disabled={isPending}
            onClick={() => setShowRejectBox(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors cursor-pointer disabled:opacity-50"
          >
            <X size={14} aria-hidden="true" />
            <span>Batalkan (Tidak Sesuai)</span>
          </button>
        </div>
      ) : (
        <div className="rounded-xl border border-red-200 bg-red-50/80 p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-red-900">
            <ShieldAlert size={15} className="text-red-600 shrink-0" aria-hidden="true" />
            <span>Pilih alasan pembatalan pesanan</span>
          </div>

          <div className="space-y-1.5">
            {REJECT_PRESET_REASONS.map((preset) => (
              <label
                key={preset}
                className="flex items-start gap-2 rounded-lg border border-red-200/80 bg-[#FEFEFE] px-3 py-2 text-xs text-[#072E1B] cursor-pointer"
              >
                <input
                  type="radio"
                  name={`reject-reason-${orderId}`}
                  checked={rejectReason === preset}
                  onChange={() => setRejectReason(preset)}
                  className="mt-0.5 accent-red-600"
                />
                <span>{preset}</span>
              </label>
            ))}
          </div>

          <input
            type="text"
            value={rejectReason}
            onChange={(event) => setRejectReason(event.target.value)}
            placeholder="Atau tulis alasan lain..."
            className="h-9.5 w-full rounded-xl border border-red-200 bg-[#FEFEFE] px-3 text-xs text-[#072E1B] focus:border-red-500 focus:outline-none"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isPending}
              onClick={handleCancelMismatch}
              className="inline-flex h-9.5 items-center gap-1.5 rounded-xl bg-red-600 px-4 text-xs font-semibold text-[#FEFEFE] hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isPending ? (
                <Loader2 size={14} className="animate-spin" aria-hidden="true" />
              ) : (
                <X size={14} aria-hidden="true" />
              )}
              <span>Konfirmasi Batalkan Pesanan</span>
            </button>

            <button
              type="button"
              disabled={isPending}
              onClick={() => setShowRejectBox(false)}
              className="inline-flex h-9.5 items-center rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] px-3.5 text-xs font-semibold text-[#355242] hover:bg-[#EBF4EC] cursor-pointer"
            >
              Kembali
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
