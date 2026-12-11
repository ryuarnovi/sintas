/**
 * @file LocationPicker Component - Crisp interactive map pin selector with browser GPS detection and public marker notice.
 */

"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Crosshair, Info, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { isValidIndonesiaCoordinates } from "@/lib/geo";
import { cn } from "@/lib/utils";
import type { WithClassName } from "@/types/common";
import type { GeoCoordinates } from "@/types/map";

const LocationPickerCanvas = dynamic(
  () => import("@/components/map/LocationPickerCanvas"),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full bg-[#DCECE0] animate-pulse flex items-center justify-center text-xs text-[#355242]">
        Memuat peta lokasi...
      </div>
    ),
  },
);

export interface LocationPickerProps extends WithClassName {
  readonly value: GeoCoordinates;
  readonly onChange: (coords: GeoCoordinates) => void;
  readonly heightClassName?: string;
}

export function LocationPicker({
  value,
  onChange,
  heightClassName = "h-64 sm:h-72",
  className,
}: LocationPickerProps) {
  const [locating, setLocating] = useState(false);

  function handleUseCurrentLocation(): void {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      toast.error("Perangkat ini tidak mendukung deteksi lokasi GPS.");
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        const nextCoords: GeoCoordinates = {
          lng: Number(position.coords.longitude.toFixed(6)),
          lat: Number(position.coords.latitude.toFixed(6)),
        };

        if (!isValidIndonesiaCoordinates(nextCoords)) {
          toast.error("Koordinat GPS berada di luar wilayah layanan Indonesia.");
          return;
        }

        onChange(nextCoords);
        toast.success("Titik lokasi berhasil diperbarui dari GPS.");
      },
      () => {
        setLocating(false);
        toast.error("Izin lokasi ditolak atau GPS tidak tersedia. Silakan klik langsung di peta.");
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  return (
    <div className={cn("space-y-2.5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-xs text-[#355242] tabular-nums">
          {value.lat.toFixed(6)}, {value.lng.toFixed(6)}
        </span>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={locating}
          onClick={handleUseCurrentLocation}
          leadingIcon={
            locating ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <Crosshair size={14} aria-hidden="true" />
            )
          }
        >
          {locating ? "Mendeteksi..." : "Gunakan Lokasi Saat Ini"}
        </Button>
      </div>

      <div
        className={cn(
          "relative w-full overflow-hidden rounded-xl border border-[#C4DEC9]",
          heightClassName,
        )}
      >
        <LocationPickerCanvas value={value} onChange={onChange} />
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-[#C4DEC9] border-l-[3px] border-l-[#65AF3E] bg-[#EBF4EC]/55 px-3 py-2 text-xs text-[#072E1B]">
        <Info size={14} className="shrink-0 mt-0.5 text-[#014F2F]" aria-hidden="true" />
        <p className="leading-relaxed">
          Titik ini tampil sebagai <strong>marker lokasi publik</strong> di peta SINTAS. Anda
          bebas memilih titik lapak, pinggir jalan utama, atau titik serah terima kelompok tani.
        </p>
      </div>
    </div>
  );
}
