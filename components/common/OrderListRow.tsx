/**
 * @file OrderListRow Component - Compact, scannable order summary row for /sintas/pesanan with role-aware next-action badge and Detail Pesanan link.
 */

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Clock, Package } from "lucide-react";
import type { OrderCardViewModel } from "@/components/common/OrderCard";
import { OrderStatusBadge } from "@/components/common/OrderStatusBadge";
import { GradeBadge } from "@/components/ui/GradeBadge";
import { APP_ROUTES } from "@/constants/routes";
import { formatRupiah, formatWibDateTime } from "@/lib/format";

function getActionNeededLabel(item: OrderCardViewModel): string | null {
  if (item.isFarmer && item.status === "pending_farmer") {
    return "Perlu Kirim Foto Terbaru";
  }
  if (
    item.isFarmer &&
    item.status === "pending_payment" &&
    item.paymentProof?.status === "pending"
  ) {
    return "Perlu Verifikasi Bukti TF";
  }
  if (item.isBuyer && item.status === "awaiting_buyer_photo_confirm") {
    return "Perlu Tinjau Foto";
  }
  if (item.isBuyer && item.status === "pending_payment") {
    if (item.paymentProof?.status === "pending") {
      return "Pembayaran Pending";
    }
    if (item.paymentProof?.status === "failed") {
      return "Upload Ulang Bukti TF";
    }
    return "Perlu Bayar & Upload TF";
  }
  if (item.isBuyer && item.status === "paid") {
    return "Perlu Inspeksi Barang";
  }
  return null;
}

export function OrderListRow({ item }: { readonly item: OrderCardViewModel }) {
  const actionNeeded = getActionNeededLabel(item);

  return (
    <article className="rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] p-4 sm:p-5 hover:border-[#014F2F]/55 hover:bg-[#EBF4EC]/20 transition-colors">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="relative size-15 sm:size-16 shrink-0 overflow-hidden rounded-xl border border-[#C4DEC9] bg-[#EBF4EC] flex items-center justify-center">
            {item.lotPrimaryPhotoUrl ? (
              <Image
                src={item.lotPrimaryPhotoUrl}
                alt={item.commodityName}
                fill
                sizes="64px"
                className="object-cover"
              />
            ) : (
              <Package size={20} className="text-[#4A6857]" aria-hidden="true" />
            )}
          </div>

          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-[#014F2F]">{item.orderCode}</span>
              <OrderStatusBadge
                status={item.status}
                deliveryMethod={item.deliveryMethod}
                size="sm"
              />
              {actionNeeded ? (
                <span className="inline-flex items-center rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-800">
                  {actionNeeded}
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-bold text-[#072E1B] truncate">
                {item.commodityName}
                {item.variety ? (
                  <span className="font-normal text-[#567564]"> · {item.variety}</span>
                ) : null}
              </h2>
              {item.lotGrade ? <GradeBadge grade={item.lotGrade} size="sm" /> : null}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#355242]">
              <span>
                {item.counterparty.roleLabel}:{" "}
                <strong className="text-[#072E1B]">{item.counterparty.fullName}</strong>
              </span>
              <span className="text-[#C4DEC9]" aria-hidden="true">
                |
              </span>
              <span className="font-mono tabular-nums font-semibold">{item.quantityKg} kg</span>
              <span className="text-[#C4DEC9]" aria-hidden="true">
                |
              </span>
              <span className="font-semibold text-[#014F2F]">
                {item.deliveryMethod === "farmer_delivery" ? "Diantar Petani" : "Ambil Sendiri"}
              </span>
              <span className="text-[#C4DEC9]" aria-hidden="true">
                |
              </span>
              <span className="inline-flex items-center gap-1 text-[#567564]">
                <Clock size={11} aria-hidden="true" />
                <span>{formatWibDateTime(item.createdAt)}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-4 pt-3 sm:pt-0 border-t sm:border-t-0 border-[#EBF4EC] shrink-0">
          <div className="sm:text-right">
            <p className="text-[11px] text-[#567564]">Total Pesanan</p>
            <p className="font-mono text-base font-bold text-[#072E1B] tabular-nums">
              {formatRupiah(item.totalAmount)}
            </p>
          </div>

          <Link
            href={APP_ROUTES.ORDER_DETAIL(item.id)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#014F2F] px-3.5 py-2 text-xs font-semibold text-[#FEFEFE] hover:bg-[#072E1B] transition-colors shrink-0"
          >
            <span>Detail Pesanan</span>
            <ArrowRight size={14} className="text-[#8FD16A]" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
