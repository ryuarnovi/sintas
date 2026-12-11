/**
 * @file FarmerFreshnessPhotoForm Component - Allows farmers to upload a fresh condition photo before confirming an incoming order, or reject the order.
 */

"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ChangeEvent, type FormEvent } from "react";
import { Camera, Loader2, MapPin, Send, Truck, X } from "lucide-react";
import { toast } from "sonner";
import { farmerConfirmWithFreshnessPhoto, farmerRespondOrder } from "@/actions/orders";
import { Button } from "@/components/ui/Button";
import { formatRupiah } from "@/lib/format";
import type { DeliveryMethod } from "@/types/domain";

export interface FarmerFreshnessPhotoFormProps {
  readonly orderId: string;
  readonly orderCode: string;
  readonly deliveryMethod: DeliveryMethod;
  readonly deliveryAddress: string | null;
  readonly deliveryDistanceKm: number | null;
  readonly subtotalAmount: number;
  readonly deliveryFeeEstimated: number;
}

export function FarmerFreshnessPhotoForm({
  orderId,
  orderCode,
  deliveryMethod,
  deliveryAddress,
  deliveryDistanceKm,
  subtotalAmount,
  deliveryFeeEstimated,
}: FarmerFreshnessPhotoFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [deliveryFeeInput, setDeliveryFeeInput] = useState<string>(String(deliveryFeeEstimated));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isDelivery = deliveryMethod === "farmer_delivery";
  const parsedFinalFee = isDelivery ? Math.max(0, Math.round(Number(deliveryFeeInput) || 0)) : 0;
  const previewTotalAmount = subtotalAmount + parsedFinalFee;

  function handleFileChange(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0] ?? null;
    setErrorMessage(null);
    setPhotoFile(file);
    setPhotoPreview(file ? URL.createObjectURL(file) : null);
  }

  function handleConfirmWithPhoto(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setErrorMessage(null);

    if (!photoFile) {
      setErrorMessage("Unggah foto kondisi sayur terbaru terlebih dahulu.");
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.set("orderId", orderId);
      formData.set("photoFile", photoFile);
      formData.set("note", note);
      if (isDelivery) {
        formData.set("deliveryFeeFinal", String(parsedFinalFee));
      }

      const result = await farmerConfirmWithFreshnessPhoto(formData);
      if (!result.ok) {
        setErrorMessage(result.error.message);
        toast.error(result.error.message);
        return;
      }

      toast.success(`Foto terbaru ${orderCode} dikirim! Menunggu konfirmasi pembeli.`);
      router.refresh();
    });
  }

  function handleRejectOrder(): void {
    setErrorMessage(null);
    startTransition(async () => {
      const result = await farmerRespondOrder({ orderId, decision: "reject" });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.info(`Pesanan ${orderCode} ditolak dan stok dikembalikan ke lot.`);
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={handleConfirmWithPhoto}
      className="rounded-2xl border border-[#014F2F]/25 bg-[#EBF4EC]/40 p-4 sm:p-5 space-y-4"
    >
      <div className="space-y-1">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#014F2F]">
          Konfirmasi Pesanan & Kirim Foto Kondisi Terbaru
        </p>
        <p className="text-xs text-[#355242]">
          Pembeli meminta foto kondisi sayur terbaru saat ini untuk memastikan kesegaran setelah
          waktu penyimpanan sebelum melanjutkan ke pembayaran.
        </p>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
        >
          {errorMessage}
        </div>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        <label className="md:col-span-5 block rounded-xl border border-dashed border-[#C4DEC9] bg-[#FEFEFE] p-4 text-center hover:border-[#014F2F] hover:bg-[#EBF4EC]/35 transition-colors cursor-pointer">
          {photoPreview ? (
            <div className="space-y-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoPreview}
                alt="Pratinjau foto kondisi sayur terbaru"
                className="mx-auto max-h-44 rounded-lg object-contain border border-[#C4DEC9]"
              />
              <span className="inline-block text-[11px] font-semibold text-[#014F2F]">
                Klik untuk ganti foto terbaru
              </span>
            </div>
          ) : (
            <div className="space-y-1.5 py-4">
              <Camera size={24} className="mx-auto text-[#014F2F]" aria-hidden="true" />
              <p className="text-xs font-semibold text-[#072E1B]">
                Ambil / Pilih Foto Sayur Terbaru
              </p>
              <p className="text-[11px] text-[#567564]">JPG, PNG, WEBP · maks. 5 MB</p>
            </div>
          )}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            disabled={isPending}
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>

        <div className="md:col-span-7 space-y-3">
          {isDelivery ? (
            <div className="rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#014F2F]">
                  <Truck size={14} aria-hidden="true" />
                  <span>Pengantaran oleh Petani (Konfirmasi Ongkir Final)</span>
                </span>
                {deliveryDistanceKm !== null ? (
                  <span className="font-mono text-[11px] font-semibold text-[#4A6857]">
                    ~{deliveryDistanceKm} km
                  </span>
                ) : null}
              </div>

              {deliveryAddress ? (
                <p className="flex items-start gap-1.5 text-xs text-[#355242]">
                  <MapPin size={13} className="text-[#65AF3E] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{deliveryAddress}</span>
                </p>
              ) : null}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end">
                <div className="space-y-1">
                  <label
                    htmlFor={`delivery-fee-final-${orderId}`}
                    className="block text-[11px] font-semibold text-[#072E1B]"
                  >
                    Ongkir Final (Rp) · Est. {formatRupiah(deliveryFeeEstimated)}
                  </label>
                  <input
                    id={`delivery-fee-final-${orderId}`}
                    type="number"
                    min="0"
                    max="5000000"
                    step="500"
                    disabled={isPending}
                    value={deliveryFeeInput}
                    onChange={(event) => setDeliveryFeeInput(event.target.value)}
                    className="h-9.5 w-full rounded-lg border border-[#C4DEC9] bg-[#FEFEFE] px-3 font-mono text-xs font-bold text-[#072E1B] focus:border-[#014F2F] focus:outline-none"
                  />
                </div>

                <div className="rounded-lg border border-[#DCECE0] bg-[#EBF4EC]/55 px-3 py-2 text-right">
                  <p className="text-[10px] text-[#4A6857]">Total Akhir untuk Pembeli</p>
                  <p className="font-mono text-sm font-bold text-[#014F2F] tabular-nums">
                    {formatRupiah(previewTotalAmount)}
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label
              htmlFor={`freshness-note-${orderId}`}
              className="block text-xs font-semibold text-[#072E1B]"
            >
              Catatan kondisi terbaru (opsional)
            </label>
            <textarea
              id={`freshness-note-${orderId}`}
              rows={3}
              disabled={isPending}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Contoh: Baru dicek pagi ini dari ruang teduh, warna masih segar dan tidak ada memar."
              className="w-full rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] p-3 text-xs text-[#072E1B] placeholder:text-[#6D8577] focus:border-[#014F2F] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={isPending || !photoFile}
              leadingIcon={
                isPending ? (
                  <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Send size={14} aria-hidden="true" />
                )
              }
            >
              {isPending ? "Mengirim Foto..." : "Konfirmasi & Kirim Foto"}
            </Button>

            <button
              type="button"
              disabled={isPending}
              onClick={handleRejectOrder}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors cursor-pointer disabled:opacity-50"
            >
              <X size={14} aria-hidden="true" />
              <span>Tolak Pesanan</span>
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
