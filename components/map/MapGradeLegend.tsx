/**
 * @file MapGradeLegend Component - Interactive bottom-right map legend explaining Grade A-D criteria, target buyer segments, and reference price tiers.
 */

"use client";

import { ChevronDown, Info, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { GRADE_ORDER, GRADES } from "@/constants/grades";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { Grade } from "@/types/domain";

const GRADE_BADGE_BG: Readonly<Record<Grade, string>> = {
  A: "bg-[#2E7D32] text-[#FEFEFE]",
  B: "bg-[#014F2F] text-[#FEFEFE]",
  C: "bg-[#B4690E] text-[#FEFEFE]",
  D: "bg-[#7A492D] text-[#FEFEFE]",
};

export function MapGradeLegend() {
  const prefersReducedMotion = useReducedMotion();
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!expanded) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setExpanded(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [expanded]);

  return (
    <div className="pointer-events-auto absolute bottom-8 right-3 z-20 flex flex-col items-end">
      <AnimatePresence>
        {expanded ? (
          <motion.section
            id="map-grade-legend-panel"
            aria-label="Panduan mutu Grade A sampai D"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98 }}
            transition={prefersReducedMotion ? { duration: 0.1 } : spring.snappy}
            className="mb-2 w-[310px] sm:w-[348px] max-w-[calc(100vw-24px)] rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE]/96 backdrop-blur-md shadow-[0_18px_40px_-12px_rgba(7,46,27,0.22)] overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#DCECE0] bg-[#EBF4EC]/70 px-3.5 py-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <Info size={14} className="text-[#014F2F] shrink-0" aria-hidden="true" />
                <h2 className="font-display text-xs font-bold tracking-tight text-[#072E1B] truncate">
                  Panduan Mutu Grade A–D
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                aria-label="Tutup panduan Grade A sampai D"
                className="inline-flex size-6 items-center justify-center rounded-lg text-[#4A6857] hover:bg-[#DCECE0] hover:text-[#072E1B] transition-colors cursor-pointer"
              >
                <X size={13} aria-hidden="true" />
              </button>
            </div>

            <ul className="divide-y divide-[#EBF4EC] max-h-[55vh] overflow-y-auto">
              {GRADE_ORDER.map((grade) => {
                const meta = GRADES[grade];
                const pricePct = Math.round(meta.priceMultiplier * 100);
                return (
                  <li key={grade} className="px-3.5 py-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn(
                            "inline-flex size-5 shrink-0 items-center justify-center rounded-md font-mono text-[11px] font-bold",
                            GRADE_BADGE_BG[grade],
                          )}
                        >
                          {grade}
                        </span>
                        <span className="text-xs font-bold text-[#072E1B] truncate">
                          {meta.label}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] font-semibold text-[#4A6857] bg-[#EBF4EC] border border-[#DCECE0] rounded px-1.5 py-0.5 shrink-0">
                        ~{pricePct}% acuan
                      </span>
                    </div>

                    <p className="text-[11px] leading-snug text-[#355242]">
                      {meta.shortCondition}.
                    </p>

                    <p className="text-[11px] leading-snug text-[#4A6857]">
                      <span className="font-semibold text-[#014F2F]">Untuk: </span>
                      {meta.destinations.join(", ")}
                    </p>
                  </li>
                );
              })}
            </ul>
          </motion.section>
        ) : null}
      </AnimatePresence>

      <button
        type="button"
        aria-expanded={expanded}
        aria-controls="map-grade-legend-panel"
        onClick={() => setExpanded((prev) => !prev)}
        className={cn(
          "inline-flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-semibold shadow-[0_8px_24px_-6px_rgba(7,46,27,0.18)] backdrop-blur-md transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#014F2F]",
          expanded
            ? "border-[#014F2F] bg-[#014F2F] text-[#FEFEFE]"
            : "border-[#C4DEC9] bg-[#FEFEFE]/95 text-[#072E1B] hover:border-[#014F2F]/60 hover:bg-[#EBF4EC]/95",
        )}
      >
        <span className="inline-flex items-center gap-1.5" aria-hidden="true">
          {GRADE_ORDER.map((grade) => (
            <span
              key={grade}
              className="inline-flex items-center gap-1 font-mono text-[10px] font-bold"
            >
              <span
                className={cn(
                  "size-2 rounded-full",
                  expanded && "ring-1 ring-[#FEFEFE]/60",
                )}
                style={{ backgroundColor: GRADES[grade].hexColor }}
              />
              <span>{grade}</span>
            </span>
          ))}
        </span>

        <span
          className={cn("h-3.5 w-px", expanded ? "bg-[#FEFEFE]/25" : "bg-[#C4DEC9]")}
          aria-hidden="true"
        />

        <span className="inline-flex items-center gap-1">
          <Info
            size={13}
            className={expanded ? "text-[#8FD16A]" : "text-[#014F2F]"}
            aria-hidden="true"
          />
          <span className="hidden sm:inline">Info Grade</span>
          <ChevronDown
            size={13}
            aria-hidden="true"
            className={cn(
              "transition-transform duration-200",
              expanded ? "rotate-0 text-[#FEFEFE]" : "rotate-180 text-[#4A6857]",
            )}
          />
        </span>
      </button>
    </div>
  );
}
