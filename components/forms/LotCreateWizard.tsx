/**
 * @file LotCreateWizard Component - Asymmetric farmer workflow with post-harvest storage condition selector, viewfinder capture, deep-forest Gemini result panel, and live Grade Price Ladder ledger.
 */

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Loader2,
  MapPin,
  RefreshCw,
  ScanSearch,
  Snowflake,
  Sprout,
  Sun,
  Timer,
  Warehouse,
} from "lucide-react";
import { toast } from "sonner";
import { AiQuotaExceededDialog } from "@/components/forms/AiQuotaExceededDialog";
import { gradeLotWithGemini, type GradeLotActionOutput } from "@/actions/grading";
import { createDraftLot, publishLot } from "@/actions/lots";
import { GradePriceLadderCard } from "@/components/common/GradePriceLadderCard";
import { PriceWaterfallCard } from "@/components/common/PriceWaterfallCard";
import { EmptyState } from "@/components/feedback/EmptyState";
import { DisclaimerBanner } from "@/components/feedback/DisclaimerBanner";
import { CameraCapture } from "@/components/forms/CameraCapture";
import { FORM_INPUT_CLASS, FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/Button";
import { GradeBadge } from "@/components/ui/GradeBadge";
import { AI_CONFIDENCE_DOWNGRADE_NOTE_ID } from "@/constants/ai";
import { STORAGE_CONDITION_ORDER, STORAGE_CONDITIONS } from "@/constants/pricing";
import { APP_ROUTES } from "@/constants/routes";
import { formatHours, formatRupiah } from "@/lib/format";
import type { ProcessedCapturePhoto } from "@/lib/imageClient";
import { cn } from "@/lib/utils";
import type { StorageCondition } from "@/types/domain";

export interface WizardCommodityOption {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
}

export interface WizardLocationOption {
  readonly id: string;
  readonly label: string;
  readonly regency: string;
  readonly district: string | null;
  readonly isPrimary: boolean;
}

export interface LotCreateWizardProps {
  readonly commodities: readonly WizardCommodityOption[];
  readonly locations: readonly WizardLocationOption[];
  readonly aiQuota: { readonly dailyLimit: number; readonly remaining: number };
  readonly defaultHarvestedAt: string;
}

const COMMODITY_ALIASES: Record<string, string> = { cabe: "cabai", kol: "kubis" };

function matchCommodity(
  list: readonly WizardCommodityOption[],
  query: string,
): WizardCommodityOption | undefined {
  const raw = query.trim().toLowerCase();
  if (!raw) return undefined;
  const q = COMMODITY_ALIASES[raw] ?? raw;
  const name = (c: WizardCommodityOption) => c.name.toLowerCase();
  return (
    list.find((c) => name(c) === q || c.slug === q) ??
    list.find((c) => name(c).startsWith(q) || c.slug.startsWith(q)) ??
    list.find((c) => name(c).includes(q))
  );
}

function StorageConditionIcon({ condition }: { readonly condition: StorageCondition }) {
  if (condition === "cold_storage") {
    return <Snowflake size={17} aria-hidden="true" />;
  }
  if (condition === "open_heat") {
    return <Sun size={17} aria-hidden="true" />;
  }
  return <Warehouse size={17} aria-hidden="true" />;
}

export function LotCreateWizard({
  commodities,
  locations,
  aiQuota,
  defaultHarvestedAt,
}: LotCreateWizardProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [remainingAiQuota, setRemainingAiQuota] = useState(aiQuota.remaining);
  const [isQuotaDialogOpen, setQuotaDialogOpen] = useState(aiQuota.remaining <= 0);
  const closeQuotaDialog = useCallback(() => setQuotaDialogOpen(false), []);

  const [photo, setPhoto] = useState<ProcessedCapturePhoto | null>(null);
  const [commodityId, setCommodityId] = useState(commodities[0]?.id ?? "");
  const [commodityQuery, setCommodityQuery] = useState(commodities[0]?.name ?? "");
  const [locationId, setLocationId] = useState(
    locations.find((loc) => loc.isPrimary)?.id ?? locations[0]?.id ?? "",
  );
  const [variety, setVariety] = useState("");
  const [farmerNotes, setFarmerNotes] = useState("");
  const [weightKg, setWeightKg] = useState("50");
  const [harvestedAtLocal, setHarvestedAtLocal] = useState(defaultHarvestedAt);
  const [storageCondition, setStorageCondition] =
    useState<StorageCondition>("shaded_room");

  const [draftLotId, setDraftLotId] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [gradingOutput, setGradingOutput] = useState<GradeLotActionOutput | null>(null);
  const [estimatedNextGradeAt, setEstimatedNextGradeAt] = useState<string | null>(null);

  const [finalPrice, setFinalPrice] = useState<string>("");
  const [confirmBelowFloor, setConfirmBelowFloor] = useState(false);
  const [agreeAutoPriceDecay, setAgreeAutoPriceDecay] = useState(true);

  if (locations.length === 0) {
    return (
      <EmptyState
        bordered
        icon={MapPin}
        title="Tentukan titik lokasi penjual dulu"
        description="Agar pembeli dapat melihat lokasi penjualan Anda sebagai marker di peta SINTAS, simpan minimal satu titik lokasi di halaman Profil."
        action={
          <Link
            href={APP_ROUTES.PROFILE}
            className="inline-flex items-center gap-2 rounded-xl bg-[#014F2F] px-5 py-2.5 text-sm font-semibold text-[#FEFEFE] hover:bg-[#072E1B]"
          >
            <span>Atur Lokasi di Profil</span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        }
      />
    );
  }

  if (commodities.length === 0) {
    return (
      <EmptyState
        bordered
        icon={Sprout}
        title="Belum ada komoditas yang aktif"
        description="Daftar komoditas sayur belum tersedia sehingga lot belum bisa diposting. Hubungi admin Nirsisa atau coba lagi nanti."
      />
    );
  }

  function runGeminiGrading(targetLotId: string): void {
    setAiError(null);
    startTransition(async () => {
      const gradeRes = await gradeLotWithGemini(targetLotId, farmerNotes);
      if (!gradeRes.ok) {
        if (gradeRes.error.code === "QUOTA_EXCEEDED") {
          setRemainingAiQuota(0);
          setQuotaDialogOpen(true);
        }
        setAiError(gradeRes.error.message);
        toast.error(gradeRes.error.message);
        return;
      }

      setRemainingAiQuota((value) => Math.max(0, value - 1));
      setGradingOutput(gradeRes.data);
      if (gradeRes.data.grading.status === "graded" && gradeRes.data.pricing) {
        const freshHours = Math.max(1, gradeRes.data.grading.remainingFreshHours);
        setEstimatedNextGradeAt(
          new Date(Date.now() + freshHours * 60 * 60 * 1000).toISOString(),
        );
        setFinalPrice(String(gradeRes.data.pricing.recommendedPricePerKg));
        setConfirmBelowFloor(false);
        setAgreeAutoPriceDecay(true);
        toast.success("Penilaian AI selesai!");
      } else {
        setEstimatedNextGradeAt(null);
        setDraftLotId(null); // draf sudah dihapus server, tidak masuk Lot Saya
        toast.error("Foto ditolak AI dan tidak disimpan. Silakan potret ulang.");
      }
    });
  }

  function handleUploadAndGrade(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (remainingAiQuota <= 0) {
      setQuotaDialogOpen(true);
      return;
    }
    if (!photo) {
      toast.error("Silakan potret panen menggunakan kamera terlebih dahulu.");
      return;
    }
    if (!commodityId) {
      toast.error("Komoditas belum dikenali. Ketik nama sayur dan pilih dari saran.");
      return;
    }

    setAiError(null);
    setGradingOutput(null);

    startTransition(async () => {
      const formData = new FormData();
      formData.set("photo", photo.file);
      formData.set("commodityId", commodityId);
      formData.set("locationId", locationId);
      formData.set("variety", variety);
      formData.set("initialWeightKg", weightKg);
      formData.set("harvestedAt", new Date(harvestedAtLocal).toISOString());
      formData.set("storageCondition", storageCondition);
      formData.set("perceptualHash", photo.perceptualHash);
      formData.set("widthPx", String(photo.widthPx));
      formData.set("heightPx", String(photo.heightPx));

      const draftRes = await createDraftLot(formData);
      if (!draftRes.ok) {
        if (draftRes.error.code === "QUOTA_EXCEEDED") {
          setRemainingAiQuota(0);
          setQuotaDialogOpen(true);
        }
        toast.error(draftRes.error.message);
        return;
      }

      setDraftLotId(draftRes.data.lotId);
      runGeminiGrading(draftRes.data.lotId);
    });
  }

  function handlePublish(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!gradingOutput) {
      return;
    }

    const numericPrice = Number(finalPrice);
    startTransition(async () => {
      const result = await publishLot({
        lotId: gradingOutput.lotId,
        finalPricePerKg: numericPrice,
        confirmBelowFloor,
        agreeAutoPriceDecay,
      });

      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      toast.success("Lot panen berhasil tayang real-time di peta SINTAS!");
      router.push(APP_ROUTES.MAP);
      router.refresh();
    });
  }

  const evaluated = gradingOutput?.grading;
  const pricing = gradingOutput?.pricing ?? null;
  const activeStorageCondition = gradingOutput?.storageCondition ?? storageCondition;
  const activeStorageMeta = STORAGE_CONDITIONS[activeStorageCondition];
  const numericFinalPrice = Number(finalPrice) || 0;
  const numericWeightKg = Number(weightKg) || 0;
  const isBelowFloor =
    pricing !== null && numericFinalPrice > 0 && numericFinalPrice < pricing.floorPricePerKg;
  const currentStep = evaluated?.status === "graded" ? 2 : 1;

  return (
    <div className="space-y-6">
      {/* Horizontal Architectural Step Rail */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C4DEC9] bg-[#EBF4EC]/50 px-4 py-3">
        <ol className="flex items-center gap-4 sm:gap-6 text-xs">
          <li className="flex items-center gap-2">
            <span
              className={cn(
                "size-6 rounded-md font-mono text-[11px] font-bold inline-flex items-center justify-center",
                currentStep === 1
                  ? "bg-[#014F2F] text-[#FEFEFE]"
                  : "bg-[#65AF3E] text-[#FEFEFE]",
              )}
            >
              01
            </span>
            <span className="font-semibold text-[#072E1B]">Foto, Suhu Simpan & Data Lot</span>
          </li>
          <li className="h-px w-6 bg-[#C4DEC9]" aria-hidden="true" />
          <li className="flex items-center gap-2">
            <span
              className={cn(
                "size-6 rounded-md font-mono text-[11px] font-bold inline-flex items-center justify-center",
                currentStep === 2
                  ? "bg-[#014F2F] text-[#FEFEFE]"
                  : "border border-[#C4DEC9] bg-[#FEFEFE] text-[#567564]",
              )}
            >
              02
            </span>
            <span
              className={
                currentStep === 2 ? "font-semibold text-[#072E1B]" : "text-[#567564]"
              }
            >
              Grade AI Tangga Harga & Tayang
            </span>
          </li>
        </ol>

        <span className="font-mono text-xs font-semibold text-[#014F2F] tabular-nums">
          Kuota AI hari ini: {remainingAiQuota}/{aiQuota.dailyLimit}
        </span>
      </div>

      {!evaluated || evaluated.status === "rejected_photo" ? (
        <form onSubmit={handleUploadAndGrade} className="space-y-5">
          {evaluated?.status === "rejected_photo" ? (
            <div
              role="alert"
              className="rounded-lg border border-red-200 border-l-[3px] border-l-red-600 bg-red-50 p-4 space-y-1 text-xs text-red-900"
            >
              <p className="font-semibold">
                Foto ditolak AI (terdeteksi: {evaluated.detectedCommodity})
              </p>
              <p>{evaluated.rejectionMessageId}</p>
            </div>
          ) : null}

          {aiError && draftLotId ? (
            <div
              role="alert"
              className="rounded-lg border border-[#D48C2A]/40 border-l-[3px] border-l-[#D48C2A] bg-[#FDF8EE] p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#5C3A16]"
            >
              <p>{aiError}</p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={isPending}
                onClick={() => runGeminiGrading(draftLotId)}
                leadingIcon={<RefreshCw size={14} aria-hidden="true" />}
              >
                Nilai Ulang dengan AI
              </Button>
            </div>
          ) : null}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-2">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#355242]">
                1. Bukti Foto Panen
              </p>
              <CameraCapture
                value={photo}
                onChange={(nextPhoto) => {
                  setPhoto(nextPhoto);
                  setDraftLotId(null);
                  setGradingOutput(null);
                }}
                disabled={isPending}
              />
            </div>

            <div className="lg:col-span-7 rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] p-5 sm:p-6 space-y-5">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#355242]">
                2. Detail Lot, Kondisi Simpan & Marker Peta
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField id="lot-commodity" label="Komoditas" required>
                  <input
                    id="lot-commodity"
                    type="text"
                    list="lot-commodity-options"
                    required
                    autoComplete="off"
                    disabled={isPending}
                    value={commodityQuery}
                    onChange={(event) => {
                      setCommodityQuery(event.target.value);
                      setCommodityId(matchCommodity(commodities, event.target.value)?.id ?? "");
                    }}
                    placeholder="Ketik: kol, cabai, tomat..."
                    aria-invalid={commodityQuery.trim() !== "" && !commodityId}
                    className={FORM_INPUT_CLASS}
                  />
                  <datalist id="lot-commodity-options">
                    {commodities.map((item) => (
                      <option key={item.id} value={item.name} />
                    ))}
                  </datalist>
                  <p className="mt-1 text-[11px] text-[#567564]">
                    {commodityId ? (
                      <>
                        Terdeteksi:{" "}
                        <strong className="text-[#014F2F]">
                          {commodities.find((item) => item.id === commodityId)?.name}
                        </strong>
                      </>
                    ) : commodityQuery.trim() ? (
                      <span className="text-red-700">
                        Komoditas belum dikenali. Pilih dari saran yang muncul.
                      </span>
                    ) : (
                      "Ketik nama sayur, lalu pilih dari saran."
                    )}
                  </p>
                </FormField>

                <FormField id="lot-variety" label="Varietas (opsional)">
                  <input
                    id="lot-variety"
                    type="text"
                    disabled={isPending}
                    value={variety}
                    onChange={(event) => setVariety(event.target.value)}
                    placeholder="Contoh: Servo F1 / TM 999"
                    maxLength={80}
                    className={FORM_INPUT_CLASS}
                  />
                </FormField>

                <FormField id="lot-weight" label="Berat tersedia (kg)" required>
                  <input
                    id="lot-weight"
                    type="number"
                    min="1"
                    step="0.5"
                    required
                    disabled={isPending}
                    value={weightKg}
                    onChange={(event) => setWeightKg(event.target.value)}
                    className={FORM_INPUT_CLASS}
                  />
                </FormField>

                <FormField id="lot-harvested" label="Waktu panen" required>
                  <input
                    id="lot-harvested"
                    type="datetime-local"
                    required
                    disabled={isPending}
                    value={harvestedAtLocal}
                    onChange={(event) => setHarvestedAtLocal(event.target.value)}
                    className={FORM_INPUT_CLASS}
                  />
                </FormField>
              </div>

              {/* Post-Harvest Storage Condition Selector */}
              <fieldset className="space-y-2" disabled={isPending}>
                <legend className="text-xs font-semibold text-[#072E1B]">
                  Kondisi penyimpanan pascapanen saat ini{" "}
                  <span className="text-red-600" aria-hidden="true">
                    *
                  </span>
                </legend>
                <p className="text-[11px] text-[#567564]">
                  Menentukan akurasi estimasi sisa jam segar oleh AI dan jadwal transisi
                  grade otomatis di peta.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  {STORAGE_CONDITION_ORDER.map((conditionKey) => {
                    const meta = STORAGE_CONDITIONS[conditionKey];
                    const isSelected = storageCondition === conditionKey;

                    return (
                      <label
                        key={conditionKey}
                        className={cn(
                          "relative flex flex-col justify-between gap-2.5 rounded-xl border p-3.5 cursor-pointer transition-colors min-h-[104px]",
                          isSelected
                            ? "border-[#014F2F] bg-[#EBF4EC]/85 ring-1 ring-[#014F2F]"
                            : "border-[#C4DEC9] bg-[#FEFEFE] hover:border-[#65AF3E] hover:bg-[#EBF4EC]/30",
                          isPending ? "opacity-60 cursor-not-allowed" : "",
                        )}
                      >
                        <input
                          type="radio"
                          name="storageCondition"
                          value={conditionKey}
                          checked={isSelected}
                          disabled={isPending}
                          onChange={() => setStorageCondition(conditionKey)}
                          className="sr-only"
                        />

                        <div className="flex items-start justify-between gap-2">
                          <span
                            className={cn(
                              "size-8 rounded-lg inline-flex items-center justify-center shrink-0",
                              isSelected
                                ? "bg-[#014F2F] text-[#FEFEFE]"
                                : "bg-[#EBF4EC] text-[#014F2F]",
                            )}
                          >
                            <StorageConditionIcon condition={conditionKey} />
                          </span>

                          <span
                            className={cn(
                              "rounded-md px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums",
                              isSelected
                                ? "bg-[#014F2F] text-[#FEFEFE]"
                                : "border border-[#C4DEC9] bg-[#FEFEFE] text-[#355242]",
                            )}
                          >
                            {meta.multiplier.toFixed(2).replace(".", ",")}x
                          </span>
                        </div>

                        <div className="space-y-0.5">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-bold text-[#072E1B]">
                              {meta.shortLabel}
                            </span>
                            {isSelected ? (
                              <Check
                                size={14}
                                className="text-[#014F2F] shrink-0"
                                aria-hidden="true"
                              />
                            ) : null}
                          </div>
                          <p className="text-[11px] text-[#355242] leading-snug">
                            {meta.temperatureHint}
                          </p>
                          <p className="font-mono text-[10px] font-semibold text-[#014F2F]">
                            {meta.shelfLifeEffect}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <FormField id="lot-notes" label="Ceritakan kondisi panen Anda (opsional)">
                <textarea
                  id="lot-notes"
                  rows={3}
                  maxLength={500}
                  disabled={isPending}
                  value={farmerNotes}
                  onChange={(event) => setFarmerNotes(event.target.value)}
                  placeholder="Contoh: dipetik pagi tadi, sebagian daun luar sedikit layu, ada 2 buah lecet saat diangkut."
                  className={cn(FORM_INPUT_CLASS, "h-auto min-h-[84px] py-2 resize-y")}
                />
                <p className="mt-1 flex justify-between text-[11px] text-[#567564]">
                  <span>Dibaca AI sebagai konteks tambahan; foto tetap jadi acuan utama.</span>
                  <span className="font-mono tabular-nums">{farmerNotes.length}/500</span>
                </p>
              </FormField>

              <FormField
                id="lot-location"
                label="Titik lokasi marker penjual di peta"
                required
              >
                <select
                  id="lot-location"
                  value={locationId}
                  disabled={isPending}
                  onChange={(event) => setLocationId(event.target.value)}
                  className={FORM_INPUT_CLASS}
                >
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.label} ({[loc.district, loc.regency].filter(Boolean).join(", ")})
                    </option>
                  ))}
                </select>
              </FormField>

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={isPending || (!photo && remainingAiQuota > 0)}
                  className="w-full"
                  leadingIcon={
                    isPending ? (
                      <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <ScanSearch size={18} aria-hidden="true" />
                    )
                  }
                >
                  {isPending ? "Menilai Mutu dengan AI..." : "Nilai Mutu & Hitung Harga"}
                </Button>
              </div>
            </div>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Deep-Forest AI Telemetry + Rincian Mesin Harga */}
          <div className="lg:col-span-6 space-y-4">
            <div className="rounded-2xl bg-[#014F2F] text-[#FEFEFE] p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <GradeBadge grade={evaluated.effectiveGrade} size="lg" />
                  <div>
                    <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#8FD16A]">
                      Hasil Penilaian AI
                    </p>
                    <p className="font-display text-xl font-bold text-[#FEFEFE] mt-0.5">
                      Grade {evaluated.effectiveGrade} ·{" "}
                      <span className="font-mono tabular-nums">{evaluated.confidencePct}%</span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#FEFEFE]/20 bg-[#072E1B]/50 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#D6EBD9] tabular-nums">
                    <StorageConditionIcon condition={activeStorageCondition} />
                    <span>{activeStorageMeta.shortLabel}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B6B3A] px-3 py-1.5 font-mono text-xs font-semibold text-[#FEFEFE] tabular-nums">
                    <Timer size={14} aria-hidden="true" />
                    ±{formatHours(evaluated.remainingFreshHours)}
                  </span>
                </div>
              </div>

              {evaluated.downgradedBySafetyRule ? (
                <div className="flex items-start gap-2 rounded-lg border border-[#D48C2A]/50 bg-[#D48C2A]/15 px-3.5 py-2.5 text-xs text-[#FDF8EE]">
                  <AlertTriangle
                    size={15}
                    className="shrink-0 mt-0.5 text-[#EAB354]"
                    aria-hidden="true"
                  />
                  <p>{AI_CONFIDENCE_DOWNGRADE_NOTE_ID}</p>
                </div>
              ) : null}

              <div className="border-t border-[#FEFEFE]/15 pt-4 space-y-2">
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#D6EBD9]/80">
                  Indikator Visual & Kondisi Simpan
                </p>
                <ul className="space-y-2">
                  {evaluated.reasonsId.map((reason, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs sm:text-sm text-[#FEFEFE]/95"
                    >
                      <Check
                        size={15}
                        className="shrink-0 mt-0.5 text-[#8FD16A]"
                        aria-hidden="true"
                      />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {pricing ? <PriceWaterfallCard pricing={pricing} /> : null}

            <DisclaimerBanner compact />
          </div>

          {/* Right Column: Live Grade Price Ladder (A-D) + Final Publish Form */}
          <div className="lg:col-span-6 space-y-4">
            <GradePriceLadderCard
              currentGrade={evaluated.effectiveGrade}
              currentPricePerKg={
                numericFinalPrice >= 100
                  ? numericFinalPrice
                  : (pricing?.recommendedPricePerKg ?? 1000)
              }
              storageCondition={activeStorageCondition}
              remainingFreshHours={evaluated.remainingFreshHours}
              nextGradeAt={estimatedNextGradeAt}
              weightKg={numericWeightKg > 0 ? numericWeightKg : null}
              mode="preview"
            />

            <form
              onSubmit={handlePublish}
              className="rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] p-5 space-y-4"
            >
              <FormField
                id="lot-final-price"
                label={`Harga Jual Akhir Grade ${evaluated.effectiveGrade} (Rp / kg)`}
                required
                hint={
                  pricing
                    ? `Saran: ${formatRupiah(pricing.recommendedPricePerKg)}/kg · Batas bawah: ${formatRupiah(pricing.floorPricePerKg)}/kg`
                    : undefined
                }
              >
                <input
                  id="lot-final-price"
                  type="number"
                  min="100"
                  step="50"
                  required
                  disabled={isPending}
                  value={finalPrice}
                  onChange={(event) => setFinalPrice(event.target.value)}
                  className={FORM_INPUT_CLASS}
                />
              </FormField>

              <label className="flex items-start gap-2.5 rounded-xl border border-[#C4DEC9] bg-[#EBF4EC]/55 p-3.5 text-xs text-[#072E1B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreeAutoPriceDecay}
                  disabled={isPending}
                  onChange={(event) => setAgreeAutoPriceDecay(event.target.checked)}
                  className="mt-0.5 size-4 accent-[#014F2F]"
                />
                <span>
                  Saya menyetujui <strong>jadwal tangga harga A-D</strong> di atas. Saat masa
                  segar suatu grade habis, grade dan harga jual menyesuaikan otomatis agar panen
                  tetap terserap pembeli tingkat berikutnya.
                </span>
              </label>

              {isBelowFloor && pricing ? (
                <label className="flex items-start gap-2.5 rounded-lg border border-[#D48C2A]/45 bg-[#FDF8EE] p-3 text-xs text-[#5C3A16] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmBelowFloor}
                    disabled={isPending}
                    onChange={(event) => setConfirmBelowFloor(event.target.checked)}
                    className="mt-0.5 size-4 accent-[#B87314]"
                  />
                  <span>
                    Harga di bawah batas bawah biaya (
                    <strong>{formatRupiah(pricing.floorPricePerKg)}/kg</strong>). Saya tetap ingin
                    menayangkan lot ini ke peta.
                  </span>
                </label>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={isPending}
                  onClick={() => {
                    setGradingOutput(null);
                    setEstimatedNextGradeAt(null);
                    setDraftLotId(null);
                    setPhoto(null);
                  }}
                >
                  Mulai Ulang
                </Button>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={
                    isPending ||
                    !agreeAutoPriceDecay ||
                    (isBelowFloor && !confirmBelowFloor)
                  }
                  trailingIcon={
                    isPending ? (
                      <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <ArrowRight size={18} aria-hidden="true" />
                    )
                  }
                >
                  {isPending ? "Menayangkan..." : "Tayangkan ke Peta"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <AiQuotaExceededDialog
        open={isQuotaDialogOpen}
        dailyLimit={aiQuota.dailyLimit}
        onClose={closeQuotaDialog}
      />
    </div>
  );
}
