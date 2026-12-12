/**
 * @file Application Route Constants - Canonical paths separating public landing routes (/*) from authenticated web app routes (/sintas/*).
 */

export const PUBLIC_ROUTES = {
  HOME: "/",
  PUBLIC_MAP: "/peta",
  LOGIN: "/login",
  REGISTER: "/register",
  AUTH_CALLBACK: "/auth/callback",
} as const;

export const APP_ROUTE_PREFIX = "/sintas" as const;

export const APP_ROUTES = {
  ROOT: "/sintas",
  MAP: "/sintas/peta",
  LOT_NEW: "/sintas/lot/baru",
  LOT_DETAIL: (lotId: string): `/sintas/lot/${string}` => `/sintas/lot/${lotId}`,
  MY_LOTS: "/sintas/lot-saya",
  ORDERS: "/sintas/pesanan",
  ORDER_DETAIL: (orderId: string): `/sintas/pesanan/${string}` => `/sintas/pesanan/${orderId}`,
  PROFILE: "/sintas/profil",
  AI_PLANS: "/sintas/paket-ai",
  ADMIN: "/sintas/admin",
  ADMIN_VERIFICATION: "/sintas/admin/verifikasi",
  ADMIN_DISPUTES: "/sintas/admin/sengketa",
  ADMIN_REFERENCE_PRICES: "/sintas/admin/harga-acuan",
} as const;

export const API_ROUTES = {
  PAYMENT_WEBHOOK: "/api/webhooks/payment",
} as const;

export const AUTH_PROTECTED_PREFIXES = [APP_ROUTE_PREFIX] as const;

export const GUEST_ONLY_ROUTES = [PUBLIC_ROUTES.LOGIN, PUBLIC_ROUTES.REGISTER] as const;
