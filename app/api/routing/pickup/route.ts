/**
 * @file Pickup Truck Routing & Reverse-Geocoding Route Handler - Computes shortest 4-wheel drivable road polyline from seller to user device and resolves device street address.
 */

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { isValidIndonesiaCoordinates } from "@/lib/geo";
import type { PickupRouteGeometry } from "@/types/map";

const PICKUP_DURATION_LOAD_FACTOR = 1.15;

const ROUTING_ENDPOINTS = [
  "https://routing.openstreetmap.de/routed-car/route/v1/driving",
  "https://router.project-osrm.org/route/v1/driving",
] as const;

const querySchema = z.object({
  fromLng: z.coerce.number().min(-180).max(180),
  fromLat: z.coerce.number().min(-90).max(90),
  toLng: z.coerce.number().min(-180).max(180),
  toLat: z.coerce.number().min(-90).max(90),
});

const osrmResponseSchema = z.object({
  code: z.string(),
  routes: z
    .array(
      z.object({
        distance: z.number().nonnegative(),
        duration: z.number().nonnegative(),
        geometry: z.object({
          type: z.literal("LineString"),
          coordinates: z.array(z.tuple([z.number(), z.number()])).min(2),
        }),
      }),
    )
    .min(1),
});

const nominatimReverseSchema = z.object({
  display_name: z.string().optional(),
  address: z
    .object({
      road: z.string().optional(),
      pedestrian: z.string().optional(),
      neighbourhood: z.string().optional(),
      village: z.string().optional(),
      suburb: z.string().optional(),
      city_district: z.string().optional(),
      municipality: z.string().optional(),
      city: z.string().optional(),
      town: z.string().optional(),
      county: z.string().optional(),
    })
    .optional(),
});

interface ResolvedOsrmRoute {
  readonly distanceMeters: number;
  readonly durationSeconds: number;
  readonly geometry: PickupRouteGeometry;
}

async function fetchWithTimeout(
  url: string,
  timeoutMs: number,
  headers?: Readonly<Record<string, string>>,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      method: "GET",
      headers,
      signal: controller.signal,
      cache: "no-store",
    });
  } finally {
    clearTimeout(timer);
  }
}

// Memilih rute jalan kendaraan roda empat (mobil bak / truk pickup) dengan jarak tempuh terpendek
// dari kandidat alternatif jalan yang dapat dilalui kendaraan bermotor roda empat.
async function resolveShortestPickupRoadRoute(
  fromLng: number,
  fromLat: number,
  toLng: number,
  toLat: number,
): Promise<ResolvedOsrmRoute> {
  const coordPair = `${fromLng},${fromLat};${toLng},${toLat}`;
  let lastError: unknown = null;

  for (const baseUrl of ROUTING_ENDPOINTS) {
    try {
      const url = `${baseUrl}/${coordPair}?overview=full&geometries=geojson&alternatives=true&steps=false`;
      const response = await fetchWithTimeout(url, 8_000, {
        Accept: "application/json",
        "User-Agent": "SINTAS-Agritech-Map/1.0",
      });

      if (!response.ok) {
        continue;
      }

      const rawJson: unknown = await response.json();
      const parsed = osrmResponseSchema.safeParse(rawJson);
      if (!parsed.success || parsed.data.code !== "Ok") {
        continue;
      }

      const shortestRoute = parsed.data.routes.reduce((best, candidate) =>
        candidate.distance < best.distance ? candidate : best,
      );

      return {
        distanceMeters: shortestRoute.distance,
        durationSeconds: shortestRoute.duration,
        geometry: {
          type: "LineString",
          coordinates: shortestRoute.geometry.coordinates,
        },
      };
    } catch (err: unknown) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Layanan pencari rute jalan pickup sedang tidak dapat dijangkau.");
}

async function resolveDeviceStreetAddress(lat: number, lng: number): Promise<string> {
  const fallbackLabel = `Lokasi Anda (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=id`;
    const response = await fetchWithTimeout(url, 3_500, {
      Accept: "application/json",
      "User-Agent": "SINTAS-Agritech-Map/1.0",
    });

    if (!response.ok) {
      return fallbackLabel;
    }

    const rawJson: unknown = await response.json();
    const parsed = nominatimReverseSchema.safeParse(rawJson);
    if (!parsed.success) {
      return fallbackLabel;
    }

    const addr = parsed.data.address;
    if (addr) {
      const primary = addr.road ?? addr.pedestrian ?? addr.neighbourhood ?? addr.village;
      const secondary = addr.suburb ?? addr.city_district ?? addr.municipality;
      const city = addr.city ?? addr.town ?? addr.county;
      const parts = [primary, secondary, city].filter(
        (part): part is string => typeof part === "string" && part.trim().length > 0,
      );
      if (parts.length > 0) {
        return parts.slice(0, 3).join(", ");
      }
    }

    if (parsed.data.display_name) {
      return parsed.data.display_name.split(",").slice(0, 3).join(",").trim();
    }

    return fallbackLabel;
  } catch {
    return fallbackLabel;
  }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({
    fromLng: searchParams.get("fromLng"),
    fromLat: searchParams.get("fromLat"),
    toLng: searchParams.get("toLng"),
    toLat: searchParams.get("toLat"),
  });

  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, message: "Parameter koordinat rute tidak valid." },
      { status: 400 },
    );
  }

  const origin = { lng: parsed.data.fromLng, lat: parsed.data.fromLat };
  const destination = { lng: parsed.data.toLng, lat: parsed.data.toLat };

  if (!isValidIndonesiaCoordinates(origin) || !isValidIndonesiaCoordinates(destination)) {
    return NextResponse.json(
      { ok: false, message: "Titik asal atau tujuan berada di luar wilayah layanan Indonesia." },
      { status: 400 },
    );
  }

  try {
    const [route, destinationAddress] = await Promise.all([
      resolveShortestPickupRoadRoute(origin.lng, origin.lat, destination.lng, destination.lat),
      resolveDeviceStreetAddress(destination.lat, destination.lng),
    ]);

    const distanceKm = Number((route.distanceMeters / 1000).toFixed(2));
    const durationMinutes = Math.max(
      1,
      Math.round((route.durationSeconds * PICKUP_DURATION_LOAD_FACTOR) / 60),
    );

    return NextResponse.json({
      ok: true,
      data: {
        distanceKm,
        durationMinutes,
        destinationAddress,
        geometry: route.geometry,
      },
    });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        message:
          "Rute jalan truk pickup tidak ditemukan antara lokasi penjual dan lokasi perangkat Anda.",
      },
      { status: 502 },
    );
  }
}
