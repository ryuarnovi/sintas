/**
 * @file Map & Geospatial Types - Generic map marker contracts, viewport bounds, seller marker metadata, and URL filter state.
 */

import type { BuyerSegmentId, Grade } from "./domain";

export interface GeoCoordinates {
  readonly lng: number;
  readonly lat: number;
}

export interface MapViewportBounds {
  readonly minLng: number;
  readonly minLat: number;
  readonly maxLng: number;
  readonly maxLat: number;
}

export interface MapMarkerItem<TMeta> {
  readonly id: string;
  readonly coordinates: GeoCoordinates;
  readonly meta: TMeta;
}

export interface SellerLotSummary {
  readonly id: string;
  readonly code: string;
  readonly commoditySlug: string;
  readonly commodityName: string;
  readonly grade: Grade;
  readonly availableWeightKg: number;
  readonly finalPricePerKg: number;
  readonly remainingFreshHours: number | null;
  readonly primaryPhotoUrl: string | null;
  readonly harvestedAt: string;
}

export interface SellerMarkerMeta {
  readonly sellerId: string;
  readonly sellerName: string;
  readonly farmerGroup: string | null;
  readonly isVerified: boolean;
  readonly locationLabel: string;
  readonly regency: string;
  readonly district: string | null;
  readonly bestGrade: Grade;
  readonly activeLotCount: number;
  readonly minPricePerKg: number;
  readonly distanceKm: number | null;
  readonly hasFreshLot: boolean;
  readonly lots: readonly SellerLotSummary[];
}

export type MapViewMode = "map" | "list";

export interface LotMapFilter {
  readonly commodities: readonly string[];
  readonly grades: readonly Grade[];
  readonly segment: BuyerSegmentId | null;
  readonly radiusKm: number | null;
  readonly minPrice: number | null;
  readonly maxPrice: number | null;
  readonly view: MapViewMode;
}

export interface PickupRouteGeometry {
  readonly type: "LineString";
  readonly coordinates: readonly (readonly [number, number])[];
}

export interface PickupRouteResult {
  readonly routeId: string;
  readonly locationId: string;
  readonly sellerName: string;
  readonly originLabel: string;
  readonly origin: GeoCoordinates;
  readonly destination: GeoCoordinates;
  readonly destinationAddress: string;
  readonly distanceKm: number;
  readonly durationMinutes: number;
  readonly geometry: PickupRouteGeometry;
}
