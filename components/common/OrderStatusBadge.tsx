/**
 * @file OrderStatusBadge Component - Canonical Indonesian labels, semantic icons, and high-contrast SINTAS status tokens for all OrderStatus values.
 */

import {
  Ban,
  Camera,
  CircleCheck,
  CircleX,
  Clock,
  CreditCard,
  Truck,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { WithClassName } from "@/types/common";
import type { DeliveryMethod, OrderStatus } from "@/types/domain";

export interface OrderStatusMeta {
  readonly label: string;
  readonly shortHint: string;
  readonly badgeClass: string;
  readonly icon: LucideIcon;
  readonly stepIndex: 1 | 2 | 3 | 4 | 5;
}

export const ORDER_STATUS_META = {
  pending_farmer: {
    label: "Menunggu Foto & Konfirmasi Petani",
    shortHint: "Stok dikunci, petani perlu mengirim foto kondisi sayur terbaru",
    badgeClass: "border-[#D48C2A]/45 bg-[#FDF8EE] text-[#7A4B10]",
    icon: Clock,
    stepIndex: 1,
  },
  awaiting_buyer_photo_confirm: {
    label: "Tinjau Foto Terbaru",
    shortHint: "Petani sudah mengirim foto terbaru, pembeli konfirmasi lanjut atau batal",
    badgeClass: "border-sky-300 bg-sky-50 text-sky-900",
    icon: Camera,
    stepIndex: 2,
  },
  pending_payment: {
    label: "Menunggu Pembayaran",
    shortHint: "Foto terbaru disetujui, selesaikan pembayaran",
    badgeClass: "border-[#0B6B3A]/35 bg-[#EBF4EC] text-[#014F2F]",
    icon: CreditCard,
    stepIndex: 3,
  },
  paid: {
    label: "Siap Serah Terima & Inspeksi",
    shortHint: "Pembayaran terverifikasi, koordinasikan pengambilan",
    badgeClass: "border-[#014F2F] bg-[#014F2F] text-[#FEFEFE]",
    icon: Truck,
    stepIndex: 4,
  },
  accepted: {
    label: "Diterima Sesuai Grade",
    shortHint: "Inspeksi serah terima disetujui pembeli",
    badgeClass: "border-[#65AF3E]/50 bg-[#EBF4EC] text-[#014F2F]",
    icon: CircleCheck,
    stepIndex: 5,
  },
  rejected: {
    label: "Ditolak Saat Inspeksi",
    shortHint: "Disertai bukti foto untuk evaluasi & penyaluran ulang",
    badgeClass: "border-red-300 bg-red-50 text-red-900",
    icon: CircleX,
    stepIndex: 5,
  },
  cancelled: {
    label: "Dibatalkan",
    shortHint: "Stok telah dikembalikan ke lot panen",
    badgeClass: "border-[#C4DEC9] bg-[#F3F5F3] text-[#567564]",
    icon: Ban,
    stepIndex: 1,
  },
} as const satisfies Record<OrderStatus, OrderStatusMeta>;

export interface OrderStatusBadgeProps extends WithClassName {
  readonly status: OrderStatus;
  readonly deliveryMethod?: DeliveryMethod;
  readonly size?: "sm" | "md";
}

export function OrderStatusBadge({
  status,
  deliveryMethod = "pickup",
  size = "md",
  className,
}: OrderStatusBadgeProps) {
  const meta = ORDER_STATUS_META[status];
  const Icon = meta.icon;
  const resolvedLabel =
    status === "paid"
      ? deliveryMethod === "farmer_delivery"
        ? "Sedang Diantar Petani"
        : "Siap Diambil di Lapak"
      : meta.label;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border font-semibold whitespace-nowrap",
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs",
        meta.badgeClass,
        className,
      )}
    >
      <Icon size={size === "sm" ? 12 : 13} aria-hidden="true" />
      <span>{resolvedLabel}</span>
    </span>
  );
}
