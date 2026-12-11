/**
 * @file ReferencePriceForm Component - Admin form for creating or updating daily regional commodity reference prices and supply factors.
 */

"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { upsertReferencePrice } from "@/actions/admin";
import { FORM_INPUT_CLASS, FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/Button";

export interface ReferenceCommodityOption {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
}

export interface ReferencePriceFormProps {
  readonly commodities: readonly ReferenceCommodityOption[];
  readonly defaultEffectiveDate: string;
}

const REGENCY_PRESETS = [
  "Kota Semarang",
  "Kabupaten Semarang",
  "Kota Salatiga",
  "Kabupaten Kendal",
  "Kabupaten Demak",
] as const;

export function ReferencePriceForm({
  commodities,
  defaultEffectiveDate,
}: ReferencePriceFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [commodityId, setCommodityId] = useState(commodities[0]?.id ?? "");
  const [regency, setRegency] = useState("Kota Semarang");
  const [pricePerKg, setPricePerKg] = useState("8500");
  const [supplyFactor, setSupplyFactor] = useState("1.00");
  const [effectiveDate, setEffectiveDate] = useState(defaultEffectiveDate);
  const [formError, setFormError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setFormError(null);

    startTransition(async () => {
      const result = await upsertReferencePrice({
        commodityId,
        regency,
        pricePerKg: Number(pricePerKg),
        supplyFactor: Number(supplyFactor),
        effectiveDate,
      });

      if (!result.ok) {
        setFormError(result.error.message);
        toast.error(result.error.message);
        return;
      }

      toast.success("Harga acuan komoditas berhasil diperbarui.");
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] p-5 sm:p-6 space-y-4"
    >
      <div className="pb-3 border-b border-[#C4DEC9]/70 space-y-0.5">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#014F2F]">
          Input / Perbarui Harga Acuan
        </p>
        <p className="text-xs text-[#567564]">
          Harga ini langsung menjadi dasar perhitungan mesin harga pada posting lot berikutnya.
        </p>
      </div>

      {formError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 border-l-[3px] border-l-red-600 bg-red-50 px-3.5 py-2.5 text-xs text-red-900"
        >
          {formError}
        </div>
      ) : null}

      <FormField id="ref-commodity" label="Komoditas" required>
        <select
          id="ref-commodity"
          value={commodityId}
          disabled={isPending || commodities.length === 0}
          onChange={(event) => setCommodityId(event.target.value)}
          className={FORM_INPUT_CLASS}
        >
          {commodities.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </FormField>

      <div className="space-y-2">
        <FormField id="ref-regency" label="Kabupaten / Kota" required>
          <input
            id="ref-regency"
            type="text"
            required
            disabled={isPending}
            value={regency}
            onChange={(event) => setRegency(event.target.value)}
            placeholder="Contoh: Kota Semarang"
            className={FORM_INPUT_CLASS}
          />
        </FormField>

        <div className="flex flex-wrap gap-1.5">
          {REGENCY_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              disabled={isPending}
              onClick={() => setRegency(preset)}
              className="rounded-md border border-[#C4DEC9] bg-[#EBF4EC]/60 px-2 py-1 text-[11px] font-medium text-[#014F2F] hover:bg-[#EBF4EC] cursor-pointer transition-colors"
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <FormField id="ref-price" label="Harga acuan (Rp/kg)" required>
          <input
            id="ref-price"
            type="number"
            min="100"
            step="50"
            required
            disabled={isPending}
            value={pricePerKg}
            onChange={(event) => setPricePerKg(event.target.value)}
            className={FORM_INPUT_CLASS}
          />
        </FormField>

        <FormField
          id="ref-supply"
          label="Faktor pasokan"
          required
          hint="0,50 (melimpah) s.d. 1,50 (langka)"
        >
          <input
            id="ref-supply"
            type="number"
            min="0.5"
            max="1.5"
            step="0.05"
            required
            disabled={isPending}
            value={supplyFactor}
            onChange={(event) => setSupplyFactor(event.target.value)}
            className={FORM_INPUT_CLASS}
          />
        </FormField>

        <FormField id="ref-date" label="Tanggal efektif" required>
          <input
            id="ref-date"
            type="date"
            required
            disabled={isPending}
            value={effectiveDate}
            onChange={(event) => setEffectiveDate(event.target.value)}
            className={FORM_INPUT_CLASS}
          />
        </FormField>
      </div>

      <div className="pt-1">
        <Button
          type="submit"
          variant="primary"
          size="md"
          disabled={isPending || commodities.length === 0}
          className="w-full sm:w-auto"
          leadingIcon={
            isPending ? (
              <Loader2 size={15} className="animate-spin" aria-hidden="true" />
            ) : (
              <Save size={15} aria-hidden="true" />
            )
          }
        >
          {isPending ? "Menyimpan..." : "Simpan Harga Acuan"}
        </Button>
      </div>
    </form>
  );
}
