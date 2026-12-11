/**
 * @file Orders List Page (/sintas/pesanan) - Compact, scannable order directory for Buyers, Farmers, and Admins with direct links to /sintas/pesanan/[id].
 */

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ClipboardList, Map as MapIcon, PlusCircle } from "lucide-react";
import { OrderListRow } from "@/components/common/OrderListRow";
import { EmptyState } from "@/components/feedback/EmptyState";
import { AppPageSkeleton } from "@/components/feedback/PageSkeletons";
import { APP_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";
import { BUYER_SEGMENT_MAP } from "@/constants/segments";
import { fetchOrdersForViewer } from "@/lib/queries/orders";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import type { BuyerSegmentId, OrderStatus } from "@/types/domain";

export const metadata: Metadata = {
  title: "Pesanan — SINTAS",
  description:
    "Pantau daftar pesanan panen sayur Anda dan buka detail pesanan untuk konfirmasi foto terbaru, pembayaran, serta inspeksi serah terima.",
};

type OrdersTab = "aktif" | "riwayat" | "semua";

interface OrdersPageProps {
  readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}

const ACTIVE_STATUSES = new Set<OrderStatus>([
  "pending_farmer",
  "awaiting_buyer_photo_confirm",
  "pending_payment",
  "paid",
]);

const HISTORY_STATUSES = new Set<OrderStatus>(["accepted", "rejected", "cancelled"]);

function resolveTab(raw: string | string[] | undefined): OrdersTab {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === "riwayat" || value === "semua") {
    return value;
  }
  return "aktif";
}

function isBuyerSegmentId(value: string | null): value is BuyerSegmentId {
  return value !== null && value in BUYER_SEGMENT_MAP;
}

async function OrdersListContent({ searchParams }: OrdersPageProps) {
  const resolvedSearchParams = await searchParams;
  const activeTab = resolveTab(resolvedSearchParams.tab);

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`${PUBLIC_ROUTES.LOGIN}?next=${encodeURIComponent(APP_ROUTES.ORDERS)}`);
  }

  const { data: viewerProfile } = await supabase
    .from("profiles")
    .select("id, role, buyer_segment")
    .eq("id", user.id)
    .single();

  if (!viewerProfile) {
    redirect(PUBLIC_ROUTES.LOGIN);
  }

  const viewerRole = viewerProfile.role;
  const viewerBuyerSegment = isBuyerSegmentId(viewerProfile.buyer_segment)
    ? viewerProfile.buyer_segment
    : null;

  const allOrders = await fetchOrdersForViewer({
    userId: user.id,
    viewerRole,
    viewerBuyerSegment,
  });

  const activeOrders = allOrders.filter((item) => ACTIVE_STATUSES.has(item.status));
  const historyOrders = allOrders.filter((item) => HISTORY_STATUSES.has(item.status));
  const visibleOrders =
    activeTab === "aktif"
      ? activeOrders
      : activeTab === "riwayat"
        ? historyOrders
        : allOrders;

  const actionNeededCount = activeOrders.filter(
    (item) =>
      (item.isFarmer &&
        (item.status === "pending_farmer" ||
          (item.status === "pending_payment" && item.paymentProof?.status === "pending"))) ||
      (item.isBuyer &&
        (item.status === "awaiting_buyer_photo_confirm" ||
          (item.status === "pending_payment" && item.paymentProof?.status !== "pending") ||
          item.status === "paid")),
  ).length;

  const tabs: readonly { readonly id: OrdersTab; readonly label: string; readonly count: number }[] =
    [
      { id: "aktif", label: "Aktif", count: activeOrders.length },
      { id: "riwayat", label: "Riwayat", count: historyOrders.length },
      { id: "semua", label: "Semua", count: allOrders.length },
    ];

  return (
    <div className="space-y-6">
      {/* Operational Header */}
      <header className="rounded-2xl bg-[#014F2F] text-[#FEFEFE] p-6 flex flex-wrap items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2.5">
            <span aria-hidden="true" className="h-[2px] w-6 bg-[#65AF3E]" />
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8FD16A]">
              Daftar Transaksi & Serah Terima
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em]">
            Pesanan Saya
          </h1>
          <p className="text-xs sm:text-sm text-[#D6EBD9]/90">
            Klik <strong>Detail Pesanan</strong> pada setiap baris untuk meninjau foto terbaru,
            melakukan pembayaran, atau menyelesaikan inspeksi serah terima.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <div className="flex items-center gap-5 border-r border-[#FEFEFE]/15 pr-5">
            <div>
              <p className="text-[11px] text-[#D6EBD9]/80">Aktif</p>
              <p className="font-mono text-xl font-bold tabular-nums">{activeOrders.length}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#D6EBD9]/80">Perlu Aksi</p>
              <p className="font-mono text-xl font-bold text-[#8FD16A] tabular-nums">
                {actionNeededCount}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#D6EBD9]/80">Riwayat</p>
              <p className="font-mono text-xl font-bold tabular-nums">{historyOrders.length}</p>
            </div>
          </div>

          {viewerRole === "farmer" ? (
            <Link
              href={APP_ROUTES.LOT_NEW}
              className="inline-flex items-center gap-2 rounded-xl bg-[#65AF3E] px-4 py-2.5 text-sm font-semibold text-[#FEFEFE] hover:bg-[#8FD16A] hover:text-[#072E1B] transition-colors"
            >
              <PlusCircle size={16} aria-hidden="true" />
              <span>Posting Lot</span>
            </Link>
          ) : (
            <Link
              href={APP_ROUTES.MAP}
              className="inline-flex items-center gap-2 rounded-xl bg-[#65AF3E] px-4 py-2.5 text-sm font-semibold text-[#FEFEFE] hover:bg-[#8FD16A] hover:text-[#072E1B] transition-colors"
            >
              <MapIcon size={16} aria-hidden="true" />
              <span>Jelajah Peta Stok</span>
            </Link>
          )}
        </div>
      </header>

      {/* Filter Tabs */}
      <nav aria-label="Filter status pesanan" className="flex flex-wrap items-center gap-2">
        {tabs.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <Link
              key={tab.id}
              href={tab.id === "aktif" ? APP_ROUTES.ORDERS : `${APP_ROUTES.ORDERS}?tab=${tab.id}`}
              className={cn(
                "inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors",
                isSelected
                  ? "border-[#014F2F] bg-[#014F2F] text-[#FEFEFE]"
                  : "border-[#C4DEC9] bg-[#FEFEFE] text-[#355242] hover:bg-[#EBF4EC]",
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  "rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums",
                  isSelected ? "bg-[#FEFEFE]/15 text-[#FEFEFE]" : "bg-[#EBF4EC] text-[#014F2F]",
                )}
              >
                {tab.count}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Compact Order List */}
      {visibleOrders.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={
            activeTab === "aktif"
              ? "Belum ada pesanan aktif"
              : activeTab === "riwayat"
                ? "Belum ada riwayat pesanan"
                : "Belum ada pesanan tercatat"
          }
          description={
            viewerRole === "farmer"
              ? "Pesanan dari pembeli akan muncul di sini segera setelah mereka memesan lot sayur Anda di peta."
              : "Pilih penjual sayur terdekat di peta stok lalu buat pesanan untuk mulai bertransaksi."
          }
          action={
            <Link
              href={viewerRole === "farmer" ? APP_ROUTES.MY_LOTS : APP_ROUTES.MAP}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#014F2F] px-4 py-2 text-xs font-semibold text-[#FEFEFE] hover:bg-[#072E1B] transition-colors"
            >
              <span>{viewerRole === "farmer" ? "Lihat Lot Saya" : "Buka Peta Stok"}</span>
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {visibleOrders.map((item) => (
            <OrderListRow key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function OrdersPage({ searchParams }: OrdersPageProps) {
  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
      <Suspense fallback={<AppPageSkeleton />}>
        <OrdersListContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
