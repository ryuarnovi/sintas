/**
 * @file useGeolocation Hook - Manages browser GPS coordinates with permission prompts for distance calculation, radius filtering, and live pickup truck routing.
 */

"use client";

import { useCallback, useState } from "react";
import { isValidIndonesiaCoordinates } from "@/lib/geo";
import type { GeoCoordinates } from "@/types/map";

export type GeolocationStatus = "idle" | "locating" | "granted" | "denied" | "unsupported";

export interface UseGeolocationResult {
  readonly coords: GeoCoordinates | null;
  readonly status: GeolocationStatus;
  readonly errorMessage: string | null;
  readonly requestLocation: () => void;
  readonly requestLocationAsync: () => Promise<GeoCoordinates>;
}

export function useGeolocation(
  initialCoords: GeoCoordinates | null = null,
): UseGeolocationResult {
  const [coords, setCoords] = useState<GeoCoordinates | null>(initialCoords);
  const [status, setStatus] = useState<GeolocationStatus>(
    initialCoords ? "granted" : "idle",
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const requestLocationAsync = useCallback((): Promise<GeoCoordinates> => {
    return new Promise<GeoCoordinates>((resolve, reject) => {
      if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
        const msg = "Perangkat atau browser ini tidak mendukung fitur lokasi GPS.";
        setStatus("unsupported");
        setErrorMessage(msg);
        reject(new Error(msg));
        return;
      }

      setStatus("locating");
      setErrorMessage(null);

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const nextCoords: GeoCoordinates = {
            lng: Number(position.coords.longitude.toFixed(6)),
            lat: Number(position.coords.latitude.toFixed(6)),
          };

          if (!isValidIndonesiaCoordinates(nextCoords)) {
            const msg = "Lokasi perangkat terdeteksi di luar wilayah Indonesia.";
            setStatus("denied");
            setErrorMessage(msg);
            reject(new Error(msg));
            return;
          }

          setCoords(nextCoords);
          setStatus("granted");
          resolve(nextCoords);
        },
        (geoError) => {
          const msg =
            geoError.code === geoError.PERMISSION_DENIED
              ? "Izin akses lokasi ditolak. Izinkan lokasi di browser untuk menghitung rute pickup ke alamat Anda."
              : "Gagal mendapatkan titik GPS perangkat. Pastikan layanan lokasi aktif.";
          setStatus("denied");
          setErrorMessage(msg);
          reject(new Error(msg));
        },
        { enableHighAccuracy: true, timeout: 12_000, maximumAge: 30_000 },
      );
    });
  }, []);

  const requestLocation = useCallback(() => {
    void requestLocationAsync().catch(() => {
      // Status dan errorMessage sudah diperbarui di dalam requestLocationAsync.
    });
  }, [requestLocationAsync]);

  return { coords, status, errorMessage, requestLocation, requestLocationAsync };
}
