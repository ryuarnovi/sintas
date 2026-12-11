/**
 * @file FarmerPaymentVerifyPanel Component - Allows farmers to inspect a buyer's uploaded transfer proof and approve (paid) or reject (failed, re-upload) the payment.
 */

"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AlertTriangle, Check, ExternalLink, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { farmerVerifyManualPayment } from "@/actions/orders";
import { Button } from "@/components/ui/Button";
import { formatRupiah, formatWibDateTime } from "@/lib/format";

export interface FarmerPaymentVerifyPanelProps {
  readonly orderId: string;
  readonly orderCode: string;
  readonly paymentId: string;
  readonly reference: string;
  readonly totalAmount: number;
  readonly signedPhotoUrl: string | null;
  readonly buyerNote: string | null;
  readonly uploadedAt: string | null;
}

export function FarmerPaymentVerifyPanel({
  orderId,
  orderCode,
  paymentId,
  reference,
  totalAmount,
  signedPhotoUrl,
  buyerNote,
  uploadedAt,
}: FarmerPaymentVerifyPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectReason, setRejectReason] = useState(
    "Dana belum masuk ke rekening / nominal transfer belum sesuai.",
  );

  function handleApprove(): void {
    startTransition(async () => {
      const result = await farmerVerifyManualPayment({
        orderId,
        paymentId,
        decision: "approve",
      });

      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      toast.success(`Pembayaran ${orderCode} dikonfirmasi valid & lunas.`);
      router.refresh();
    });
  }

  function handleReject(): void {
    startTransition(async () => {
      const result = await farmerVerifyManualPayment({
        orderId,
        paymentId,
        decision: "reject",
        reason: rejectReason,
      });

      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      toast.info(`Bukti transfer ${orderCode} ditolak. Pembeli diminta unggah ulang.`);
      router.refresh();
    });
  }

  return (
    <div className="rounded-2xl border border-amber-300 bg-amber-50/70 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-amber-200">
        <div className="space-y-0.5">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-amber-900">
            Verifikasi Bukti Transfer Pembeli · Status Pending
          </p>
          <p className="text-xs text-[#355242]">
            Periksa mutasi rekening / QRIS Anda dan cocokan dengan bukti transfer dari pembeli di
            bawah.
          </p>
        </div>

        <div className="rounded-xl bg-[#014F2F] px-3 py-1.5 text-right text-[#FEFEFE]">
          <p className="text-[10px] text-[#D6EBD9]">Nominal Harus Masuk</p>
          <p className="font-mono text-sm font-bold tabular-nums">{formatRupiah(totalAmount)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        <div className="md:col-span-5 rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#014F2F]">
              {reference}
            </span>
            {signedPhotoUrl ? (
              <a
                href={signedPhotoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#014F2F] hover:underline"
              >
                <span>Perbesar</span>
                <ExternalLink size={11} aria-hidden="true" />
              </a>
            ) : null}
          </div>

          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-[#DCECE0] bg-[#EBF4EC]/35 flex items-center justify-center">
            {signedPhotoUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={signedPhotoUrl}
                alt={`Bukti transfer ${orderCode}`}
                className="h-full w-full object-contain"
              />
            ) : (
              <span className="text-xs text-[#567564]">Foto bukti tidak tersedia</span>
            )}
          </div>

          <div className="text-[11px] text-[#355242] space-y-0.5">
            {uploadedAt ? (
              <p className="font-mono text-[10px] text-[#567564]">
                Diunggah {formatWibDateTime(uploadedAt)}
              </p>
            ) : null}
            {buyerNote ? <p>Catatan pembeli: &ldquo;{buyerNote}&rdquo;</p> : null}
          </div>
        </div>

        <div className="md:col-span-7 space-y-3">
          {!showRejectBox ? (
            <div className="rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] p-4 space-y-3">
              <p className="text-xs font-semibold text-[#072E1B]">
                Apakah dana sudah masuk dan bukti transfer valid?
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  disabled={isPending}
                  onClick={handleApprove}
                  leadingIcon={
                    isPending ? (
                      <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Check size={15} aria-hidden="true" />
                    )
                  }
                >
                  {isPending ? "Memverifikasi..." : "Bukti Valid — Konfirmasi Lunas"}
                </Button>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setShowRejectBox(true)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <X size={14} aria-hidden="true" />
                  <span>Tidak Valid (Minta Upload Ulang)</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-red-200 bg-red-50/90 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-red-900">
                <AlertTriangle size={15} className="text-red-600 shrink-0" aria-hidden="true" />
                <span>Alasan penolakan bukti transfer</span>
              </div>
              <textarea
                rows={2}
                value={rejectReason}
                onChange={(event) => setRejectReason(event.target.value)}
                className="w-full rounded-xl border border-red-200 bg-[#FEFEFE] p-2.5 text-xs text-[#072E1B] focus:border-red-500 focus:outline-none"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleReject}
                  className="inline-flex h-9.5 items-center gap-1.5 rounded-xl bg-red-600 px-4 text-xs font-semibold text-[#FEFEFE] hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isPending ? (
                    <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <X size={14} aria-hidden="true" />
                  )}
                  <span>Tolak Bukti Transfer</span>
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setShowRejectBox(false)}
                  className="inline-flex h-9.5 items-center rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] px-3.5 text-xs font-semibold text-[#355242] hover:bg-[#EBF4EC] cursor-pointer"
                >
                  Batal
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
