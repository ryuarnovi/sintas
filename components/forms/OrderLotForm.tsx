/**
 * @file OrderLotForm Component - Client form for reserving produce stock with Pickup vs Farmer Delivery (Opsi B Hybrid shipping estimate) and segment-grade mismatch confirmation.
 */

"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Loader2,
  MapPin,
  ShoppingBag,
  Store,
  Truck,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { toast } from "sonner";
import { createOrder } from "@/actions/orders";
import { FORM_INPUT_CLASS, FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/Button";
import { GRADES } from "@/constants/grades";
import { APP_ROUTES } from "@/constants/routes";
import { BUYER_SEGMENT_MAP } from "@/constants/segments";
import { formatRupiah } from "@/lib/format";
import { spring } from "@/lib/motion";
import { calculateDeliveryEstimate, estimateRoadDistanceKm } from "@/lib/shipping";
import { cn } from "@/lib/utils";
import type { BuyerSegmentId, DeliveryMethod, Grade } from "@/types/domain";
import type { GeoCoordinates } from "@/types/map";

export interface BuyerSavedLocationOption {
  readonly id: string;
  readonly label: string;
  readonly fullAddress: string;
  readonly coordinates: GeoCoordinates;
}

export interface OrderLotFormProps {
  readonly lotId: string;
  readonly lotGrade: Grade;
  readonly buyerSegment?: BuyerSegmentId | null;
  readonly sellerCoords: GeoCoordinates;
  readonly buyerSavedLocations?: readonly BuyerSavedLocationOption[];
  readonly availableWeightKg: number;
  readonly unitPricePerKg: number;
  readonly isOwner: boolean;
  readonly isOrderable: boolean;
}

export function OrderLotForm({
  lotId,
  lotGrade,
  buyerSegment = null,
  sellerCoords,
  buyerSavedLocations = [],
  availableWeightKg,
  unitPricePerKg,
  isOwner,
  isOrderable,
}: OrderLotFormProps) {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const [isPending, startTransition] = useTransition();
  const [quantityKg, setQuantityKg] = useState<string>(
    String(Math.min(10, availableWeightKg)),
  );
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>("pickup");
  const defaultLoc = buyerSavedLocations[0] ?? null;
  const [selectedLocId, setSelectedLocId] = useState<string>(defaultLoc?.id ?? "custom");
  const [deliveryAddress, setDeliveryAddress] = useState<string>(defaultLoc?.fullAddress ?? "");
  const [buyerNote, setBuyerNote] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [showMismatchModal, setShowMismatchModal] = useState(false);

  const segmentMeta = buyerSegment ? BUYER_SEGMENT_MAP[buyerSegment] : null;
  const isGradeMismatch =
    segmentMeta !== null && !segmentMeta.acceptedGrades.includes(lotGrade);
  const lotGradeMeta = GRADES[lotGrade];

  useEffect(() => {
    if (!showMismatchModal) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isPending) {
        setShowMismatchModal(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isPending, showMismatchModal]);

  if (isOwner) {
    return (
      <div className="rounded-xl border border-[#C4DEC9] bg-[#EBF4EC]/50 p-4 text-xs text-[#072E1B]">
        Ini adalah lot panen milik Anda. Kelola pesanan masuk melalui halaman{" "}
        <strong>Lot Saya</strong>.
      </div>
    );
  }

  if (!isOrderable || availableWeightKg <= 0) {
    return (
      <div className="rounded-xl border border-[#C4DEC9] bg-[#EBF4EC]/40 p-4 text-xs text-[#355242]">
        Stok lot ini sudah habis atau tidak lagi tayang untuk dipesan.
      </div>
    );
  }

  const numericQty = Number(quantityKg) || 0;
  const subtotalAmount = Math.max(0, Math.round(numericQty * unitPricePerKg));
  const selectedSavedLoc =
    buyerSavedLocations.find((item) => item.id === selectedLocId) ?? null;
  const estimatedDistanceKm = selectedSavedLoc
    ? estimateRoadDistanceKm(sellerCoords, selectedSavedLoc.coordinates)
    : 8;
  const shippingEstimate =
    deliveryMethod === "farmer_delivery"
      ? calculateDeliveryEstimate(estimatedDistanceKm, Math.max(1, numericQty))
      : null;
  const estimatedTotal = subtotalAmount + (shippingEstimate?.estimatedFee ?? 0);
  const presets = [10, 25, 50].filter((val) => val < availableWeightKg);

  function executeOrderSubmission(): void {
    setShowMismatchModal(false);
    startTransition(async () => {
      const result = await createOrder({
        lotId,
        quantityKg: numericQty,
        deliveryMethod,
        deliveryAddress: deliveryMethod === "farmer_delivery" ? deliveryAddress : null,
        deliveryDistanceKm: deliveryMethod === "farmer_delivery" ? estimatedDistanceKm : null,
        buyerNote: buyerNote || null,
      });

      if (!result.ok) {
        setFormError(result.error.message);
        toast.error(result.error.message);
        return;
      }

      toast.success(
        `Pesanan ${result.data.orderCode} dibuat! Menunggu petani mengirim foto terbaru.`,
      );
      router.push(APP_ROUTES.ORDER_DETAIL(result.data.orderId));
      router.refresh();
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setFormError(null);

    if (numericQty <= 0 || numericQty > availableWeightKg) {
      setFormError(`Masukkan jumlah antara 1 sampai ${availableWeightKg} kg.`);
      return;
    }

    if (deliveryMethod === "farmer_delivery" && deliveryAddress.trim().length < 5) {
      setFormError("Isi alamat tujuan pengantaran minimal 5 karakter.");
      return;
    }

    if (isGradeMismatch) {
      setShowMismatchModal(true);
      return;
    }

    executeOrderSubmission();
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError ? (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
          >
            {formError}
          </div>
        ) : null}

        {isGradeMismatch && segmentMeta ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50/85 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-amber-900">
            <AlertTriangle size={15} className="text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-relaxed">
              Segmen <strong>{segmentMeta.shortLabel}</strong> umumnya membeli{" "}
              <strong>Grade {segmentMeta.acceptedGrades.join("/")}</strong>. Lot ini berada di{" "}
              <strong>Grade {lotGrade}</strong> ({lotGradeMeta.label}).
            </p>
          </div>
        ) : null}

        {/* Quantity */}
        <div className="space-y-2">
          <FormField
            id="order-qty"
            label="Jumlah pesanan (kg)"
            required
            hint={`Tersedia ${availableWeightKg} kg`}
          >
            <input
              id="order-qty"
              type="number"
              min="1"
              max={availableWeightKg}
              step="0.5"
              required
              disabled={isPending}
              value={quantityKg}
              onChange={(event) => setQuantityKg(event.target.value)}
              className={FORM_INPUT_CLASS}
            />
          </FormField>

          <div className="flex flex-wrap items-center gap-1.5">
            {presets.map((kg) => (
              <button
                key={kg}
                type="button"
                disabled={isPending}
                onClick={() => setQuantityKg(String(kg))}
                className="rounded-md border border-[#C4DEC9] bg-[#FEFEFE] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#072E1B] hover:border-[#014F2F] hover:bg-[#EBF4EC] cursor-pointer transition-colors"
              >
                {kg} kg
              </button>
            ))}
            <button
              type="button"
              disabled={isPending}
              onClick={() => setQuantityKg(String(availableWeightKg))}
              className="rounded-md border border-[#C4DEC9] bg-[#EBF4EC]/70 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#014F2F] hover:bg-[#EBF4EC] cursor-pointer transition-colors"
            >
              Ambil Semua ({availableWeightKg} kg)
            </button>
          </div>
        </div>

        {/* Delivery Method Selector */}
        <div className="space-y-2">
          <span className="block text-xs font-semibold text-[#072E1B]">
            Metode Pengambilan / Pengantaran
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isPending}
              onClick={() => setDeliveryMethod("pickup")}
              className={cn(
                "rounded-xl border p-3 text-left transition-all cursor-pointer",
                deliveryMethod === "pickup"
                  ? "border-[#014F2F] bg-[#EBF4EC] text-[#014F2F]"
                  : "border-[#C4DEC9] bg-[#FEFEFE] text-[#355242] hover:border-[#0B6B3A]/60",
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <Store size={15} aria-hidden="true" />
                <span className="font-mono text-[10px] font-bold">Rp0</span>
              </div>
              <p className="mt-1.5 text-xs font-bold text-[#072E1B]">Ambil Sendiri</p>
              <p className="text-[10px] text-[#567564] leading-snug">
                Pick-up langsung ke lapak petani
              </p>
            </button>

            <button
              type="button"
              disabled={isPending}
              onClick={() => setDeliveryMethod("farmer_delivery")}
              className={cn(
                "rounded-xl border p-3 text-left transition-all cursor-pointer",
                deliveryMethod === "farmer_delivery"
                  ? "border-[#014F2F] bg-[#EBF4EC] text-[#014F2F]"
                  : "border-[#C4DEC9] bg-[#FEFEFE] text-[#355242] hover:border-[#0B6B3A]/60",
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <Truck size={15} aria-hidden="true" />
                <span className="font-mono text-[10px] font-bold text-[#014F2F]">Ongkir</span>
              </div>
              <p className="mt-1.5 text-xs font-bold text-[#072E1B]">Diantar Petani</p>
              <p className="text-[10px] text-[#567564] leading-snug">
                Estimasi otomatis, final dicek petani
              </p>
            </button>
          </div>

          {deliveryMethod === "farmer_delivery" ? (
            <div className="rounded-xl border border-[#C4DEC9] bg-[#EBF4EC]/35 p-3 space-y-2.5">
              {buyerSavedLocations.length > 0 ? (
                <div className="space-y-1">
                  <label
                    htmlFor="order-saved-loc"
                    className="block text-[11px] font-semibold text-[#072E1B]"
                  >
                    Pilih lokasi tersimpan di profil
                  </label>
                  <select
                    id="order-saved-loc"
                    disabled={isPending}
                    value={selectedLocId}
                    onChange={(event) => {
                      const val = event.target.value;
                      setSelectedLocId(val);
                      const found = buyerSavedLocations.find((item) => item.id === val);
                      if (found) {
                        setDeliveryAddress(found.fullAddress);
                      }
                    }}
                    className="h-9 w-full rounded-lg border border-[#C4DEC9] bg-[#FEFEFE] px-2.5 text-xs text-[#072E1B]"
                  >
                    {buyerSavedLocations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.label}
                      </option>
                    ))}
                    <option value="custom">Tulis alamat tujuan lain...</option>
                  </select>
                </div>
              ) : null}

              <div className="space-y-1">
                <label
                  htmlFor="order-delivery-address"
                  className="block text-[11px] font-semibold text-[#072E1B]"
                >
                  Alamat tujuan pengantaran <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="order-delivery-address"
                  rows={2}
                  required
                  disabled={isPending}
                  value={deliveryAddress}
                  onChange={(event) => setDeliveryAddress(event.target.value)}
                  placeholder="Contoh: Jl. Pandanaran No. 52, Semarang Tengah (Dapur SPPG)"
                  className="w-full rounded-lg border border-[#C4DEC9] bg-[#FEFEFE] p-2.5 text-xs text-[#072E1B] placeholder:text-[#6D8577] focus:border-[#014F2F] focus:outline-none"
                />
              </div>

              {shippingEstimate ? (
                <div className="rounded-lg border border-[#C4DEC9] bg-[#FEFEFE] px-3 py-2 text-[11px] text-[#355242] space-y-0.5">
                  <p className="flex items-center justify-between gap-2 font-semibold text-[#072E1B]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={12} className="text-[#65AF3E]" aria-hidden="true" />
                      <span>Est. jarak ~{shippingEstimate.distanceKm} km</span>
                    </span>
                    <span className="font-mono text-[#014F2F]">
                      {formatRupiah(shippingEstimate.estimatedFee)}
                    </span>
                  </p>
                  <p className="text-[10px] text-[#567564]">
                    Armada: {shippingEstimate.vehicleTierLabel}. Petani dapat mengonfirmasi atau
                    menyesuaikan ongkir final sebelum Anda membayar.
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <FormField
          id="order-note"
          label="Catatan pengambilan / pengiriman (opsional)"
        >
          <input
            id="order-note"
            type="text"
            disabled={isPending}
            value={buyerNote}
            onChange={(event) => setBuyerNote(event.target.value)}
            placeholder="Contoh: Kirim sebelum jam 08.00 WIB"
            className={FORM_INPUT_CLASS}
          />
        </FormField>

        {/* Price Summary */}
        <div className="rounded-xl border border-[#C4DEC9] bg-[#EBF4EC]/50 p-3.5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#355242]">
            <span>Subtotal sayur ({numericQty} kg)</span>
            <span className="font-mono font-semibold tabular-nums">
              {formatRupiah(subtotalAmount)}
            </span>
          </div>
          {shippingEstimate ? (
            <div className="flex items-center justify-between text-xs text-[#355242]">
              <span>Estimasi ongkir antar</span>
              <span className="font-mono font-semibold tabular-nums">
                {formatRupiah(shippingEstimate.estimatedFee)}
              </span>
            </div>
          ) : null}
          <div className="pt-1.5 border-t border-[#C4DEC9] flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#072E1B]">Estimasi Total</span>
            <span className="font-mono text-lg font-bold text-[#072E1B] tabular-nums">
              {formatRupiah(estimatedTotal)}
            </span>
          </div>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={isPending || numericQty <= 0 || numericQty > availableWeightKg}
          className="w-full"
          leadingIcon={
            isPending ? (
              <Loader2 size={18} className="animate-spin" aria-hidden="true" />
            ) : (
              <ShoppingBag size={17} aria-hidden="true" />
            )
          }
          trailingIcon={!isPending ? <ArrowRight size={16} aria-hidden="true" /> : undefined}
        >
          {isPending ? "Mengunci Stok..." : "Pesan & Minta Foto Terbaru"}
        </Button>

        <p className="text-[11px] leading-relaxed text-[#567564]">
          Setelah pesanan dibuat, petani akan mengirim foto kondisi sayur terbaru{" "}
          {deliveryMethod === "farmer_delivery" ? "dan ongkir final " : ""}sebelum Anda
          melanjutkan ke pembayaran.
        </p>
      </form>

      {/* Segment-Grade Mismatch Confirmation Modal */}
      <AnimatePresence>
        {showMismatchModal && segmentMeta ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#072E1B]/55 backdrop-blur-xs p-4"
            onClick={() => {
              if (!isPending) setShowMismatchModal(false);
            }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="grade-mismatch-title"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }}
              transition={prefersReducedMotion ? { duration: 0.1 } : spring.snappy}
              onClick={(event) => event.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] shadow-[0_24px_60px_-16px_rgba(7,46,27,0.35)] overflow-hidden"
            >
              <div className="flex items-start justify-between gap-3 border-b border-amber-200 bg-amber-50 px-5 py-4">
                <div className="flex items-start gap-3">
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 border border-amber-200">
                    <AlertTriangle size={18} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-800">
                      Peringatan Mutu Segmen
                    </p>
                    <h2
                      id="grade-mismatch-title"
                      className="font-display text-base font-bold text-[#072E1B] mt-0.5"
                    >
                      Grade Sayur Tidak Sesuai Segmen
                    </h2>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setShowMismatchModal(false)}
                  aria-label="Tutup peringatan"
                  className="inline-flex size-7 items-center justify-center rounded-lg text-amber-800 hover:bg-amber-100 transition-colors cursor-pointer"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>

              <div className="p-5 space-y-3.5 text-xs text-[#355242]">
                <p className="leading-relaxed">
                  Akun Anda terdaftar pada segmen{" "}
                  <strong className="text-[#072E1B]">{segmentMeta.label}</strong> dengan standar
                  mutu yang disarankan{" "}
                  <strong className="text-[#014F2F]">
                    Grade {segmentMeta.acceptedGrades.join(" / ")}
                  </strong>
                  .
                </p>

                <div className="rounded-xl border border-[#C4DEC9] bg-[#EBF4EC]/50 p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#072E1B]">
                      Lot yang dipilih: Grade {lotGrade} · {lotGradeMeta.label}
                    </span>
                    <span className="font-mono font-bold text-[#014F2F] tabular-nums">
                      {numericQty} kg
                    </span>
                  </div>
                  <p className="text-[11px] text-[#4A6857]">{lotGradeMeta.shortCondition}.</p>
                </div>

                <p className="font-medium text-[#072E1B]">
                  Apakah Anda tetap ingin melanjutkan pembelian lot Grade {lotGrade} ini?
                </p>
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 border-t border-[#DCECE0] bg-[#FEFEFE] px-5 py-3.5">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setShowMismatchModal(false)}
                  className="inline-flex h-10 items-center justify-center rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] px-4 text-xs font-semibold text-[#355242] hover:bg-[#EBF4EC]/70 hover:text-[#072E1B] transition-colors cursor-pointer"
                >
                  Tidak, Batalkan
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={executeOrderSubmission}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#014F2F] px-4 text-xs font-semibold text-[#FEFEFE] hover:bg-[#072E1B] transition-colors cursor-pointer"
                >
                  <span>Ya, Tetap Beli</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
