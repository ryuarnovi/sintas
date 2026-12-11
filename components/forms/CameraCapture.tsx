/**
 * @file CameraCapture Component - Agritech viewfinder-styled rear camera capture with client compression and dHash generation.
 */

"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { Camera, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { processCameraPhoto, type ProcessedCapturePhoto } from "@/lib/imageClient";
import { cn } from "@/lib/utils";
import type { WithClassName } from "@/types/common";

export interface CameraCaptureProps extends WithClassName {
  readonly value: ProcessedCapturePhoto | null;
  readonly onChange: (photo: ProcessedCapturePhoto | null) => void;
  readonly disabled?: boolean;
  readonly label?: string;
}

export function CameraCapture({
  value,
  onChange,
  disabled = false,
  label = "Potret Panen dari Kamera",
  className,
}: CameraCaptureProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [processing, setProcessing] = useState(false);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const rawFile = event.target.files?.[0];
    if (!rawFile) {
      return;
    }

    setProcessing(true);
    try {
      const processed = await processCameraPhoto(rawFile);
      onChange(processed);
    } catch (error: unknown) {
      toast.error(
        error instanceof Error ? error.message : "Gagal memproses foto dari kamera.",
      );
    } finally {
      setProcessing(false);
      event.target.value = "";
    }
  }

  return (
    <div className={cn("space-y-2.5", className)}>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        disabled={disabled || processing}
        onChange={handleFileChange}
        className="sr-only"
        aria-label={label}
      />

      {value ? (
        <div className="space-y-2.5">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-[#C4DEC9] bg-[#072E1B]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={value.previewUrl}
              alt="Pratinjau foto panen"
              className="w-full h-full object-cover"
            />
            <span className="absolute bottom-2.5 left-2.5 rounded-md bg-[#072E1B]/80 backdrop-blur-sm px-2.5 py-1 font-mono text-[11px] text-[#FEFEFE] tabular-nums">
              {value.widthPx}×{value.heightPx}px · {Math.round(value.sizeBytes / 1024)} KB
            </span>
          </div>
          <div className="flex justify-end">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={disabled || processing}
              onClick={() => inputRef.current?.click()}
              leadingIcon={<RefreshCw size={14} aria-hidden="true" />}
            >
              Potret Ulang
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled || processing}
          onClick={() => inputRef.current?.click()}
          className="group relative w-full aspect-[4/3] rounded-xl border border-[#C4DEC9] bg-[#014F2F] text-[#FEFEFE] hover:bg-[#072E1B] transition-colors p-6 flex flex-col items-center justify-center gap-3 text-center cursor-pointer disabled:opacity-60 overflow-hidden"
        >
          {/* Subtle Viewfinder Corner Brackets */}
          <span
            aria-hidden="true"
            className="absolute top-3 left-3 size-5 border-t-2 border-l-2 border-[#65AF3E]/80"
          />
          <span
            aria-hidden="true"
            className="absolute top-3 right-3 size-5 border-t-2 border-r-2 border-[#65AF3E]/80"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-3 left-3 size-5 border-b-2 border-l-2 border-[#65AF3E]/80"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-3 right-3 size-5 border-b-2 border-r-2 border-[#65AF3E]/80"
          />

          <span className="size-12 rounded-xl bg-[#65AF3E] text-[#FEFEFE] inline-flex items-center justify-center transition-transform group-hover:scale-105">
            {processing ? (
              <Loader2 size={22} className="animate-spin" aria-hidden="true" />
            ) : (
              <Camera size={22} aria-hidden="true" />
            )}
          </span>
          <div className="space-y-1 max-w-[26ch]">
            <p className="text-sm font-semibold text-[#FEFEFE]">
              {processing ? "Mengompresi foto..." : label}
            </p>
            <p className="text-xs leading-relaxed text-[#D6EBD9]/85">
              Arahkan kamera langsung ke sayur di tempat terang. Kompresi otomatis untuk jaringan
              seluler.
            </p>
          </div>
        </button>
      )}
    </div>
  );
}
