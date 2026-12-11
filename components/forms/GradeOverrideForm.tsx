/**
 * @file GradeOverrideForm Component - Audited admin override form for correcting AI effective_grade with a mandatory explanation.
 */

"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Loader2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { overrideLotGrade } from "@/actions/admin";
import { FORM_INPUT_CLASS, FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/Button";
import { GRADE_ORDER } from "@/constants/grades";
import type { Grade } from "@/types/domain";

export interface GradeOverrideFormProps {
  readonly lotId: string;
  readonly gradingId: string;
  readonly currentGrade: Grade;
  readonly lotCode: string;
}

export function GradeOverrideForm({
  lotId,
  gradingId,
  currentGrade,
  lotCode,
}: GradeOverrideFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [newGrade, setNewGrade] = useState<Grade>(currentGrade);
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setFormError(null);

    startTransition(async () => {
      const result = await overrideLotGrade({
        lotId,
        gradingId,
        newGrade,
        note,
      });

      if (!result.ok) {
        setFormError(result.error.message);
        toast.error(result.error.message);
        return;
      }

      toast.success(`Grade ${lotCode} dikoreksi ke Grade ${result.data.newGrade}.`);
      setNote("");
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-[#C4DEC9] bg-[#F7FAF7] p-4 space-y-3"
    >
      <div className="flex items-center gap-1.5 text-xs font-bold text-[#014F2F]">
        <ShieldAlert size={14} aria-hidden="true" />
        <span>Koreksi Grade AI ({lotCode})</span>
      </div>

      {formError ? (
        <p role="alert" className="text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {formError}
        </p>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <FormField id={`override-grade-${lotId}`} label="Grade koreksi" required>
          <select
            id={`override-grade-${lotId}`}
            value={newGrade}
            disabled={isPending}
            onChange={(event) => setNewGrade(event.target.value as Grade)}
            className={FORM_INPUT_CLASS}
          >
            {GRADE_ORDER.map((grade) => (
              <option key={grade} value={grade}>
                Grade {grade}
              </option>
            ))}
          </select>
        </FormField>

        <div className="sm:col-span-2">
          <FormField id={`override-note-${lotId}`} label="Alasan koreksi wajib" required>
            <input
              id={`override-note-${lotId}`}
              type="text"
              required
              minLength={5}
              maxLength={400}
              disabled={isPending}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Contoh: Foto menunjukkan ujung daun menguning, mutu sebenarnya Grade B"
              className={FORM_INPUT_CLASS}
            />
          </FormField>
        </div>
      </div>

      <div className="flex justify-end">
        <Button
          type="submit"
          variant="secondary"
          size="sm"
          disabled={isPending || note.trim().length < 5}
          leadingIcon={
            isPending ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : undefined
          }
        >
          {isPending ? "Menyimpan..." : "Terapkan Koreksi Grade"}
        </Button>
      </div>
    </form>
  );
}
