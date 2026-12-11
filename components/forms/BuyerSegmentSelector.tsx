/**
 * @file BuyerSegmentSelector Component - Reusable select dropdown bound to canonical BUYER_SEGMENTS for buyer onboarding and profile settings.
 */

"use client";

import { BUYER_SEGMENTS } from "@/constants/segments";
import { FORM_INPUT_CLASS } from "@/components/forms/FormField";
import { cn } from "@/lib/utils";
import type { BuyerSegmentId } from "@/types/domain";

export interface BuyerSegmentSelectorProps {
  readonly id: string;
  readonly value: BuyerSegmentId | "";
  readonly onChange: (value: BuyerSegmentId | "") => void;
  readonly disabled?: boolean;
  readonly className?: string;
}

export function BuyerSegmentSelector({
  id,
  value,
  onChange,
  disabled = false,
  className,
}: BuyerSegmentSelectorProps) {
  return (
    <select
      id={id}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value as BuyerSegmentId | "")}
      className={cn(FORM_INPUT_CLASS, className)}
    >
      <option value="">Pilih segmen pembeli (opsional)</option>
      {BUYER_SEGMENTS.map((segment) => (
        <option key={segment.id} value={segment.id}>
          {segment.label} — Grade {segment.acceptedGrades.join("/")}
        </option>
      ))}
    </select>
  );
}
