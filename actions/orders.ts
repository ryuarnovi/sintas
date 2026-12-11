/**
 * @file Order Server Actions - Atomic stock reservation via PostGIS/PostgreSQL RPC, farmer confirmation, payment initiation, and cancellation.
 */

"use server";

import { revalidatePath } from "next/cache";
import { PAYMENT_DUE_HOURS } from "@/constants/pricing";
import { APP_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";
import { getPaymentProvider } from "@/lib/payments/factory";
import { calculateDeliveryEstimate } from "@/lib/shipping";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  cancelOrderSchema,
  createOrderSchema,
  farmerRespondOrderSchema,
  type CancelOrderInput,
  type CreateOrderInput,
  type FarmerRespondOrderInput,
} from "@/lib/validators/order";
import type { ActionResult } from "@/types/common";

export async function createOrder(
  input: CreateOrderInput,
): Promise<ActionResult<{ readonly orderId: string; readonly orderCode: string; readonly totalAmount: number }>> {
  const parsed = createOrderSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Periksa kembali jumlah pesanan Anda.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  if (
    parsed.data.deliveryMethod === "farmer_delivery" &&
    (!parsed.data.deliveryAddress || parsed.data.deliveryAddress.trim().length < 5)
  ) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Isi alamat tujuan pengantaran minimal 5 karakter.",
      },
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Silakan masuk terlebih dahulu." },
    };
  }

  const { data, error } = await supabase.rpc("reserve_lot_stock", {
    p_lot_id: parsed.data.lotId,
    p_quantity_kg: parsed.data.quantityKg,
    p_buyer_note: parsed.data.buyerNote ?? null,
  });

  if (error || !data || data.length === 0) {
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message: error?.message ?? "Gagal memesan lot. Stok mungkin sudah berubah.",
      },
    };
  }

  const created = data[0];
  const subtotalAmount = created.total_amount;
  const isFarmerDelivery = parsed.data.deliveryMethod === "farmer_delivery";
  const distanceKm = isFarmerDelivery ? (parsed.data.deliveryDistanceKm ?? 8) : null;
  const shippingEstimate =
    isFarmerDelivery && distanceKm !== null
      ? calculateDeliveryEstimate(distanceKm, parsed.data.quantityKg)
      : null;
  const deliveryFeeEstimated = shippingEstimate?.estimatedFee ?? 0;
  const finalTotalAmount = subtotalAmount + deliveryFeeEstimated;

  await supabase
    .from("orders")
    .update({
      subtotal_amount: subtotalAmount,
      delivery_method: parsed.data.deliveryMethod,
      delivery_address: isFarmerDelivery ? (parsed.data.deliveryAddress ?? null) : null,
      delivery_distance_km: distanceKm,
      delivery_fee_estimated: deliveryFeeEstimated,
      delivery_fee_final: deliveryFeeEstimated,
      total_amount: finalTotalAmount,
    })
    .eq("id", created.order_id)
    .eq("buyer_id", user.id);

  revalidatePath(PUBLIC_ROUTES.PUBLIC_MAP);
  revalidatePath(APP_ROUTES.MAP);
  revalidatePath(APP_ROUTES.LOT_DETAIL(parsed.data.lotId));
  revalidatePath(APP_ROUTES.ORDERS);
  revalidatePath(APP_ROUTES.MY_LOTS);

  return {
    ok: true,
    data: {
      orderId: created.order_id,
      orderCode: created.order_code,
      totalAmount: finalTotalAmount,
    },
  };
}

export async function farmerRespondOrder(
  input: FarmerRespondOrderInput,
): Promise<ActionResult<{ readonly orderId: string; readonly nextStatus: "pending_payment" | "paid" | "cancelled" }>> {
  const parsed = farmerRespondOrderSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "Input keputusan pesanan tidak valid." },
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Silakan masuk terlebih dahulu." },
    };
  }

  const { data: order } = await supabase
    .from("orders")
    .select("id, lot_id, farmer_id, status")
    .eq("id", parsed.data.orderId)
    .single();

  if (!order || order.farmer_id !== user.id) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Pesanan tidak ditemukan." },
    };
  }

  if (order.status !== "pending_farmer") {
    return {
      ok: false,
      error: { code: "CONFLICT", message: "Pesanan sudah diproses sebelumnya." },
    };
  }

  if (parsed.data.decision === "reject") {
    const { error: releaseError } = await supabase.rpc("release_lot_stock", {
      p_order_id: order.id,
    });
    if (releaseError) {
      return {
        ok: false,
        error: { code: "INTERNAL_ERROR", message: releaseError.message },
      };
    }

    revalidatePath(APP_ROUTES.MY_LOTS);
    revalidatePath(APP_ROUTES.ORDERS);
    revalidatePath(APP_ROUTES.MAP);
    revalidatePath(PUBLIC_ROUTES.PUBLIC_MAP);
    return { ok: true, data: { orderId: order.id, nextStatus: "cancelled" } };
  }

  const now = new Date();
  const nextStatus = "pending_payment";
  const paymentDueAt = new Date(
    now.getTime() + PAYMENT_DUE_HOURS * 60 * 60 * 1000,
  ).toISOString();

  const { error: updateError } = await supabase
    .from("orders")
    .update({
      status: nextStatus,
      confirmed_at: now.toISOString(),
      payment_due_at: paymentDueAt,
      paid_at: null,
    })
    .eq("id", order.id)
    .eq("farmer_id", user.id);

  if (updateError) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Gagal mengonfirmasi pesanan." },
    };
  }

  revalidatePath(APP_ROUTES.MY_LOTS);
  revalidatePath(APP_ROUTES.ORDERS);
  return { ok: true, data: { orderId: order.id, nextStatus } };
}

export async function initiateOrderPayment(
  orderId: string,
): Promise<ActionResult<{ readonly paymentUrl: string | null; readonly provider: string; readonly immediatePaid: boolean }>> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Silakan masuk terlebih dahulu." },
    };
  }

  const [orderRes, profileRes] = await Promise.all([
    supabase
      .from("orders")
      .select("id, order_code, buyer_id, total_amount, status")
      .eq("id", orderId)
      .single(),
    supabase.from("profiles").select("full_name").eq("id", user.id).single(),
  ]);

  const order = orderRes.data;
  if (!order || order.buyer_id !== user.id) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Pesanan tidak ditemukan." },
    };
  }

  if (order.status !== "pending_payment") {
    return {
      ok: false,
      error: { code: "CONFLICT", message: "Pesanan tidak berada pada tahap menunggu pembayaran." },
    };
  }

  const provider = getPaymentProvider();
  let session;
  try {
    session = await provider.createCheckoutSession({
      orderId: order.id,
      orderCode: order.order_code,
      amount: order.total_amount,
      buyerName: profileRes.data?.full_name ?? "Pembeli SINTAS",
      buyerEmail: user.email ?? "pembeli@sintas.nirsisa.id",
    });
  } catch (error: unknown) {
    return {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message:
          error instanceof Error ? error.message : "Gagal terhubung ke layanan pembayaran.",
      },
    };
  }

  await supabase.from("payments").insert({
    order_id: order.id,
    provider: session.provider,
    external_reference: session.externalReference,
    payment_url: session.paymentUrl,
    amount: order.total_amount,
    status: session.immediatePaid ? "paid" : "pending",
    paid_at: session.immediatePaid ? new Date().toISOString() : null,
  });

  if (session.immediatePaid) {
    const adminClient = createAdminSupabaseClient();
    await adminClient
      .from("orders")
      .update({ status: "paid", paid_at: new Date().toISOString() })
      .eq("id", order.id);
  }

  revalidatePath(APP_ROUTES.ORDERS);
  return {
    ok: true,
    data: {
      paymentUrl: session.paymentUrl,
      provider: session.provider,
      immediatePaid: session.immediatePaid,
    },
  };
}

const MAX_PAYMENT_PROOF_BYTES = 5 * 1024 * 1024;
const ALLOWED_PROOF_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function submitManualPaymentProof(
  formData: FormData,
): Promise<ActionResult<{ readonly orderId: string; readonly reference: string }>> {
  const orderId = String(formData.get("orderId") ?? "").trim();
  const proofNote = String(formData.get("proofNote") ?? "").trim().slice(0, 240) || null;
  const proofFile = formData.get("proofFile");

  if (!orderId) {
    return {
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "ID pesanan tidak valid." },
    };
  }

  if (!(proofFile instanceof File) || proofFile.size === 0) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Unggah foto atau tangkapan layar bukti transfer terlebih dahulu.",
      },
    };
  }

  if (!ALLOWED_PROOF_MIMES.has(proofFile.type)) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Format bukti transfer harus JPG, PNG, atau WEBP.",
      },
    };
  }

  if (proofFile.size > MAX_PAYMENT_PROOF_BYTES) {
    return {
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "Ukuran file bukti transfer maksimal 5 MB." },
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Silakan masuk terlebih dahulu." },
    };
  }

  const { data: order } = await supabase
    .from("orders")
    .select("id, order_code, buyer_id, total_amount, status")
    .eq("id", orderId)
    .single();

  if (!order || order.buyer_id !== user.id) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Pesanan tidak ditemukan." },
    };
  }

  if (order.status !== "pending_payment") {
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message: "Pesanan tidak berada pada tahap menunggu pembayaran.",
      },
    };
  }

  const ext =
    proofFile.type === "image/png" ? "png" : proofFile.type === "image/webp" ? "webp" : "jpg";
  const storagePath = `${order.id}/${user.id}-${Date.now()}.${ext}`;
  const bytes = new Uint8Array(await proofFile.arrayBuffer());

  const { error: uploadError } = await supabase.storage
    .from("payment-proofs")
    .upload(storagePath, bytes, {
      contentType: proofFile.type,
      upsert: false,
    });

  if (uploadError) {
    return {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Gagal mengunggah bukti transfer. Silakan coba lagi.",
      },
    };
  }

  const nowIso = new Date().toISOString();
  const reference = `PILOT-${order.order_code}-${Date.now().toString().slice(-4)}`;

  const { error: paymentInsertErr } = await supabase.from("payments").insert({
    order_id: order.id,
    provider: "manual_pilot",
    external_reference: reference,
    payment_url: null,
    amount: order.total_amount,
    status: "pending",
    paid_at: null,
    proof_storage_path: storagePath,
    proof_note: proofNote,
    proof_uploaded_at: nowIso,
  });

  if (paymentInsertErr) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Gagal mencatat bukti pembayaran." },
    };
  }

  revalidatePath(APP_ROUTES.ORDERS);
  revalidatePath(APP_ROUTES.ORDER_DETAIL(order.id));
  revalidatePath(APP_ROUTES.MY_LOTS);
  return { ok: true, data: { orderId: order.id, reference } };
}

export interface FarmerVerifyPaymentInput {
  readonly orderId: string;
  readonly paymentId: string;
  readonly decision: "approve" | "reject";
  readonly reason?: string | null;
}

export async function farmerVerifyManualPayment(
  input: FarmerVerifyPaymentInput,
): Promise<ActionResult<{ readonly orderId: string; readonly paymentStatus: "paid" | "failed" }>> {
  const orderId = input.orderId.trim();
  const paymentId = input.paymentId.trim();

  if (!orderId || !paymentId) {
    return {
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "ID pesanan atau pembayaran tidak valid." },
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Silakan masuk terlebih dahulu." },
    };
  }

  const { data: order } = await supabase
    .from("orders")
    .select("id, farmer_id, status")
    .eq("id", orderId)
    .single();

  if (!order || order.farmer_id !== user.id) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Pesanan tidak ditemukan." },
    };
  }

  if (order.status !== "pending_payment") {
    return {
      ok: false,
      error: { code: "CONFLICT", message: "Pesanan tidak sedang menunggu verifikasi pembayaran." },
    };
  }

  const { data: payment } = await supabase
    .from("payments")
    .select("id, order_id, status")
    .eq("id", paymentId)
    .eq("order_id", order.id)
    .single();

  if (!payment || payment.status !== "pending") {
    return {
      ok: false,
      error: { code: "CONFLICT", message: "Bukti transfer ini sudah diverifikasi sebelumnya." },
    };
  }

  const adminClient = createAdminSupabaseClient();
  const nowIso = new Date().toISOString();

  if (input.decision === "reject") {
    const rejectNote =
      input.reason?.trim().slice(0, 240) ||
      "Bukti transfer belum valid atau nominal belum sesuai. Silakan unggah ulang bukti yang benar.";

    const { error: failErr } = await adminClient
      .from("payments")
      .update({
        status: "failed",
        proof_note: rejectNote,
      })
      .eq("id", payment.id);

    if (failErr) {
      return {
        ok: false,
        error: { code: "INTERNAL_ERROR", message: "Gagal menolak bukti transfer." },
      };
    }

    revalidatePath(APP_ROUTES.ORDERS);
    revalidatePath(APP_ROUTES.ORDER_DETAIL(order.id));
    revalidatePath(APP_ROUTES.MY_LOTS);
    return { ok: true, data: { orderId: order.id, paymentStatus: "failed" } };
  }

  const [payUpdateRes, orderUpdateRes] = await Promise.all([
    adminClient
      .from("payments")
      .update({
        status: "paid",
        paid_at: nowIso,
      })
      .eq("id", payment.id),
    adminClient
      .from("orders")
      .update({
        status: "paid",
        paid_at: nowIso,
      })
      .eq("id", order.id),
  ]);

  if (payUpdateRes.error || orderUpdateRes.error) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Gagal mengonfirmasi pelunasan pembayaran." },
    };
  }

  revalidatePath(APP_ROUTES.ORDERS);
  revalidatePath(APP_ROUTES.ORDER_DETAIL(order.id));
  revalidatePath(APP_ROUTES.MY_LOTS);
  return { ok: true, data: { orderId: order.id, paymentStatus: "paid" } };
}

export async function farmerConfirmWithFreshnessPhoto(
  formData: FormData,
): Promise<ActionResult<{ readonly orderId: string }>> {
  const orderId = String(formData.get("orderId") ?? "").trim();
  const note = String(formData.get("note") ?? "").trim().slice(0, 240) || null;
  const photoFile = formData.get("photoFile");

  if (!orderId) {
    return {
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "ID pesanan tidak valid." },
    };
  }

  if (!(photoFile instanceof File) || photoFile.size === 0) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Unggah foto kondisi sayur terbaru sebelum mengonfirmasi pesanan.",
      },
    };
  }

  if (!ALLOWED_PROOF_MIMES.has(photoFile.type)) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Format foto terbaru harus JPG, PNG, atau WEBP.",
      },
    };
  }

  if (photoFile.size > MAX_PAYMENT_PROOF_BYTES) {
    return {
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "Ukuran foto terbaru maksimal 5 MB." },
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Silakan masuk terlebih dahulu." },
    };
  }

  const { data: order } = await supabase
    .from("orders")
    .select(
      "id, farmer_id, status, delivery_method, subtotal_amount, total_amount, delivery_fee_estimated",
    )
    .eq("id", orderId)
    .single();

  if (!order || order.farmer_id !== user.id) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Pesanan tidak ditemukan." },
    };
  }

  if (order.status !== "pending_farmer") {
    return {
      ok: false,
      error: { code: "CONFLICT", message: "Pesanan sudah diproses sebelumnya." },
    };
  }

  const rawDeliveryFee = formData.get("deliveryFeeFinal");
  let nextDeliveryFeeFinal = order.delivery_fee_estimated;
  if (order.delivery_method === "farmer_delivery" && rawDeliveryFee !== null) {
    const parsedFee = Math.round(Number(rawDeliveryFee));
    if (!Number.isFinite(parsedFee) || parsedFee < 0 || parsedFee > 5_000_000) {
      return {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Nominal ongkir final tidak valid (Rp0 sampai Rp5.000.000).",
        },
      };
    }
    nextDeliveryFeeFinal = parsedFee;
  } else if (order.delivery_method === "pickup") {
    nextDeliveryFeeFinal = 0;
  }

  const baseSubtotal = order.subtotal_amount > 0 ? order.subtotal_amount : order.total_amount;
  const nextTotalAmount = baseSubtotal + nextDeliveryFeeFinal;

  const ext =
    photoFile.type === "image/png" ? "png" : photoFile.type === "image/webp" ? "webp" : "jpg";
  const storagePath = `${order.id}/${user.id}-${Date.now()}.${ext}`;
  const bytes = new Uint8Array(await photoFile.arrayBuffer());

  const { error: uploadError } = await supabase.storage
    .from("order-freshness-photos")
    .upload(storagePath, bytes, {
      contentType: photoFile.type,
      upsert: false,
    });

  if (uploadError) {
    return {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Gagal mengunggah foto kondisi terbaru sayur.",
      },
    };
  }

  const nowIso = new Date().toISOString();
  const { error: updateErr } = await supabase
    .from("orders")
    .update({
      status: "awaiting_buyer_photo_confirm",
      confirmed_at: nowIso,
      freshness_photo_path: storagePath,
      freshness_photo_note: note,
      freshness_photo_uploaded_at: nowIso,
      subtotal_amount: baseSubtotal,
      delivery_fee_final: nextDeliveryFeeFinal,
      total_amount: nextTotalAmount,
    })
    .eq("id", order.id)
    .eq("farmer_id", user.id);

  if (updateErr) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Gagal mengirim konfirmasi foto terbaru." },
    };
  }

  revalidatePath(APP_ROUTES.ORDERS);
  revalidatePath(APP_ROUTES.ORDER_DETAIL(order.id));
  revalidatePath(APP_ROUTES.MY_LOTS);
  return { ok: true, data: { orderId: order.id } };
}

export interface BuyerFreshnessDecisionInput {
  readonly orderId: string;
  readonly decision: "confirm" | "reject";
  readonly reason?: string | null;
}

export async function buyerRespondFreshnessPhoto(
  input: BuyerFreshnessDecisionInput,
): Promise<ActionResult<{ readonly orderId: string; readonly nextStatus: string }>> {
  const orderId = input.orderId.trim();
  if (!orderId) {
    return {
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "ID pesanan tidak valid." },
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Silakan masuk terlebih dahulu." },
    };
  }

  const { data: order } = await supabase
    .from("orders")
    .select("id, buyer_id, status")
    .eq("id", orderId)
    .single();

  if (!order || order.buyer_id !== user.id) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Pesanan tidak ditemukan." },
    };
  }

  if (order.status !== "awaiting_buyer_photo_confirm") {
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message: "Pesanan tidak sedang menunggu konfirmasi foto terbaru.",
      },
    };
  }

  if (input.decision === "reject") {
    const cleanReason =
      input.reason?.trim().slice(0, 260) ||
      "Kondisi sayur pada foto terbaru tidak sesuai dengan grade atau foto awal.";

    const { error: releaseErr } = await supabase.rpc("release_lot_stock", {
      p_order_id: order.id,
    });
    if (releaseErr) {
      return {
        ok: false,
        error: { code: "INTERNAL_ERROR", message: releaseErr.message },
      };
    }

    await supabase
      .from("orders")
      .update({ buyer_photo_reject_reason: cleanReason })
      .eq("id", order.id)
      .eq("buyer_id", user.id);

    revalidatePath(APP_ROUTES.ORDERS);
    revalidatePath(APP_ROUTES.ORDER_DETAIL(order.id));
    revalidatePath(APP_ROUTES.MY_LOTS);
    revalidatePath(APP_ROUTES.MAP);
    revalidatePath(PUBLIC_ROUTES.PUBLIC_MAP);
    return { ok: true, data: { orderId: order.id, nextStatus: "cancelled" } };
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const paymentDueAt = new Date(
    now.getTime() + PAYMENT_DUE_HOURS * 60 * 60 * 1000,
  ).toISOString();

  const { error: confirmErr } = await supabase
    .from("orders")
    .update({
      status: "pending_payment",
      buyer_photo_confirmed_at: nowIso,
      payment_due_at: paymentDueAt,
    })
    .eq("id", order.id)
    .eq("buyer_id", user.id);

  if (confirmErr) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Gagal melanjutkan pesanan ke pembayaran." },
    };
  }

  revalidatePath(APP_ROUTES.ORDERS);
  revalidatePath(APP_ROUTES.ORDER_DETAIL(order.id));
  revalidatePath(APP_ROUTES.MY_LOTS);
  return { ok: true, data: { orderId: order.id, nextStatus: "pending_payment" } };
}

export async function cancelOrder(
  input: CancelOrderInput,
): Promise<ActionResult<{ readonly orderId: string }>> {
  const parsed = cancelOrderSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "ID pesanan tidak valid." },
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Silakan masuk terlebih dahulu." },
    };
  }

  const { error } = await supabase.rpc("release_lot_stock", {
    p_order_id: parsed.data.orderId,
  });

  if (error) {
    return {
      ok: false,
      error: { code: "CONFLICT", message: error.message },
    };
  }

  revalidatePath(APP_ROUTES.ORDERS);
  revalidatePath(APP_ROUTES.MY_LOTS);
  revalidatePath(APP_ROUTES.MAP);
  revalidatePath(PUBLIC_ROUTES.PUBLIC_MAP);
  return { ok: true, data: { orderId: parsed.data.orderId } };
}
