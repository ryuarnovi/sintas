/**
 * @file FormField Wrapper - Reusable accessible form field with crisp SINTAS hairline borders, label, hint, and validation error.
 */

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { WithClassName } from "@/types/common";

export interface FormFieldProps extends WithClassName {
  readonly id: string;
  readonly label: string;
  readonly required?: boolean;
  readonly hint?: string;
  readonly error?: string;
  readonly children: ReactNode;
}

export function FormField({
  id,
  label,
  required = false,
  hint,
  error,
  className,
  children,
}: FormFieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label
        htmlFor={id}
        className="block text-xs font-semibold tracking-[0.01em] text-[#072E1B]"
      >
        {label}
        {required ? (
          <span className="ml-1 text-[#B87314]" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-xs font-medium text-red-700">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[11px] leading-relaxed text-[#567564]">{hint}</p>
      ) : null}
    </div>
  );
}

export const FORM_INPUT_CLASS =
  "w-full h-11 rounded-lg border border-[#C4DEC9] bg-[#FEFEFE] px-3.5 text-sm text-[#072E1B] placeholder:text-[#567564]/70 transition-colors focus:outline-none focus:border-[#014F2F] focus:ring-2 focus:ring-[#65AF3E]/25 disabled:bg-[#EBF4EC]/50 disabled:opacity-65";
