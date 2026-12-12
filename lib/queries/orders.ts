/**
 * @file Order Server Queries - Shared server-only loaders for the compact orders list (/sintas/pesanan) and full order detail (/sintas/pesanan/[id]).
 */

import "server-only";

import type {
  OrderCardViewModel,
  OrderContactInfo,
  OrderPickupLocationInfo,
} from "@/components/common/OrderCard";
import { DEFAULT_MAP_CENTER } from "@/constants/map";
import { BUYER_SEGMENT_MAP } from "@/constants/segments";
import { parsePostGisPoint } from "@/lib/geo";
import { isPaymentGatewayEnabled } from "@/lib/payments/factory";
import { resolvePublicStorageUrl } from "@/lib/storage";
import { fetchCommodityNameMap } from "@/lib/queries/map";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  INSPECTION_REASON_LABELS,
  type InspectionReasonCode,
} from "@/lib/validators/inspection";
import type { Database } from "@/types/database";
import type { BuyerSegmentId, OrderStatus, PaymentStatus, UserRole } from "@/types/domain";

const CONTACT_UNLOCKED_STATUSES = new Set<OrderStatus>([
  "pending_payment",
  "paid",
  "accepted",
  "rejected",
]);

function isBuyerSegmentId(value: string | null): value is BuyerSegmentId {
  return value !== null && value in BUYER_SEGMENT_MAP;
}

function resolveReasonLabel(rawCode: string | null): string | null {
  if (!rawCode) {
    return null;
  }
  if (rawCode in INSPECTION_REASON_LABELS) {
    return INSPECTION_REASON_LABELS[rawCode as InspectionReasonCode];
  }
  return rawCode;
}

type RawOrderRow = Database["public"]["Tables"]["orders"]["Row"];

interface ViewerContext {
  readonly userId: string;
  readonly viewerRole: UserRole;
  readonly viewerBuyerSegment: BuyerSegmentId | null;
}

async function hydrateOrderViewModels(
  orders: readonly RawOrderRow[],
  viewer: ViewerContext,
): Promise<readonly OrderCardViewModel[]> {
  if (orders.length === 0) {
    return [];
  }

  const supabase = await createServerSupabaseClient();
  const lotIds = Array.from(new Set(orders.map((o) => o.lot_id)));
  const profileIds = Array.from(
    new Set(orders.flatMap((o) => [o.buyer_id, o.farmer_id])),
  );
  const confirmedCounterpartyIds = Array.from(
    new Set(
      orders
        .filter((o) => CONTACT_UNLOCKED_STATUSES.has(o.status))
        .flatMap((o) =>
          viewer.viewerRole === "admin"
            ? [o.buyer_id, o.farmer_id]
            : o.buyer_id === viewer.userId
              ? [o.farmer_id]
              : [o.buyer_id],
        ),
    ),
  );
  const orderIds = orders.map((o) => o.id);

  const [
    lotsRes,
    lotPhotosRes,
    commodityMap,
    profilesRes,
    contactsRes,
    inspectionsRes,
    paymentsRes,
  ] = await Promise.all([
    lotIds.length > 0
      ? supabase
          .from("lots")
          .select(
            "id, code, commodity_id, location_id, variety, current_grade, locations(id, label, point, regency, district)",
          )
          .in("id", lotIds)
      : Promise.resolve({ data: [] }),
    lotIds.length > 0
      ? supabase
          .from("lot_photos")
          .select("lot_id, storage_path, is_primary")
          .in("lot_id", lotIds)
          .order("is_primary", { ascending: false })
      : Promise.resolve({ data: [] }),
    fetchCommodityNameMap(),
    profileIds.length > 0
      ? supabase
          .from("profiles")
          .select("id, full_name, farmer_group, buyer_segment, verification_status, role")
          .in("id", profileIds)
      : Promise.resolve({ data: [] }),
    confirmedCounterpartyIds.length > 0
      ? supabase
          .from("profile_contacts")
          .select(
            "profile_id, phone, whatsapp_number, notes, bank_name, bank_account_number, bank_account_holder, qris_image_path",
          )
          .in("profile_id", confirmedCounterpartyIds)
      : Promise.resolve({ data: [] }),
    orderIds.length > 0
      ? supabase
          .from("inspections")
          .select("order_id, decision, reason_code, notes, photo_paths, created_at")
          .in("order_id", orderIds)
      : Promise.resolve({ data: [] }),
    orderIds.length > 0
      ? supabase
          .from("payments")
          .select(
            "id, order_id, status, external_reference, proof_storage_path, proof_note, proof_uploaded_at, created_at",
          )
          .in("order_id", orderIds)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  const lots = lotsRes.data ?? [];
  const lotMap = new Map(lots.map((l) => [l.id, l]));
  const lotPhotoMap = new Map<string, string>();
  for (const photo of lotPhotosRes.data ?? []) {
    if (!lotPhotoMap.has(photo.lot_id)) {
      const resolved = resolvePublicStorageUrl("lot-photos", photo.storage_path);
      if (resolved) {
        lotPhotoMap.set(photo.lot_id, resolved);
      }
    }
  }
  const locationMap = new Map(
    lots.flatMap((lot) => (lot.locations ? [[lot.locations.id, lot.locations] as const] : [])),
  );
  const profileMap = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));
  const contactMap = new Map<string, OrderContactInfo>(
    (contactsRes.data ?? []).map((c) => [
      c.profile_id,
      {
        phone: c.phone,
        whatsappNumber: c.whatsapp_number,
        notes: c.notes,
      },
    ]),
  );
  const farmerPayoutMap = new Map(
    (contactsRes.data ?? []).map((c) => [
      c.profile_id,
      {
        bankName: c.bank_name,
        bankAccountNumber: c.bank_account_number,
        bankAccountHolder: c.bank_account_holder,
        qrisUrl: resolvePublicStorageUrl("farmer-qris", c.qris_image_path),
      },
    ]),
  );

  // Batch signed URLs (1 hour) for private buckets: inspection-photos, payment-proofs, order-freshness-photos.
  const inspections = inspectionsRes.data ?? [];
  const paymentRows = paymentsRes.data ?? [];
  const allEvidencePaths = Array.from(
    new Set(inspections.flatMap((insp) => insp.photo_paths ?? [])),
  );
  const allPaymentProofPaths = Array.from(
    new Set(
      paymentRows
        .map((p) => p.proof_storage_path)
        .filter((p): p is string => typeof p === "string" && p.length > 0),
    ),
  );
  const allFreshnessPaths = Array.from(
    new Set(
      orders
        .map((o) => o.freshness_photo_path)
        .filter((p): p is string => typeof p === "string" && p.length > 0),
    ),
  );

  const signedInspectionByPath = new Map<string, string>();
  const signedProofByPath = new Map<string, string>();
  const signedFreshnessByPath = new Map<string, string>();

  if (
    allEvidencePaths.length > 0 ||
    allPaymentProofPaths.length > 0 ||
    allFreshnessPaths.length > 0
  ) {
    const adminClient = createAdminSupabaseClient();
    const [inspSignedRes, proofSignedRes, freshSignedRes] = await Promise.all([
      allEvidencePaths.length > 0
        ? adminClient.storage.from("inspection-photos").createSignedUrls(allEvidencePaths, 3600)
        : Promise.resolve({ data: [] }),
      allPaymentProofPaths.length > 0
        ? adminClient.storage.from("payment-proofs").createSignedUrls(allPaymentProofPaths, 3600)
        : Promise.resolve({ data: [] }),
      allFreshnessPaths.length > 0
        ? adminClient.storage
            .from("order-freshness-photos")
            .createSignedUrls(allFreshnessPaths, 3600)
        : Promise.resolve({ data: [] }),
    ]);

    for (const entry of inspSignedRes.data ?? []) {
      if (entry.path && entry.signedUrl) signedInspectionByPath.set(entry.path, entry.signedUrl);
    }
    for (const entry of proofSignedRes.data ?? []) {
      if (entry.path && entry.signedUrl) signedProofByPath.set(entry.path, entry.signedUrl);
    }
    for (const entry of freshSignedRes.data ?? []) {
      if (entry.path && entry.signedUrl) signedFreshnessByPath.set(entry.path, entry.signedUrl);
    }
  }

  const inspectionByOrderId = new Map(
    inspections.map((insp) => [
      insp.order_id,
      {
        decision: insp.decision,
        reasonLabel: resolveReasonLabel(insp.reason_code),
        notes: insp.notes,
        signedPhotoUrls: (insp.photo_paths ?? [])
          .map((p) => signedInspectionByPath.get(p))
          .filter((url): url is string => typeof url === "string"),
        createdAt: insp.created_at,
      },
    ]),
  );

  const paymentProofByOrderId = new Map<
    string,
    {
      readonly id: string;
      readonly status: PaymentStatus;
      readonly reference: string;
      readonly signedPhotoUrl: string | null;
      readonly note: string | null;
      readonly uploadedAt: string | null;
    }
  >();
  for (const pay of paymentRows) {
    if (!paymentProofByOrderId.has(pay.order_id) && pay.proof_storage_path) {
      paymentProofByOrderId.set(pay.order_id, {
        id: pay.id,
        status: pay.status,
        reference: pay.external_reference,
        signedPhotoUrl: signedProofByPath.get(pay.proof_storage_path) ?? null,
        note: pay.proof_note,
        uploadedAt: pay.proof_uploaded_at,
      });
    }
  }

  const paymentGatewayEnabled = isPaymentGatewayEnabled();

  return orders.map((order) => {
    const lot = lotMap.get(order.lot_id);
    const sellerProfile = profileMap.get(order.farmer_id);
    const buyerProfile = profileMap.get(order.buyer_id);
    const isBuyer = order.buyer_id === viewer.userId;
    const isFarmer = order.farmer_id === viewer.userId;
    const contactUnlocked = CONTACT_UNLOCKED_STATUSES.has(order.status);

    const targetCounterparty = isBuyer ? sellerProfile : buyerProfile;
    const counterpartyId = isBuyer ? order.farmer_id : order.buyer_id;
    const segmentLabel =
      targetCounterparty?.buyer_segment &&
      isBuyerSegmentId(targetCounterparty.buyer_segment)
        ? BUYER_SEGMENT_MAP[targetCounterparty.buyer_segment].label
        : null;

    const locationRow = lot ? locationMap.get(lot.location_id) : undefined;
    const parsedCoords = locationRow
      ? (parsePostGisPoint(locationRow.point) ?? {
          lng: DEFAULT_MAP_CENTER.lng,
          lat: DEFAULT_MAP_CENTER.lat,
        })
      : null;

    const pickupLocation: OrderPickupLocationInfo | null =
      locationRow && parsedCoords
        ? {
            coordinates: parsedCoords,
            sellerName: sellerProfile?.full_name ?? "Petani SINTAS",
            locationLabel: locationRow.label,
            regency: locationRow.regency,
            district: locationRow.district,
            grade: lot?.current_grade ?? "B",
          }
        : null;

    const freshnessPhoto = order.freshness_photo_path
      ? {
          signedPhotoUrl: signedFreshnessByPath.get(order.freshness_photo_path) ?? null,
          note: order.freshness_photo_note,
          uploadedAt: order.freshness_photo_uploaded_at,
          buyerConfirmedAt: order.buyer_photo_confirmed_at,
          buyerRejectReason: order.buyer_photo_reject_reason,
        }
      : order.buyer_photo_reject_reason
        ? {
            signedPhotoUrl: null,
            note: null,
            uploadedAt: null,
            buyerConfirmedAt: null,
            buyerRejectReason: order.buyer_photo_reject_reason,
          }
        : null;

    return {
      id: order.id,
      orderCode: order.order_code,
      lotId: order.lot_id,
      lotCode: lot?.code ?? "LOT",
      lotPrimaryPhotoUrl: lotPhotoMap.get(order.lot_id) ?? null,
      commodityName: lot ? (commodityMap.get(lot.commodity_id) ?? "Sayur") : "Sayur",
      variety: lot?.variety ?? null,
      lotGrade: lot?.current_grade ?? null,
      quantityKg: Number(order.quantity_kg),
      unitPricePerKg: order.unit_price_per_kg,
      subtotalAmount: order.subtotal_amount > 0 ? order.subtotal_amount : order.total_amount,
      deliveryMethod: order.delivery_method,
      deliveryAddress: order.delivery_address,
      deliveryDistanceKm:
        order.delivery_distance_km !== null ? Number(order.delivery_distance_km) : null,
      deliveryFeeEstimated: order.delivery_fee_estimated,
      deliveryFeeFinal: order.delivery_fee_final,
      totalAmount: order.total_amount,
      buyerNote: order.buyer_note,
      status: order.status,
      paymentDueAt: order.payment_due_at,
      confirmedAt: order.confirmed_at,
      paidAt: order.paid_at,
      completedAt: order.completed_at,
      createdAt: order.created_at,
      viewerRole: viewer.viewerRole,
      viewerBuyerSegment: viewer.viewerBuyerSegment,
      isBuyer,
      isFarmer,
      contactUnlocked,
      paymentGatewayEnabled,
      counterparty: {
        fullName: targetCounterparty?.full_name ?? "Pengguna SINTAS",
        affiliation: targetCounterparty?.farmer_group ?? segmentLabel,
        isVerified: targetCounterparty?.verification_status === "verified",
        roleLabel: isBuyer ? "Penjual / Petani" : "Pembeli",
      },
      contact: contactUnlocked ? (contactMap.get(counterpartyId) ?? null) : null,
      farmerPayout: contactUnlocked ? (farmerPayoutMap.get(order.farmer_id) ?? null) : null,
      freshnessPhoto,
      paymentProof: paymentProofByOrderId.get(order.id) ?? null,
      pickupLocation,
      inspection: inspectionByOrderId.get(order.id) ?? null,
    };
  });
}

export const ORDERS_PAGE_SIZE = 10;

export type OrdersTab = "aktif" | "riwayat" | "semua";

const ACTIVE_STATUSES = [
  "pending_farmer",
  "awaiting_buyer_photo_confirm",
  "pending_payment",
  "paid",
] as const satisfies readonly OrderStatus[];

const HISTORY_STATUSES = [
  "accepted",
  "rejected",
  "cancelled",
] as const satisfies readonly OrderStatus[];

function partyFilter(userId: string): string {
  return `buyer_id.eq.${userId},farmer_id.eq.${userId}`;
}

// Satu halaman pesanan saja; hydrate (foto, kontak, signed URL) hanya untuk baris yang tampil.
export async function fetchOrdersPage(
  viewer: ViewerContext,
  tab: OrdersTab,
  page: number,
): Promise<readonly OrderCardViewModel[]> {
  const supabase = await createServerSupabaseClient();
  const from = (page - 1) * ORDERS_PAGE_SIZE;
  let ordersQuery = supabase
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, from + ORDERS_PAGE_SIZE - 1);

  if (viewer.viewerRole !== "admin") {
    ordersQuery = ordersQuery.or(partyFilter(viewer.userId));
  }
  if (tab !== "semua") {
    ordersQuery = ordersQuery.in("status", [
      ...(tab === "aktif" ? ACTIVE_STATUSES : HISTORY_STATUSES),
    ]);
  }

  const { data: orderRows, error } = await ordersQuery;
  if (error) {
    throw new Error("Daftar pesanan belum bisa dimuat.");
  }

  return hydrateOrderViewModels(orderRows ?? [], viewer);
}

export interface OrdersSummary {
  readonly activeCount: number;
  readonly historyCount: number;
  readonly actionNeededCount: number;
}

// Angka header & tab dihitung di database tanpa memuat seluruh pesanan.
export async function fetchOrdersSummary(viewer: ViewerContext): Promise<OrdersSummary> {
  const supabase = await createServerSupabaseClient();
  const countByStatus = (statuses: readonly OrderStatus[]) => {
    const query = supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .in("status", [...statuses]);
    return viewer.viewerRole === "admin" ? query : query.or(partyFilter(viewer.userId));
  };

  const [activeRes, historyRes, openRes] = await Promise.all([
    countByStatus(ACTIVE_STATUSES),
    countByStatus(HISTORY_STATUSES),
    // "Perlu Aksi" hanya menyangkut pesanan terbuka milik sendiri, jumlahnya kecil.
    supabase
      .from("orders")
      .select("buyer_id, farmer_id, status, payments(status, proof_storage_path, created_at)")
      .in("status", [...ACTIVE_STATUSES])
      .or(partyFilter(viewer.userId))
      .order("created_at", { referencedTable: "payments", ascending: false }),
  ]);

  if (activeRes.error || historyRes.error || openRes.error) {
    throw new Error("Ringkasan pesanan belum bisa dimuat.");
  }

  const actionNeededCount = openRes.data.filter((order) => {
    // Bukti bayar terbaru, sama dengan aturan di hydrateOrderViewModels.
    const isProofPending =
      order.payments.find((pay) => pay.proof_storage_path)?.status === "pending";
    const farmerAction =
      order.farmer_id === viewer.userId &&
      (order.status === "pending_farmer" ||
        (order.status === "pending_payment" && isProofPending));
    const buyerAction =
      order.buyer_id === viewer.userId &&
      (order.status === "awaiting_buyer_photo_confirm" ||
        (order.status === "pending_payment" && !isProofPending) ||
        order.status === "paid");
    return farmerAction || buyerAction;
  }).length;

  return {
    activeCount: activeRes.count ?? 0,
    historyCount: historyRes.count ?? 0,
    actionNeededCount,
  };
}

export async function fetchOrderDetailForViewer(
  orderId: string,
  viewer: ViewerContext,
): Promise<OrderCardViewModel | null> {
  const supabase = await createServerSupabaseClient();
  const { data: order, error } = await supabase
    .from("orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle();

  if (error) {
    throw new Error("Detail pesanan belum bisa dimuat.");
  }
  if (!order) {
    return null;
  }

  const isParty =
    viewer.viewerRole === "admin" ||
    order.buyer_id === viewer.userId ||
    order.farmer_id === viewer.userId;
  if (!isParty) {
    return null;
  }

  const hydrated = await hydrateOrderViewModels([order], viewer);
  return hydrated[0] ?? null;
}
