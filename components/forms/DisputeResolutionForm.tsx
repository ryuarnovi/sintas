/**
 * @file DisputeResolutionForm Component - Admin resolution form for rejected orders with optional automatic grade downgrade and lot republishing.
 */

"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { resolveDispute } from "@/actions/admin";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/Button";

export interface DisputeResolutionFormProps {
  readonly orderId: string;
  readonly orderCode: string;
}

export function DisputeResolutionForm({
  orderId,
  orderCode,
}: DisputeResolutionFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [resolutionNote, setResolutionNote] = useState("");
  const [downgradeLot, setDowngradeLot] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setFormError(null);

    startTransition(async () => {
      const result = await resolveDispute({
        orderId,
        resolutionNote,
        downgradeLot,
      });

      if (!result.ok) {
        setFormError(result.error.message);
        toast.error(result.error.message);
        return;
      }

      toast.success(
        result.data.republished
          ? `Sengketa ${orderCode} dicatat dan lot diturunkan grade serta ditayangkan ulang.`
          : `Resolusi sengketa ${orderCode} tercatat di log audit.`,
      );
      setResolutionNote("");
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-[#D48C2A]/45 bg-[#FDF8EE] p-4 space-y-3"
    >
      <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#8C5A10]">
        Resolusi Sengketa ({orderCode})
      </p>

      {formError ? (
        <p role="alert" className="text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {formError}
        </p>
      ) : null}

      <FormField id={`dispute-note-${orderId}`} label="Catatan keputusan admin" required>
        <textarea
          id={`dispute-note-${orderId}`}
          rows={2}
          required
          minLength={5}
          maxLength={500}
          disabled={isPending}
          value={resolutionNote}
          onChange={(event) => setResolutionNote(event.target.value)}
          placeholder="Contoh: Bukti foto pembeli valid, sebagian sayur memar saat angkut. Lot diturunkan ke Grade C untuk peternak."
          className="w-full rounded-xl border border-[#D48C2A]/40 bg-[#FEFEFE] px-3 py-2 text-xs text-[#072E1B] placeholder:text-[#567564]/70 focus-visible:outline-none focus-visible:border-[#014F2F]"
        />
      </FormField>

      <label className="flex items-start gap-2 text-xs text-[#5C3A16] cursor-pointer">
        <input
          type="checkbox"
          checked={downgradeLot}
          disabled={isPending}
          onChange={(event) => setDowngradeLot(event.target.checked)}
          className="mt-0.5 size-4 accent-[#014F2F]"
        />
        <span>
          Turunkan grade lot satu tingkat dan tayangkan ulang otomatis ke peta pembeli berikutnya.
        </span>
      </label>

      <div className="flex justify-end">
        <Button
          type="submit"
          variant="primary"
          size="sm"
          disabled={isPending || resolutionNote.trim().length < 5}
          leadingIcon={
            isPending ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <Check size={14} aria-hidden="true" />
            )
          }
        >
          {isPending ? "Memproses..." : "Catat Resolusi Sengketa"}
        </Button>
      </div>
    </form>
  );
}
