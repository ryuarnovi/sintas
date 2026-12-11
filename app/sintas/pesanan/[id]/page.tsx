/**
 * @file Order Detail Page (/sintas/pesanan/[id]) - Full single-order workspace showing 5-step progress, freshness photo verification, Manual Pilot QRIS payment, pickup map, and photo-backed inspection.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { OrderCard } from "@/components/common/OrderCard";
import { AppPageSkeleton } from "@/components/feedback/PageSkeletons";
import { APP_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";
import { BUYER_SEGMENT_MAP } from "@/constants/segments";
import { fetchOrderDetailForViewer } from "@/lib/queries/orders";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { BuyerSegmentId } from "@/types/domain";

export const metadata: Metadata = {
  title: "Detail Pesanan — SINTAS",
  description:
    "Tinjau foto kondisi terbaru sayur, selesaikan pembayaran Manual Pilot atau gateway, dan konfirmasi serah terima pesanan.",
};

interface OrderDetailPageProps {
  readonly params: Promise<{ readonly id: string }>;
}

function isBuyerSegmentId(value: string | null): value is BuyerSegmentId {
  return value !== null && value in BUYER_SEGMENT_MAP;
}

async function OrderDetailContent({ params }: OrderDetailPageProps) {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`${PUBLIC_ROUTES.LOGIN}?next=${encodeURIComponent(APP_ROUTES.ORDER_DETAIL(id))}`);
  }

  const { data: viewerProfile } = await supabase
    .from("profiles")
    .select("id, role, buyer_segment")
    .eq("id", user.id)
    .single();

  if (!viewerProfile) {
    redirect(PUBLIC_ROUTES.LOGIN);
  }

  const viewerBuyerSegment = isBuyerSegmentId(viewerProfile.buyer_segment)
    ? viewerProfile.buyer_segment
    : null;

  const order = await fetchOrderDetailForViewer(id, {
    userId: user.id,
    viewerRole: viewerProfile.role,
    viewerBuyerSegment,
  });

  if (!order) {
    notFound();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={APP_ROUTES.ORDERS}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#355242] hover:text-[#014F2F] transition-colors"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Kembali ke Daftar Pesanan</span>
        </Link>
      </div>

      <OrderCard item={order} />
    </div>
  );
}

export default function OrderDetailPage({ params }: OrderDetailPageProps) {
  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
      <Suspense fallback={<AppPageSkeleton />}>
        <OrderDetailContent params={params} />
      </Suspense>
    </div>
  );
}
