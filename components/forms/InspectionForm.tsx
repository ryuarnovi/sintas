/**
 * @file InspectionForm Component - Field-ready handover inspection form supporting accept/reject decision, client-compressed photo proof (up to 5 photos), and Dapur MBG physical check reminders.
 */

"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  Camera,
  Check,
  CircleCheck,
  CircleX,
  CookingPot,
  Loader2,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { submitOrderInspection } from "@/actions/inspections";
import { FORM_INPUT_CLASS, FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/Button";
import { processCameraPhoto, type ProcessedCapturePhoto } from "@/lib/imageClient";
import { cn } from "@/lib/utils";
import {
  INSPECTION_REASON_CODES,
  INSPECTION_REASON_LABELS,
  type InspectionReasonCode,
} from "@/lib/validators/inspection";
import type { BuyerSegmentId, Grade, InspectionDecision } from "@/types/domain";

export interface InspectionFormProps {
  readonly orderId: string;
  readonly orderCode: string;
  readonly commodityName: string;
  readonly lotGrade: Grade | null;
  readonly buyerSegment?: BuyerSegmentId | null;
  readonly onCancel?: () => void;
  readonly onSuccess?: () => void;
}

const MAX_PHOTOS = 5;

export function InspectionForm({
  orderId,
  orderCode,
  commodityName,
  lotGrade,
  buyerSegment = null,
  onCancel,
  onSuccess,
}: InspectionFormProps) {
  const router = useRouter();
  const fileInputId = useId();
  const [isPending, startTransition] = useTransition();

  const [decision, setDecision] = useState<InspectionDecision>("accepted");
  const [reasonCode, setReasonCode] = useState<InspectionReasonCode>("grade_mismatch");
  const [notes, setNotes] = useState<string>("");
  const [photos, setPhotos] = useState<readonly ProcessedCapturePhoto[]>([]);
  const [isCompressing, setIsCompressing] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const photosRef = useRef(photos);
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => {
    return () => {
      for (const item of photosRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  async function handleFileSelection(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const selectedFiles = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (selectedFiles.length === 0) {
      return;
    }

    const remainingSlots = MAX_PHOTOS - photos.length;
    if (remainingSlots <= 0) {
      toast.error(`Maksimal ${MAX_PHOTOS} foto bukti dapat dilampirkan.`);
      return;
    }

    const filesToProcess = selectedFiles.slice(0, remainingSlots);
    setIsCompressing(true);
    setErrorBanner(null);

    try {
      const processedBatch: ProcessedCapturePhoto[] = [];
      for (const rawFile of filesToProcess) {
        const compressed = await processCameraPhoto(rawFile);
        processedBatch.push(compressed);
      }
      setPhotos((prev) => [...prev, ...processedBatch]);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Gagal memproses foto bukti inspeksi.";
      toast.error(msg);
    } finally {
      setIsCompressing(false);
    }
  }

  function handleRemovePhoto(indexToRemove: number): void {
    setPhotos((prev) => {
      const target = prev[indexToRemove];
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((_, idx) => idx !== indexToRemove);
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setErrorBanner(null);

    if (decision === "rejected" && photos.length === 0) {
      const msg = "Lampirkan minimal 1 foto bukti kondisi barang saat menolak pesanan.";
      setErrorBanner(msg);
      toast.error(msg);
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.set("orderId", orderId);
      formData.set("decision", decision);
      if (decision === "rejected") {
        formData.set("reasonCode", reasonCode);
      }
      if (notes.trim().length > 0) {
        formData.set("notes", notes.trim());
      }
      for (const item of photos) {
        formData.append("photos", item.file);
      }

      const result = await submitOrderInspection(formData);
      if (!result.ok) {
        setErrorBanner(result.error.message);
        toast.error(result.error.message);
        return;
      }

      toast.success(
        result.data.decision === "accepted"
          ? `Pesanan ${orderCode} dikonfirmasi diterima sesuai mutu.`
          : `Penolakan pesanan ${orderCode} tercatat beserta bukti foto.`,
      );
      onSuccess?.();
      router.refresh();
    });
  }

  const isLocked = isPending || isCompressing;
  const isDapurMbg = buyerSegment === "dapur-mbg";

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[#014F2F]/35 bg-[#FEFEFE] p-4 sm:p-5 space-y-4 shadow-soft"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#C4DEC9]">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#014F2F]">
            Inspeksi Serah Terima · {orderCode}
          </p>
          <h4 className="font-display text-base font-bold text-[#072E1B] mt-0.5">
            Verifikasi Fisik {commodityName}
            {lotGrade ? ` (Grade ${lotGrade})` : ""}
          </h4>
        </div>

        {onCancel ? (
          <button
            type="button"
            disabled={isLocked}
            onClick={onCancel}
            className="text-xs font-semibold text-[#567564] hover:text-[#072E1B] cursor-pointer"
          >
            Tutup
          </button>
        ) : null}
      </div>

      {/* Protokol Pemeriksaan Fisik Khusus Segmen Dapur MBG */}
      {isDapurMbg ? (
        <div
          className={cn(
            "rounded-xl border p-3.5 flex items-start gap-2.5 text-xs",
            lotGrade && lotGrade !== "A"
              ? "border-[#D48C2A]/50 bg-[#FDF8EE] text-[#5C3A16]"
              : "border-[#65AF3E]/45 bg-[#EBF4EC]/75 text-[#072E1B]",
          )}
        >
          <CookingPot
            size={17}
            className={
              lotGrade && lotGrade !== "A"
                ? "text-[#B87314] shrink-0 mt-0.5"
                : "text-[#014F2F] shrink-0 mt-0.5"
            }
            aria-hidden="true"
          />
          <div className="space-y-0.5">
            <p className="font-bold">Protokol Pemeriksaan Fisik Dapur MBG</p>
            <p className="leading-relaxed">
              Dapur MBG wajib memastikan bahan pangan memenuhi standar{" "}
              <strong>Grade A panen baru</strong>. Periksa kesegaran fisik, aroma bebas busuk,
              kebersihan permukaan, dan kecocokan timbangan sebelum menyetujui serah terima.
            </p>
          </div>
        </div>
      ) : null}

      {errorBanner ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 border-l-[3px] border-l-red-600 bg-red-50 px-3.5 py-2.5 text-xs text-red-900"
        >
          {errorBanner}
        </div>
      ) : null}

      {/* Decision Radio Cards */}
      <fieldset className="space-y-2" disabled={isLocked}>
        <legend className="text-xs font-semibold text-[#072E1B]">
          Keputusan pemeriksaan fisik barang{" "}
          <span className="text-red-600" aria-hidden="true">
            *
          </span>
        </legend>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <label
            className={cn(
              "relative flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer transition-colors min-h-[64px]",
              decision === "accepted"
                ? "border-[#014F2F] bg-[#EBF4EC]/85 ring-1 ring-[#014F2F]"
                : "border-[#C4DEC9] bg-[#FEFEFE] hover:border-[#65AF3E]",
            )}
          >
            <input
              type="radio"
              name={`inspection-decision-${orderId}`}
              value="accepted"
              checked={decision === "accepted"}
              onChange={() => setDecision("accepted")}
              className="sr-only"
            />
            <span
              className={cn(
                "size-8 rounded-lg inline-flex items-center justify-center shrink-0",
                decision === "accepted"
                  ? "bg-[#014F2F] text-[#FEFEFE]"
                  : "bg-[#EBF4EC] text-[#014F2F]",
              )}
            >
              <CircleCheck size={17} aria-hidden="true" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-bold text-[#072E1B]">
                  Terima Sesuai Grade
                </span>
                {decision === "accepted" ? (
                  <Check size={14} className="text-[#014F2F] shrink-0" aria-hidden="true" />
                ) : null}
              </div>
              <p className="text-[11px] text-[#355242] mt-0.5">
                Kondisi fisik dan timbangan cocok dengan informasi lot.
              </p>
            </div>
          </label>

          <label
            className={cn(
              "relative flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer transition-colors min-h-[64px]",
              decision === "rejected"
                ? "border-red-700 bg-red-50/80 ring-1 ring-red-700"
                : "border-[#C4DEC9] bg-[#FEFEFE] hover:border-red-300",
            )}
          >
            <input
              type="radio"
              name={`inspection-decision-${orderId}`}
              value="rejected"
              checked={decision === "rejected"}
              onChange={() => setDecision("rejected")}
              className="sr-only"
            />
            <span
              className={cn(
                "size-8 rounded-lg inline-flex items-center justify-center shrink-0",
                decision === "rejected"
                  ? "bg-red-700 text-[#FEFEFE]"
                  : "bg-red-50 text-red-700",
              )}
            >
              <CircleX size={17} aria-hidden="true" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-bold text-[#072E1B]">
                  Tolak & Ajukan Bukti
                </span>
                {decision === "rejected" ? (
                  <Check size={14} className="text-red-700 shrink-0" aria-hidden="true" />
                ) : null}
              </div>
              <p className="text-[11px] text-[#355242] mt-0.5">
                Wajib alasan & foto bukti agar lot dapat ditinjau atau turun grade.
              </p>
            </div>
          </label>
        </div>
      </fieldset>

      {decision === "rejected" ? (
        <FormField
          id={`inspection-reason-${orderId}`}
          label="Alasan utama penolakan"
          required
        >
          <select
            id={`inspection-reason-${orderId}`}
            value={reasonCode}
            disabled={isLocked}
            onChange={(event) => setReasonCode(event.target.value as InspectionReasonCode)}
            className={FORM_INPUT_CLASS}
          >
            {INSPECTION_REASON_CODES.map((code) => (
              <option key={code} value={code}>
                {INSPECTION_REASON_LABELS[code]}
              </option>
            ))}
          </select>
        </FormField>
      ) : null}

      {/* Photo Proof Uploader (Mandatory on Reject, Optional Documentation on Accept) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={fileInputId} className="text-xs font-semibold text-[#072E1B]">
            Foto bukti serah terima{" "}
            {decision === "rejected" ? (
              <span className="text-red-600">(wajib minimal 1 foto) *</span>
            ) : (
              <span className="font-normal text-[#567564]">(opsional untuk arsip laporan)</span>
            )}
          </label>
          <span className="font-mono text-[11px] text-[#567564] tabular-nums">
            {photos.length} / {MAX_PHOTOS} foto
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {photos.map((photo, idx) => (
            <div
              key={`${photo.perceptualHash}-${idx}`}
              className="relative size-20 rounded-xl border border-[#C4DEC9] bg-[#EBF4EC] overflow-hidden group"
            >
              <Image
                src={photo.previewUrl}
                alt={`Foto bukti inspeksi ${idx + 1}`}
                fill
                unoptimized
                sizes="80px"
                className="object-cover"
              />
              <button
                type="button"
                disabled={isLocked}
                onClick={() => handleRemovePhoto(idx)}
                aria-label={`Hapus foto bukti ${idx + 1}`}
                className="absolute top-1 right-1 size-6 rounded-md bg-[#072E1B]/80 text-[#FEFEFE] inline-flex items-center justify-center hover:bg-red-700 cursor-pointer"
              >
                <Trash2 size={12} aria-hidden="true" />
              </button>
              <span className="absolute bottom-0 inset-x-0 bg-[#072E1B]/75 px-1 py-0.5 font-mono text-[9px] text-[#FEFEFE] text-center tabular-nums">
                {Math.max(1, Math.round(photo.sizeBytes / 1024))} KB
              </span>
            </div>
          ))}

          {photos.length < MAX_PHOTOS ? (
            <label
              htmlFor={fileInputId}
              className={cn(
                "h-20 px-4 rounded-xl border border-dashed flex flex-col items-center justify-center gap-1 text-xs font-semibold cursor-pointer transition-colors",
                decision === "rejected" && photos.length === 0
                  ? "border-red-400 bg-red-50/50 text-red-900 hover:bg-red-50"
                  : "border-[#C4DEC9] bg-[#EBF4EC]/40 text-[#014F2F] hover:border-[#014F2F] hover:bg-[#EBF4EC]",
                isLocked ? "opacity-60 pointer-events-none" : "",
              )}
            >
              {isCompressing ? (
                <>
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                  <span className="text-[11px]">Mengompresi...</span>
                </>
              ) : (
                <>
                  <Camera size={17} aria-hidden="true" />
                  <span className="text-[11px]">Potret / Unggah Foto</span>
                </>
              )}
              <input
                id={fileInputId}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                multiple
                disabled={isLocked}
                onChange={(event) => {
                  void handleFileSelection(event);
                }}
                className="sr-only"
              />
            </label>
          ) : null}
        </div>

        <p className="text-[11px] text-[#567564]">
          Foto dikompresi otomatis di perangkat Anda dan disimpan privat untuk audit penyelesaian
          transaksi serta kalibrasi akurasi AI Gemini.
        </p>
      </div>

      <FormField
        id={`inspection-notes-${orderId}`}
        label={
          decision === "rejected"
            ? "Catatan detail kondisi fisik"
            : "Catatan serah terima (opsional)"
        }
      >
        <textarea
          id={`inspection-notes-${orderId}`}
          rows={2}
          maxLength={500}
          disabled={isLocked}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder={
            decision === "rejected"
              ? "Jelaskan bagian yang tidak sesuai, misal 12 kg bagian bawah kotak memar berair..."
              : "Contoh: Diterima pagi pukul 06.30 WIB dalam kondisi segar..."
          }
          className="w-full rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] px-3.5 py-2.5 text-sm text-[#072E1B] placeholder:text-[#567564]/70 focus-visible:outline-none focus-visible:border-[#014F2F]"
        />
      </FormField>

      <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
        {onCancel ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isLocked}
            onClick={onCancel}
          >
            Batal
          </Button>
        ) : null}

        <Button
          type="submit"
          variant={decision === "rejected" ? "secondary" : "primary"}
          size="md"
          disabled={isLocked || (decision === "rejected" && photos.length === 0)}
          className={
            decision === "rejected"
              ? "border-red-700 bg-red-700 text-[#FEFEFE] hover:bg-red-800"
              : undefined
          }
          leadingIcon={
            isLocked ? (
              <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            ) : decision === "accepted" ? (
              <CircleCheck size={16} aria-hidden="true" />
            ) : (
              <CircleX size={16} aria-hidden="true" />
            )
          }
        >
          {isPending
            ? "Menyimpan Inspeksi..."
            : decision === "accepted"
              ? "Konfirmasi Terima Barang"
              : "Kirim Penolakan & Bukti Foto"}
        </Button>
      </div>
    </form>
  );
}
