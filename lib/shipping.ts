/**
 * @file Shipping Estimator Helpers - Deterministic distance & vehicle-tier delivery fee calculation for farmer-delivered produce orders.
 */

import type { GeoCoordinates } from "@/types/map";

export interface DeliveryFeeEstimate {
  readonly vehicleTierLabel: string;
  readonly baseFee: number;
  readonly perKmFee: number;
  readonly distanceKm: number;
  readonly estimatedFee: number;
}

const ROAD_DISTANCE_FACTOR = 1.25;
const BASE_RADIUS_KM = 5;

export function estimateRoadDistanceKm(origin: GeoCoordinates, destination: GeoCoordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(destination.lat - origin.lat);
  const dLng = toRad(destination.lng - origin.lng);
  const lat1 = toRad(origin.lat);
  const lat2 = toRad(destination.lat);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const straightKm = earthRadiusKm * c;
  return Number(Math.max(1, straightKm * ROAD_DISTANCE_FACTOR).toFixed(1));
}

export function calculateDeliveryEstimate(
  distanceKm: number,
  weightKg: number,
): DeliveryFeeEstimate {
  const safeDistance = Math.max(1, Number.isFinite(distanceKm) ? distanceKm : 5);
  const safeWeight = Math.max(1, Number.isFinite(weightKg) ? weightKg : 10);

  let vehicleTierLabel = "Motor / Keranjang (≤ 30 kg)";
  let baseFee = 10_000;
  let perKmFee = 2_000;

  if (safeWeight > 300) {
    vehicleTierLabel = "Truk Engkel (> 300 kg)";
    baseFee = 50_000;
    perKmFee = 5_000;
  } else if (safeWeight > 30) {
    vehicleTierLabel = "Pick-up Bak (31–300 kg)";
    baseFee = 25_000;
    perKmFee = 3_500;
  }

  const extraKm = Math.max(0, safeDistance - BASE_RADIUS_KM);
  const rawFee = baseFee + extraKm * perKmFee;
  const estimatedFee = Math.round(rawFee / 500) * 500;

  return {
    vehicleTierLabel,
    baseFee,
    perKmFee,
    distanceKm: Number(safeDistance.toFixed(1)),
    estimatedFee,
  };
}
