/**
 * @file AdminMetricCard Component - Crisp operational KPI card with tabular monospace figures, real-data emphasis, and optional drill-down link.
 */

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { WithClassName } from "@/types/common";

export interface AdminMetricCardProps extends WithClassName {
  readonly label: string;
  readonly value: string;
  readonly hint: string;
  readonly icon: LucideIcon;
  readonly tone?: "default" | "accent" | "warning";
  readonly href?: string;
  readonly actionLabel?: string;
}

const TONE_CLASSES: Readonly<
  Record<"default" | "accent" | "warning", { readonly card: string; readonly icon: string }>
> = {
  default: {
    card: "border-[#C4DEC9] bg-[#FEFEFE]",
    icon: "bg-[#EBF4EC] text-[#014F2F]",
  },
  accent: {
    card: "border-[#65AF3E]/45 bg-[#EBF4EC]/55",
    icon: "bg-[#014F2F] text-[#FEFEFE]",
  },
  warning: {
    card: "border-[#D48C2A]/45 bg-[#FDF8EE]",
    icon: "bg-[#D48C2A]/15 text-[#8C5A10]",
  },
};

export function AdminMetricCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
  href,
  actionLabel,
  className,
}: AdminMetricCardProps) {
  const toneStyle = TONE_CLASSES[tone];

  return (
    <article
      className={cn(
        "rounded-2xl border p-5 flex flex-col justify-between gap-4",
        toneStyle.card,
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#355242]">
            {label}
          </p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#072E1B] tabular-nums tracking-tight">
            {value}
          </p>
        </div>

        <span
          className={cn(
            "size-10 rounded-xl inline-flex items-center justify-center shrink-0",
            toneStyle.icon,
          )}
        >
          <Icon size={18} aria-hidden="true" />
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#C4DEC9]/65 text-xs">
        <p className="text-[#567564] leading-snug">{hint}</p>
        {href && actionLabel ? (
          <Link
            href={href}
            className="inline-flex items-center gap-1 font-semibold text-[#014F2F] hover:text-[#65AF3E] shrink-0"
          >
            <span>{actionLabel}</span>
            <ArrowUpRight size={13} aria-hidden="true" />
          </Link>
        ) : null}
      </div>
    </article>
  );
}
