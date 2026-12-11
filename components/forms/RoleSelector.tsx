/**
 * @file RoleSelector Component - Crisp two-column role selector for Petani (farmer) vs Pembeli (buyer) registration.
 */

"use client";

import { Check, Store, Tractor } from "lucide-react";
import { cn } from "@/lib/utils";

export type SelectableRole = "farmer" | "buyer";

export interface RoleSelectorProps {
  readonly value: SelectableRole;
  readonly onChange: (role: SelectableRole) => void;
  readonly disabled?: boolean;
}

const ROLE_OPTIONS = [
  {
    value: "farmer" as const,
    title: "Petani / Penjual",
    description: "Potret panen, grading Gemini, dan tampilkan lokasi di peta.",
    icon: Tractor,
  },
  {
    value: "buyer" as const,
    title: "Pembeli Sayur",
    description: "Cari penjual di peta, filter grade A–D, dan pesan langsung.",
    icon: Store,
  },
] as const;

export function RoleSelector({ value, onChange, disabled = false }: RoleSelectorProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Pilih peran akun"
      className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
    >
      {ROLE_OPTIONS.map((option) => {
        const Icon = option.icon;
        const selected = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              "relative text-left rounded-xl border p-3.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#65AF3E]",
              selected
                ? "border-[#014F2F] bg-[#EBF4EC]"
                : "border-[#C4DEC9] bg-[#FEFEFE] hover:border-[#0B6B3A]/60",
              disabled && "opacity-60 pointer-events-none",
            )}
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-2">
                <Icon
                  size={17}
                  className={selected ? "text-[#014F2F]" : "text-[#567564]"}
                  aria-hidden="true"
                />
                <span className="font-semibold text-sm text-[#072E1B]">{option.title}</span>
              </div>
              <span
                className={cn(
                  "size-4 rounded-full border inline-flex items-center justify-center shrink-0",
                  selected
                    ? "border-[#014F2F] bg-[#014F2F] text-[#FEFEFE]"
                    : "border-[#C4DEC9] bg-[#FEFEFE]",
                )}
              >
                {selected ? <Check size={11} aria-hidden="true" /> : null}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#355242]">{option.description}</p>
          </button>
        );
      })}
    </div>
  );
}
