/**
 * @file OrderCard Component - Full handover ledger card for Buyers, Farmers, and Admins supporting payment, protected contact reveal, on-demand SellerMiniMap, and photo-backed inspection.
 */

"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  ArrowUpRight,
  BadgeCheck,
  Ban,
  ClipboardCheck,
  Clock,
  CornerRightDown,
  CreditCard,
  ExternalLink,
  Loader2,
  Lock,
  MapPin,
  Phone,
} from "lucide-react";
import { toast } from "sonner";
import { cancelOrder, initiateOrderPayment } from "@/actions/orders";
import { OrderProgressStepper } from "@/components/common/OrderProgressStepper";
import {
  ORDER_STATUS_META,
  OrderStatusBadge,
} from "@/components/common/OrderStatusBadge";
import { BuyerFreshnessReviewPanel } from "@/components/forms/BuyerFreshnessReviewPanel";
import { FarmerFreshnessPhotoForm } from "@/components/forms/FarmerFreshnessPhotoForm";
import { FarmerPaymentVerifyPanel } from "@/components/forms/FarmerPaymentVerifyPanel";
import { InspectionForm } from "@/components/forms/InspectionForm";
import {
  ManualPilotPaymentPanel,
  type FarmerPayoutInfo,
} from "@/components/forms/ManualPilotPaymentPanel";
import { SellerMiniMap } from "@/components/map/SellerMiniMap";
import { Button } from "@/components/ui/Button";
import { GradeBadge } from "@/components/ui/GradeBadge";
import { APP_ROUTES } from "@/constants/routes";
import { formatRupiah, formatWibDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type {
  BuyerSegmentId,
  DeliveryMethod,
  Grade,
  InspectionDecision,
  OrderStatus,
  PaymentStatus,
  UserRole,
} from "@/types/domain";
import type { GeoCoordinates } from "@/types/map";

export interface OrderCounterpartySummary {
  readonly fullName: string;
  readonly affiliation: string | null;
  readonly isVerified: boolean;
  readonly roleLabel: string;
}

export interface OrderContactInfo {
  readonly phone: string | null;
  readonly whatsappNumber: string | null;
  readonly notes: string | null;
}

export interface OrderPickupLocationInfo {
  readonly coordinates: GeoCoordinates;
  readonly sellerName: string;
  readonly locationLabel: string;
  readonly regency: string;
  readonly district: string | null;
  readonly grade: Grade;
}

export interface OrderInspectionSummary {
  readonly decision: InspectionDecision;
  readonly reasonLabel: string | null;
  readonly notes: string | null;
  readonly signedPhotoUrls: readonly string[];
  readonly createdAt: string;
}

export interface OrderPaymentProofSummary {
  readonly id: string;
  readonly status: PaymentStatus;
  readonly reference: string;
  readonly signedPhotoUrl: string | null;
  readonly note: string | null;
  readonly uploadedAt: string | null;
}

export interface OrderFreshnessPhotoSummary {
  readonly signedPhotoUrl: string | null;
  readonly note: string | null;
  readonly uploadedAt: string | null;
  readonly buyerConfirmedAt: string | null;
  readonly buyerRejectReason: string | null;
}

export interface OrderCardViewModel {
  readonly id: string;
  readonly orderCode: string;
  readonly lotId: string;
  readonly lotCode: string;
  readonly lotPrimaryPhotoUrl: string | null;
  readonly commodityName: string;
  readonly variety: string | null;
  readonly lotGrade: Grade | null;
  readonly quantityKg: number;
  readonly unitPricePerKg: number;
  readonly subtotalAmount: number;
  readonly deliveryMethod: DeliveryMethod;
  readonly deliveryAddress: string | null;
  readonly deliveryDistanceKm: number | null;
  readonly deliveryFeeEstimated: number;
  readonly deliveryFeeFinal: number;
  readonly totalAmount: number;
  readonly buyerNote: string | null;
  readonly status: OrderStatus;
  readonly paymentDueAt: string | null;
  readonly confirmedAt: string | null;
  readonly paidAt: string | null;
  readonly completedAt: string | null;
  readonly createdAt: string;
  readonly viewerRole: UserRole;
  readonly viewerBuyerSegment: BuyerSegmentId | null;
  readonly isBuyer: boolean;
  readonly isFarmer: boolean;
  readonly contactUnlocked: boolean;
  readonly paymentGatewayEnabled: boolean;
  readonly counterparty: OrderCounterpartySummary;
  readonly contact: OrderContactInfo | null;
  readonly farmerPayout: FarmerPayoutInfo | null;
  readonly freshnessPhoto: OrderFreshnessPhotoSummary | null;
  readonly paymentProof: OrderPaymentProofSummary | null;
  readonly pickupLocation: OrderPickupLocationInfo | null;
  readonly inspection: OrderInspectionSummary | null;
}

function normalizeWhatsappHref(rawNumber: string): string {
  const digits = rawNumber.replace(/[^\d]/g, "");
  const normalized = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  return `https://wa.me/${normalized}`;
}

export interface OrderCardProps {
  readonly item: OrderCardViewModel;
  readonly defaultShowMap?: boolean;
}

export function OrderCard({ item, defaultShowMap = false }: OrderCardProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showInspectionForm, setShowInspectionForm] = useState<boolean>(false);
  const [showMiniMap, setShowMiniMap] = useState<boolean>(defaultShowMap);

  const statusMeta = ORDER_STATUS_META[item.status];
  const canBuyerCancel =
    item.isBuyer &&
    (item.status === "pending_farmer" || item.status === "pending_payment");
  const canBuyerPay = item.isBuyer && item.status === "pending_payment";
  const canBuyerInspect =
    item.isBuyer && item.status === "paid" && item.inspection === null;

  function handleInitiatePayment(): void {
    startTransition(async () => {
      const result = await initiateOrderPayment(item.id);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      if (result.data.paymentUrl) {
        toast.success("Mengalihkan ke halaman pembayaran...");
        window.location.assign(result.data.paymentUrl);
        return;
      }

      if (result.data.immediatePaid) {
        toast.success(
          "Pembayaran mode pilot terverifikasi. Pesanan siap masuk tahap serah terima!",
        );
        router.refresh();
      }
    });
  }

  function handleCancelOrder(): void {
    startTransition(async () => {
      const result = await cancelOrder({ orderId: item.id });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      toast.success(`Pesanan ${item.orderCode} dibatalkan dan stok dikembalikan ke lot.`);
      router.refresh();
    });
  }

  return (
    <article className="rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] overflow-hidden shadow-soft">
      {/* Top Identification & Financial Strip */}
      <div className="px-4 sm:px-6 py-4 bg-[#EBF4EC]/55 border-b border-[#C4DEC9] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-xs font-bold text-[#014F2F] rounded-md border border-[#C4DEC9] bg-[#FEFEFE] px-2.5 py-1">
            {item.orderCode}
          </span>
          <OrderStatusBadge status={item.status} deliveryMethod={item.deliveryMethod} />
          {item.lotGrade ? <GradeBadge grade={item.lotGrade} size="sm" /> : null}
          <span className="font-mono text-[11px] text-[#567564] tabular-nums">
            Dibuat {formatWibDateTime(item.createdAt)}
          </span>
        </div>

        <div className="text-left sm:text-right">
          <p className="text-[11px] text-[#567564]">Nilai Transaksi</p>
          <p className="font-mono text-lg sm:text-xl font-bold text-[#014F2F] tabular-nums">
            {formatRupiah(item.totalAmount)}
          </p>
        </div>
      </div>

      {/* Main Content Body */}
      <div className="p-4 sm:p-6 space-y-5">
        {/* Top Full-Width Connected Circular Progress Bar */}
        <OrderProgressStepper
          status={item.status}
          deliveryMethod={item.deliveryMethod}
          paymentStatus={item.paymentProof?.status ?? null}
        />

        {/* Commodity & Delivery Summary */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <Link
              href={APP_ROUTES.LOT_DETAIL(item.lotId)}
              className="group inline-flex items-center gap-1.5 font-display text-lg sm:text-xl font-bold text-[#072E1B] hover:text-[#014F2F]"
            >
              <span>
                {item.commodityName}
                {item.variety ? (
                  <span className="font-normal text-[#567564]"> · {item.variety}</span>
                ) : null}
              </span>
              <ArrowUpRight
                size={16}
                className="text-[#567564] group-hover:text-[#014F2F]"
                aria-hidden="true"
              />
            </Link>
            <span className="font-mono text-xs text-[#567564]">{item.lotCode}</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-[#355242]">
            <span>
              Jumlah:{" "}
              <strong className="font-mono text-[#072E1B] tabular-nums">
                {item.quantityKg} kg
              </strong>
            </span>
            <span className="text-[#C4DEC9]" aria-hidden="true">
              |
            </span>
            <span>
              Harga satuan:{" "}
              <strong className="font-mono text-[#072E1B] tabular-nums">
                {formatRupiah(item.unitPricePerKg)}/kg
              </strong>
            </span>
            <span className="text-[#C4DEC9]" aria-hidden="true">
              |
            </span>
            <span>
              Pengiriman:{" "}
              <strong className="text-[#014F2F]">
                {item.deliveryMethod === "farmer_delivery"
                  ? `Diantar Petani (${formatRupiah(item.deliveryFeeFinal)})`
                  : "Ambil Sendiri (Rp0)"}
              </strong>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {item.deliveryMethod === "farmer_delivery" && item.deliveryAddress ? (
              <p className="rounded-xl border border-[#C4DEC9]/80 bg-[#F7FAF7] px-3 py-2 text-xs text-[#355242]">
                <span className="font-semibold text-[#072E1B]">Alamat pengantaran:</span>{" "}
                {item.deliveryAddress}
                {item.deliveryDistanceKm !== null ? ` (~${item.deliveryDistanceKm} km)` : ""}
              </p>
            ) : null}

            {item.buyerNote ? (
              <p className="rounded-xl border border-[#C4DEC9]/80 bg-[#EBF4EC]/35 px-3 py-2 text-xs text-[#355242]">
                <span className="font-semibold text-[#072E1B]">Catatan pembeli:</span>{" "}
                {item.buyerNote}
              </p>
            ) : null}
          </div>
        </div>

        {/* Counterparty Identity, Protected Contact (profile_contacts), & Map Toggle */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-7 rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] p-4 flex flex-col justify-between gap-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-0.5">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#567564]">
                  {item.counterparty.roleLabel}
                </p>
                <div className="flex items-center gap-1.5">
                  <span className="font-display text-sm sm:text-base font-bold text-[#072E1B]">
                    {item.counterparty.fullName}
                  </span>
                  {item.counterparty.isVerified ? (
                    <BadgeCheck
                      size={15}
                      className="text-[#65AF3E] shrink-0"
                      aria-label="Akun terverifikasi"
                    />
                  ) : null}
                </div>
                {item.counterparty.affiliation ? (
                  <p className="text-xs text-[#355242]">{item.counterparty.affiliation}</p>
                ) : null}
              </div>

              {item.pickupLocation ? (
                <button
                  type="button"
                  onClick={() => setShowMiniMap((prev) => !prev)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors",
                    showMiniMap
                      ? "border-[#014F2F] bg-[#014F2F] text-[#FEFEFE]"
                      : "border-[#C4DEC9] bg-[#EBF4EC]/60 text-[#014F2F] hover:bg-[#EBF4EC]",
                  )}
                >
                  <MapPin size={13} aria-hidden="true" />
                  <span>{showMiniMap ? "Sembunyikan Peta" : "Peta Titik Ambil"}</span>
                </button>
              ) : null}
            </div>

            {/* Protected Contact Reveal */}
            {item.contactUnlocked ? (
              <div className="rounded-lg border border-[#C4DEC9]/80 bg-[#EBF4EC]/45 p-3 space-y-2 text-xs">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#014F2F]">
                  Kontak Koordinasi Serah Terima
                </p>

                {item.contact && (item.contact.phone || item.contact.whatsappNumber) ? (
                  <div className="flex flex-wrap items-center gap-2">
                    {item.contact.phone ? (
                      <a
                        href={`tel:${item.contact.phone}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#C4DEC9] bg-[#FEFEFE] px-2.5 py-1.5 font-mono text-xs font-semibold text-[#072E1B] hover:border-[#014F2F]"
                      >
                        <Phone size={12} className="text-[#014F2F]" aria-hidden="true" />
                        <span>{item.contact.phone}</span>
                      </a>
                    ) : null}

                    {item.contact.whatsappNumber ? (
                      <a
                        href={normalizeWhatsappHref(item.contact.whatsappNumber)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#014F2F] px-2.5 py-1.5 text-xs font-semibold text-[#FEFEFE] hover:bg-[#072E1B]"
                      >
                        <span>Hubungi Koordinator ({item.contact.whatsappNumber})</span>
                        <ExternalLink size={11} aria-hidden="true" />
                      </a>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-[#567564]">
                    Lawan transaksi belum menambahkan nomor telepon di halaman Profil.
                  </p>
                )}

                {item.contact?.notes ? (
                  <p className="text-[11px] text-[#355242]">
                    Arahan lokasi: {item.contact.notes}
                  </p>
                ) : null}
              </div>
            ) : (
              <div className="rounded-lg border border-[#C4DEC9]/70 bg-[#F7FAF7] px-3 py-2.5 flex items-center gap-2 text-xs text-[#567564]">
                <Lock size={13} className="shrink-0 text-[#567564]" aria-hidden="true" />
                <span>
                  Nomor kontak pribadi terlindungi dan terbuka otomatis setelah petani
                  mengonfirmasi pesanan.
                </span>
              </div>
            )}
          </div>

          {/* Action Panel per Role & State */}
          <div className="lg:col-span-5 rounded-xl border border-[#C4DEC9] bg-[#EBF4EC]/35 p-4 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#355242]">
                Tindakan Berikutnya
              </p>

              {item.isFarmer && item.status === "pending_farmer" ? (
                <p className="text-xs text-[#355242]">
                  Unggah foto kondisi sayur terbaru di panel bawah agar pembeli dapat meninjau
                  kesegaran sebelum membayar.
                </p>
              ) : item.isBuyer && item.status === "pending_farmer" ? (
                <p className="text-xs text-[#355242]">
                  Menunggu petani mengirim foto kondisi sayur terbaru saat ini sebelum Anda
                  memutuskan lanjut atau batal.
                </p>
              ) : item.isBuyer && item.status === "awaiting_buyer_photo_confirm" ? (
                <p className="text-xs text-[#355242]">
                  Petani telah mengirim foto terbaru. Bandingkan dengan foto awal di bawah lalu
                  pilih Lanjut ke Pembayaran atau Batalkan.
                </p>
              ) : item.isFarmer && item.status === "awaiting_buyer_photo_confirm" ? (
                <p className="text-xs text-[#355242]">
                  Foto terbaru sudah terkirim. Menunggu pembeli meninjau dan mengonfirmasi untuk
                  melanjutkan ke pembayaran.
                </p>
              ) : canBuyerPay ? (
                <div className="space-y-1">
                  <p className="text-xs text-[#355242]">
                    Petani telah menyetujui pesanan Anda. Selesaikan pembayaran untuk membuka
                    jadwal serah terima.
                  </p>
                  {item.paymentDueAt ? (
                    <p className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#B87314]">
                      <Clock size={12} aria-hidden="true" />
                      <span>Batas bayar: {formatWibDateTime(item.paymentDueAt)}</span>
                    </p>
                  ) : null}
                </div>
              ) : canBuyerInspect ? (
                <p className="text-xs text-[#355242]">
                  {item.deliveryMethod === "farmer_delivery"
                    ? "Sayur sedang dalam pengantaran oleh petani ke alamat Anda. Setelah tiba, periksa fisik sayur lalu kirim konfirmasi Terima atau Tolak berfoto."
                    : "Sayur siap diambil di lokasi penjual. Setelah diambil, periksa fisik sayur lalu kirim konfirmasi Terima atau Tolak berfoto."}
                </p>
              ) : item.isFarmer && item.status === "paid" ? (
                <p className="text-xs text-[#355242]">
                  {item.deliveryMethod === "farmer_delivery"
                    ? "Pembayaran terverifikasi lunas. Segera antar sayur ke alamat pembeli dan tunggu konfirmasi inspeksi saat barang tiba."
                    : "Pembayaran terverifikasi lunas. Siapkan lot panen untuk diambil pembeli di lokasi Anda dan tunggu hasil inspeksi fisik."}
                </p>
              ) : item.isFarmer && item.status === "rejected" ? (
                <p className="text-xs text-[#355242]">
                  Stok pesanan ini telah dikembalikan ke lot. Anda dapat menurunkan grade lot satu
                  tingkat agar langsung terserap pembeli segmen berikutnya.
                </p>
              ) : (
                <p className="text-xs text-[#567564]">{statusMeta.shortHint}.</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canBuyerPay && item.paymentGatewayEnabled ? (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={isPending}
                  onClick={handleInitiatePayment}
                  leadingIcon={
                    isPending ? (
                      <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <CreditCard size={14} aria-hidden="true" />
                    )
                  }
                >
                  {isPending ? "Memproses..." : "Bayar Sekarang"}
                </Button>
              ) : null}

              {canBuyerInspect ? (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={isPending}
                  onClick={() => setShowInspectionForm((prev) => !prev)}
                  leadingIcon={<ClipboardCheck size={15} aria-hidden="true" />}
                >
                  {showInspectionForm ? "Tutup Form Inspeksi" : "Inspeksi Terima / Tolak"}
                </Button>
              ) : null}

              {canBuyerCancel ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isPending}
                  onClick={handleCancelOrder}
                  leadingIcon={<Ban size={14} aria-hidden="true" />}
                >
                  Batalkan
                </Button>
              ) : null}

              {item.isFarmer && item.status === "rejected" ? (
                <Link
                  href={APP_ROUTES.MY_LOTS}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#014F2F] px-3.5 py-2 text-xs font-semibold text-[#FEFEFE] hover:bg-[#072E1B] transition-colors"
                >
                  <CornerRightDown size={14} aria-hidden="true" />
                  <span>Turunkan Grade & Tayangkan Ulang</span>
                </Link>
              ) : null}
            </div>
          </div>
        </div>

        {/* Farmer Freshness Photo Upload Form (Step 1) */}
        {item.isFarmer && item.status === "pending_farmer" ? (
          <FarmerFreshnessPhotoForm
            orderId={item.id}
            orderCode={item.orderCode}
            deliveryMethod={item.deliveryMethod}
            deliveryAddress={item.deliveryAddress}
            deliveryDistanceKm={item.deliveryDistanceKm}
            subtotalAmount={item.subtotalAmount}
            deliveryFeeEstimated={item.deliveryFeeEstimated}
          />
        ) : null}

        {/* Buyer Freshness Photo Side-by-Side Review (Step 2) */}
        {item.isBuyer && item.status === "awaiting_buyer_photo_confirm" ? (
          <BuyerFreshnessReviewPanel
            orderId={item.id}
            orderCode={item.orderCode}
            lotGrade={item.lotGrade}
            deliveryMethod={item.deliveryMethod}
            deliveryAddress={item.deliveryAddress}
            subtotalAmount={item.subtotalAmount}
            deliveryFeeFinal={item.deliveryFeeFinal}
            totalAmount={item.totalAmount}
            initialLotPhotoUrl={item.lotPrimaryPhotoUrl}
            latestPhotoUrl={item.freshnessPhoto?.signedPhotoUrl ?? null}
            farmerNote={item.freshnessPhoto?.note ?? null}
            uploadedAt={item.freshnessPhoto?.uploadedAt ?? null}
          />
        ) : null}

        {/* Archived Freshness Photo Record (for subsequent steps or cancelled with reason) */}
        {item.freshnessPhoto &&
        !(item.isBuyer && item.status === "awaiting_buyer_photo_confirm") ? (
          <div className="rounded-xl border border-[#C4DEC9] bg-[#F7FAF7] p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {item.freshnessPhoto.signedPhotoUrl ? (
                <a
                  href={item.freshnessPhoto.signedPhotoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="relative size-14 shrink-0 overflow-hidden rounded-lg border border-[#C4DEC9] bg-[#FEFEFE] hover:border-[#014F2F] transition-colors"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.freshnessPhoto.signedPhotoUrl}
                    alt={`Foto kondisi terbaru ${item.orderCode}`}
                    className="h-full w-full object-cover"
                  />
                </a>
              ) : null}
              <div className="space-y-0.5 min-w-0">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#014F2F]">
                  Foto Kondisi Terbaru dari Petani
                </p>
                {item.freshnessPhoto.uploadedAt ? (
                  <p className="text-[11px] text-[#567564]">
                    Dikirim {formatWibDateTime(item.freshnessPhoto.uploadedAt)}
                  </p>
                ) : null}
                {item.freshnessPhoto.note ? (
                  <p className="text-xs text-[#355242] truncate">{item.freshnessPhoto.note}</p>
                ) : null}
                {item.freshnessPhoto.buyerRejectReason ? (
                  <p className="text-xs font-medium text-red-700">
                    Alasan pembatalan pembeli: {item.freshnessPhoto.buyerRejectReason}
                  </p>
                ) : null}
              </div>
            </div>

            {item.freshnessPhoto.signedPhotoUrl ? (
              <a
                href={item.freshnessPhoto.signedPhotoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-[#C4DEC9] bg-[#FEFEFE] px-2.5 py-1.5 text-[11px] font-semibold text-[#014F2F] hover:bg-[#EBF4EC] transition-colors shrink-0"
              >
                <span>Lihat Foto Terbaru</span>
                <ExternalLink size={12} aria-hidden="true" />
              </a>
            ) : null}
          </div>
        ) : null}

        {/* Farmer Verification Panel When Transfer Proof Is Pending */}
        {item.isFarmer &&
        item.status === "pending_payment" &&
        item.paymentProof?.status === "pending" ? (
          <FarmerPaymentVerifyPanel
            orderId={item.id}
            orderCode={item.orderCode}
            paymentId={item.paymentProof.id}
            reference={item.paymentProof.reference}
            totalAmount={item.totalAmount}
            signedPhotoUrl={item.paymentProof.signedPhotoUrl}
            buyerNote={item.paymentProof.note}
            uploadedAt={item.paymentProof.uploadedAt}
          />
        ) : null}

        {/* Manual Pilot Payment Panel (Bank Account + QRIS + Upload Transfer Proof) */}
        {canBuyerPay &&
        !item.paymentGatewayEnabled &&
        item.paymentProof?.status !== "pending" ? (
          <div className="space-y-3">
            {item.paymentProof?.status === "failed" ? (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900 space-y-1"
              >
                <p className="font-bold">Bukti transfer sebelumnya ditolak petani</p>
                {item.paymentProof.note ? <p>Alasan: {item.paymentProof.note}</p> : null}
                <p className="text-red-700">
                  Silakan unggah ulang foto/screenshot bukti transfer yang valid di bawah ini.
                </p>
              </div>
            ) : null}
            <ManualPilotPaymentPanel
              orderId={item.id}
              orderCode={item.orderCode}
              totalAmount={item.totalAmount}
              farmerPayout={item.farmerPayout}
            />
          </div>
        ) : null}

        {/* Uploaded Transfer Proof Evidence (Status Badge: Pending / Terverifikasi / Ditolak) */}
        {item.paymentProof &&
        !(
          item.isFarmer &&
          item.status === "pending_payment" &&
          item.paymentProof.status === "pending"
        ) ? (
          <div
            className={cn(
              "rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3",
              item.paymentProof.status === "pending"
                ? "border-amber-300 bg-amber-50/70"
                : item.paymentProof.status === "failed"
                  ? "border-red-200 bg-red-50/60"
                  : "border-[#C4DEC9] bg-[#EBF4EC]/40",
            )}
          >
            <div className="flex items-center gap-3 min-w-0">
              {item.paymentProof.signedPhotoUrl ? (
                <a
                  href={item.paymentProof.signedPhotoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="relative size-14 shrink-0 overflow-hidden rounded-lg border border-[#C4DEC9] bg-[#FEFEFE] hover:border-[#014F2F] transition-colors"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.paymentProof.signedPhotoUrl}
                    alt={`Bukti transfer ${item.orderCode}`}
                    className="h-full w-full object-cover"
                  />
                </a>
              ) : null}

              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#014F2F]">
                    Bukti Transfer · {item.paymentProof.reference}
                  </p>
                  {item.paymentProof.status === "pending" ? (
                    <span className="inline-flex items-center rounded-md border border-amber-300 bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-900">
                      Pending · Menunggu Verifikasi Petani
                    </span>
                  ) : item.paymentProof.status === "paid" ? (
                    <span className="inline-flex items-center rounded-md border border-[#65AF3E]/50 bg-[#EBF4EC] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#014F2F]">
                      Terverifikasi Lunas
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-md border border-red-300 bg-red-100 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-red-800">
                      Ditolak Petani
                    </span>
                  )}
                </div>
                {item.paymentProof.uploadedAt ? (
                  <p className="text-[11px] text-[#567564]">
                    Diunggah {formatWibDateTime(item.paymentProof.uploadedAt)}
                  </p>
                ) : null}
                {item.paymentProof.note ? (
                  <p className="text-xs text-[#355242] truncate">{item.paymentProof.note}</p>
                ) : null}
              </div>
            </div>

            {item.paymentProof.signedPhotoUrl ? (
              <a
                href={item.paymentProof.signedPhotoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-[#C4DEC9] bg-[#FEFEFE] px-2.5 py-1.5 text-[11px] font-semibold text-[#014F2F] hover:bg-[#EBF4EC] transition-colors shrink-0"
              >
                <span>Lihat Bukti TF</span>
                <ExternalLink size={12} aria-hidden="true" />
              </a>
            ) : null}
          </div>
        ) : null}

        {/* On-Demand SellerMiniMap for Pickup Navigation */}
        {showMiniMap && item.pickupLocation ? (
          <SellerMiniMap
            coordinates={item.pickupLocation.coordinates}
            sellerName={item.pickupLocation.sellerName}
            locationLabel={item.pickupLocation.locationLabel}
            regency={item.pickupLocation.regency}
            district={item.pickupLocation.district}
            grade={item.pickupLocation.grade}
            className="rounded-2xl border-[#C4DEC9]"
          />
        ) : null}

        {/* Inline Buyer Handover Inspection Form */}
        {showInspectionForm && canBuyerInspect ? (
          <InspectionForm
            orderId={item.id}
            orderCode={item.orderCode}
            commodityName={item.commodityName}
            lotGrade={item.lotGrade}
            buyerSegment={item.viewerBuyerSegment}
            onCancel={() => setShowInspectionForm(false)}
            onSuccess={() => setShowInspectionForm(false)}
          />
        ) : null}

        {/* Completed Inspection Evidence Record (Signed URLs from Private Bucket) */}
        {item.inspection ? (
          <div
            className={cn(
              "rounded-xl border p-4 space-y-3",
              item.inspection.decision === "rejected"
                ? "border-red-200 bg-red-50/60"
                : "border-[#65AF3E]/45 bg-[#EBF4EC]/55",
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#072E1B]">
                Berita Acara Inspeksi ·{" "}
                {item.inspection.decision === "accepted"
                  ? "Diterima Pembeli"
                  : "Ditolak Pembeli"}
              </p>
              <span className="font-mono text-[11px] text-[#567564] tabular-nums">
                {formatWibDateTime(item.inspection.createdAt)}
              </span>
            </div>

            {item.inspection.reasonLabel ? (
              <p className="text-xs font-semibold text-red-900">
                Alasan penolakan: {item.inspection.reasonLabel}
              </p>
            ) : null}

            {item.inspection.notes ? (
              <p className="text-xs text-[#355242]">{item.inspection.notes}</p>
            ) : null}

            {item.inspection.signedPhotoUrls.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {item.inspection.signedPhotoUrls.map((signedUrl, idx) => (
                  <a
                    key={`${item.id}-evidence-${idx}`}
                    href={signedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="relative size-20 rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] overflow-hidden hover:ring-2 hover:ring-[#014F2F]"
                  >
                    <Image
                      src={signedUrl}
                      alt={`Bukti foto inspeksi ${idx + 1} pesanan ${item.orderCode}`}
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  </a>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}
