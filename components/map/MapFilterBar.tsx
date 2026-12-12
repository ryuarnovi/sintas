/**
 * @file MapFilterBar Component - Structured agritech filter panel ordered by Grade A-D, Buyer Segment, Distance + GPS, and searchable multi-select Commodity dropdown.
 */

"use client";

import {
  Building2,
  Check,
  ChevronDown,
  Crosshair,
  MapPin,
  RotateCcw,
  Search,
  Sprout,
  Users,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { GRADE_ORDER } from "@/constants/ai";
import { GRADES } from "@/constants/grades";
import { MAP_RADIUS_KM_OPTIONS } from "@/constants/map";
import { BUYER_SEGMENTS } from "@/constants/segments";
import { spring } from "@/lib/motion";
import type { MapCommodityOption } from "@/lib/queries/mapMarkers";
import { cn } from "@/lib/utils";
import type { BuyerSegmentId, Grade } from "@/types/domain";
import type { LotMapFilter } from "@/types/map";

const GRADE_SHORT_CAPTION: Readonly<Record<Grade, string>> = {
  A: "Prima",
  B: "Masak",
  C: "Pakan",
  D: "Kompos",
};

const GRADE_ACTIVE_STYLE: Readonly<Record<Grade, string>> = {
  A: "border-[#2E7D32] bg-[#2E7D32] text-[#FEFEFE] shadow-[0_3px_10px_-3px_rgba(46,125,50,0.5)]",
  B: "border-[#014F2F] bg-[#014F2F] text-[#FEFEFE] shadow-[0_3px_10px_-3px_rgba(1,79,47,0.45)]",
  C: "border-[#B4690E] bg-[#B4690E] text-[#FEFEFE] shadow-[0_3px_10px_-3px_rgba(180,105,14,0.45)]",
  D: "border-[#7A492D] bg-[#7A492D] text-[#FEFEFE] shadow-[0_3px_10px_-3px_rgba(122,73,45,0.45)]",
};

export interface MapFilterBarProps {
  readonly filter: LotMapFilter;
  readonly commodities: readonly MapCommodityOption[];
  readonly regencies: readonly string[];
  readonly farmerQuery: string;
  readonly selectedRegency: string | null;
  readonly hasUserLocation: boolean;
  readonly isLocating: boolean;
  readonly onRequestLocation: () => void;
  readonly onChangeFarmerQuery: (query: string) => void;
  readonly onSelectRegency: (regency: string | null) => void;
  readonly onToggleCommodity: (slug: string) => void;
  readonly onClearCommodities: () => void;
  readonly onToggleGrade: (grade: Grade) => void;
  readonly onSelectSegment: (segment: BuyerSegmentId | null) => void;
  readonly onSelectRadiusKm: (radiusKm: number | null) => void;
  readonly onReset: () => void;
}

export function MapFilterBar({
  filter,
  commodities,
  regencies,
  farmerQuery,
  selectedRegency,
  hasUserLocation,
  isLocating,
  onRequestLocation,
  onChangeFarmerQuery,
  onSelectRegency,
  onToggleCommodity,
  onClearCommodities,
  onToggleGrade,
  onSelectSegment,
  onSelectRadiusKm,
  onReset,
}: MapFilterBarProps) {
  const prefersReducedMotion = useReducedMotion();
  const [commodityMenuOpen, setCommodityMenuOpen] = useState(false);
  const [commodityQuery, setCommodityQuery] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const activeFilterCount =
    filter.grades.length +
    (filter.segment !== null ? 1 : 0) +
    (filter.radiusKm !== null ? 1 : 0) +
    filter.commodities.length +
    (farmerQuery.trim().length > 0 ? 1 : 0) +
    (selectedRegency !== null ? 1 : 0) +
    (filter.minPrice !== null ? 1 : 0) +
    (filter.maxPrice !== null ? 1 : 0);

  const selectedCommodityItems = useMemo(() => {
    const selectedSet = new Set(filter.commodities);
    return commodities.filter((item) => selectedSet.has(item.slug));
  }, [commodities, filter.commodities]);

  const filteredCommodities = useMemo(() => {
    const keyword = commodityQuery.trim().toLowerCase();
    if (!keyword) return commodities;
    return commodities.filter(
      (item) =>
        item.name.toLowerCase().includes(keyword) ||
        item.slug.toLowerCase().includes(keyword),
    );
  }, [commodities, commodityQuery]);

  useEffect(() => {
    if (!commodityMenuOpen) return;

    const focusTimer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 30);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setCommodityMenuOpen(false);
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setCommodityMenuOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [commodityMenuOpen]);

  const commodityTriggerLabel = useMemo(() => {
    if (selectedCommodityItems.length === 0) {
      return `Semua komoditas (${commodities.length})`;
    }
    if (selectedCommodityItems.length <= 2) {
      return selectedCommodityItems.map((item) => item.name).join(", ");
    }
    return `${selectedCommodityItems.length} komoditas dipilih`;
  }, [commodities.length, selectedCommodityItems]);

  return (
    <div className="space-y-2.5">
      {/* 1. Grade A-D Priority Selector */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#4A6857]">
            Filter Mutu (Grade)
          </span>
          {activeFilterCount > 0 ? (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-[#014F2F] hover:bg-[#DCECE0]/80 transition-colors cursor-pointer"
            >
              <RotateCcw size={11} aria-hidden="true" />
              <span>Reset ({activeFilterCount})</span>
            </button>
          ) : null}
        </div>

        <div
          role="group"
          aria-label="Filter mutu grade A sampai D"
          className="grid grid-cols-4 gap-1.5"
        >
          {GRADE_ORDER.map((grade) => {
            const active = filter.grades.includes(grade);
            const meta = GRADES[grade];
            return (
              <button
                key={grade}
                type="button"
                aria-pressed={active}
                title={`Grade ${grade}: ${meta.label}`}
                onClick={() => onToggleGrade(grade)}
                className={cn(
                  "flex flex-col items-center justify-center rounded-xl border px-2 py-2 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#014F2F]",
                  active
                    ? GRADE_ACTIVE_STYLE[grade]
                    : "border-[#C4DEC9] bg-[#FEFEFE] text-[#072E1B] hover:border-[#0B6B3A]/60 hover:bg-[#EBF4EC]/55",
                )}
              >
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold leading-none">
                  <span
                    className={cn(
                      "size-2 rounded-full shrink-0",
                      active && "ring-1 ring-[#FEFEFE]/70",
                    )}
                    style={{
                      backgroundColor: active ? "#FEFEFE" : meta.hexColor,
                    }}
                    aria-hidden="true"
                  />
                  <span>{grade}</span>
                </span>
                <span
                  className={cn(
                    "mt-1 text-[10px] font-medium leading-none truncate max-w-full",
                    active ? "text-[#FEFEFE]/90" : "text-[#4A6857]",
                  )}
                >
                  {GRADE_SHORT_CAPTION[grade]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Search Farmer Name */}
      <div className="relative">
        <Search
          size={14}
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2",
            farmerQuery.trim().length > 0 ? "text-[#014F2F]" : "text-[#4A6857]",
          )}
        />
        <input
          type="text"
          value={farmerQuery}
          onChange={(event) => onChangeFarmerQuery(event.target.value)}
          placeholder="Cari nama petani atau poktan..."
          aria-label="Cari nama petani atau kelompok tani"
          className={cn(
            "w-full h-9.5 rounded-xl border pl-9 pr-8 text-xs transition-colors placeholder:text-[#6D8577] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#014F2F]",
            farmerQuery.trim().length > 0
              ? "border-[#014F2F] bg-[#EBF4EC]/75 font-semibold text-[#014F2F]"
              : "border-[#C4DEC9] bg-[#FEFEFE] font-medium text-[#072E1B] hover:border-[#0B6B3A]/60",
          )}
        />
        {farmerQuery.length > 0 ? (
          <button
            type="button"
            onClick={() => onChangeFarmerQuery("")}
            aria-label="Hapus pencarian nama petani"
            className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex size-6 items-center justify-center rounded-md text-[#4A6857] hover:bg-[#DCECE0] hover:text-[#072E1B] cursor-pointer"
          >
            <X size={13} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* 3. Regency (Kota/Kabupaten) Filter + Auto-Zoom */}
      <div className="relative">
        <Building2
          size={14}
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2",
            selectedRegency !== null ? "text-[#014F2F]" : "text-[#4A6857]",
          )}
        />
        <select
          aria-label="Filter daerah kota atau kabupaten"
          value={selectedRegency ?? ""}
          onChange={(event) => {
            const val = event.target.value;
            onSelectRegency(val ? val : null);
          }}
          className={cn(
            "w-full h-9.5 appearance-none rounded-xl border pl-9 pr-8 text-xs transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#014F2F]",
            selectedRegency !== null
              ? "border-[#014F2F] bg-[#EBF4EC]/75 font-semibold text-[#014F2F]"
              : "border-[#C4DEC9] bg-[#FEFEFE] font-medium text-[#072E1B] hover:border-[#0B6B3A]/60",
          )}
        >
          <option value="">Daerah: Semua Kota / Kabupaten</option>
          {regencies.map((regencyLabel) => (
            <option key={regencyLabel} value={regencyLabel}>
              {regencyLabel}
            </option>
          ))}
        </select>
        <ChevronDown
          size={14}
          aria-hidden="true"
          className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#4A6857]"
        />
      </div>

      {/* 3. Distance Radius + GPS Control Row */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <MapPin
            size={14}
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2",
              filter.radiusKm !== null
                ? "text-[#014F2F]"
                : hasUserLocation
                  ? "text-[#4A6857]"
                  : "text-[#8BA395]",
            )}
          />
          <select
            aria-label="Filter radius jarak"
            disabled={!hasUserLocation}
            value={filter.radiusKm ?? ""}
            onChange={(event) => {
              const val = event.target.value;
              onSelectRadiusKm(val ? Number(val) : null);
            }}
            className={cn(
              "w-full h-9.5 appearance-none rounded-xl border pl-9 pr-8 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#014F2F]",
              !hasUserLocation
                ? "border-[#DCECE0] bg-[#EBF4EC]/35 text-[#6D8577] cursor-not-allowed"
                : filter.radiusKm !== null
                  ? "border-[#014F2F] bg-[#EBF4EC]/75 font-semibold text-[#014F2F] cursor-pointer"
                  : "border-[#C4DEC9] bg-[#FEFEFE] font-medium text-[#072E1B] hover:border-[#0B6B3A]/60 cursor-pointer",
            )}
          >
            {hasUserLocation ? (
              <>
                <option value="">Jarak: Semua radius</option>
                {MAP_RADIUS_KM_OPTIONS.map((km) => (
                  <option key={km} value={km}>
                    Jarak: ≤ {km} km
                  </option>
                ))}
              </>
            ) : (
              <option value="">Aktifkan GPS untuk jarak</option>
            )}
          </select>
          <ChevronDown
            size={14}
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2",
              hasUserLocation ? "text-[#4A6857]" : "text-[#8BA395]",
            )}
          />
        </div>

        <button
          type="button"
          onClick={onRequestLocation}
          disabled={isLocating}
          className={cn(
            "h-9.5 shrink-0 inline-flex items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#014F2F]",
            hasUserLocation
              ? "border-[#014F2F] bg-[#EBF4EC] text-[#014F2F] hover:bg-[#DCECE0]"
              : "border-[#C4DEC9] bg-[#FEFEFE] text-[#072E1B] hover:border-[#0B6B3A]/60 hover:bg-[#EBF4EC]/60",
          )}
        >
          <Crosshair
            size={14}
            className={cn(
              isLocating && "animate-spin",
              hasUserLocation ? "text-[#65AF3E]" : "text-[#4A6857]",
            )}
            aria-hidden="true"
          />
          <span>
            {isLocating ? "Mendeteksi..." : hasUserLocation ? "GPS Aktif" : "Dekat Saya"}
          </span>
        </button>
      </div>

      {/* 3. Buyer Segment Select */}
      <div className="relative">
        <Users
          size={14}
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2",
            filter.segment !== null ? "text-[#014F2F]" : "text-[#4A6857]",
          )}
        />
        <select
          aria-label="Filter segmen pembeli"
          value={filter.segment ?? ""}
          onChange={(event) => {
            const val = event.target.value;
            onSelectSegment(val ? (val as BuyerSegmentId) : null);
          }}
          className={cn(
            "w-full h-9.5 appearance-none rounded-xl border pl-9 pr-8 text-xs transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#014F2F]",
            filter.segment !== null
              ? "border-[#014F2F] bg-[#EBF4EC]/75 font-semibold text-[#014F2F]"
              : "border-[#C4DEC9] bg-[#FEFEFE] font-medium text-[#072E1B] hover:border-[#0B6B3A]/60",
          )}
        >
          <option value="">Segmen: Semua Pembeli</option>
          {BUYER_SEGMENTS.map((seg) => (
            <option key={seg.id} value={seg.id}>
              {seg.shortLabel} (Grade {seg.acceptedGrades.join("/")})
            </option>
          ))}
        </select>
        <ChevronDown
          size={14}
          aria-hidden="true"
          className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#4A6857]"
        />
      </div>

      {/* 4. Searchable Multi-Select Commodity Dropdown */}
      <div ref={dropdownRef} className="relative space-y-1.5">
        <div
          className={cn(
            "flex items-center h-9.5 w-full rounded-xl border transition-colors",
            commodityMenuOpen || selectedCommodityItems.length > 0
              ? "border-[#014F2F] bg-[#EBF4EC]/75"
              : "border-[#C4DEC9] bg-[#FEFEFE] hover:border-[#0B6B3A]/60",
          )}
        >
          <button
            type="button"
            aria-expanded={commodityMenuOpen}
            aria-haspopup="listbox"
            aria-controls="map-commodity-listbox"
            onClick={() => setCommodityMenuOpen((prev) => !prev)}
            className="flex flex-1 min-w-0 items-center gap-2 h-full pl-3 pr-2 text-left text-xs cursor-pointer focus-visible:outline-none"
          >
            <Sprout
              size={14}
              aria-hidden="true"
              className={cn(
                "shrink-0",
                selectedCommodityItems.length > 0 ? "text-[#65AF3E]" : "text-[#4A6857]",
              )}
            />
            <span
              className={cn(
                "truncate flex-1",
                selectedCommodityItems.length > 0
                  ? "font-semibold text-[#014F2F]"
                  : "font-medium text-[#355242]",
              )}
            >
              {commodityTriggerLabel}
            </span>
            {selectedCommodityItems.length > 0 ? (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#014F2F] px-1.5 font-mono text-[10px] font-bold text-[#FEFEFE]">
                {selectedCommodityItems.length}
              </span>
            ) : null}
          </button>

          {selectedCommodityItems.length > 0 ? (
            <button
              type="button"
              onClick={onClearCommodities}
              aria-label="Hapus semua pilihan komoditas"
              title="Hapus pilihan komoditas"
              className="inline-flex size-7 items-center justify-center rounded-lg text-[#4A6857] hover:bg-[#DCECE0] hover:text-[#072E1B] transition-colors cursor-pointer"
            >
              <X size={13} aria-hidden="true" />
            </button>
          ) : null}

          <button
            type="button"
            aria-label={commodityMenuOpen ? "Tutup daftar komoditas" : "Buka daftar komoditas"}
            onClick={() => setCommodityMenuOpen((prev) => !prev)}
            className="inline-flex size-8 items-center justify-center text-[#4A6857] cursor-pointer"
          >
            <ChevronDown
              size={14}
              aria-hidden="true"
              className={cn(
                "transition-transform duration-200",
                commodityMenuOpen && "rotate-180 text-[#014F2F]",
              )}
            />
          </button>
        </div>

        <AnimatePresence>
          {commodityMenuOpen ? (
            <motion.div
              id="map-commodity-listbox"
              role="dialog"
              aria-label="Cari dan pilih komoditas sayur"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.99 }}
              transition={prefersReducedMotion ? { duration: 0.1 } : spring.snappy}
              className="absolute left-0 right-0 z-30 mt-1 rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] p-2 shadow-[0_16px_36px_-10px_rgba(7,46,27,0.2)]"
            >
              <div className="relative">
                <Search
                  size={14}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#4A6857]"
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={commodityQuery}
                  onChange={(event) => setCommodityQuery(event.target.value)}
                  placeholder="Cari sayur (mis. tomat, cabai, sawi)..."
                  aria-label="Cari nama sayur"
                  className="w-full h-8.5 rounded-lg border border-[#C4DEC9] bg-[#EBF4EC]/45 pl-8 pr-7 text-xs text-[#072E1B] placeholder:text-[#6D8577] focus:border-[#014F2F] focus:bg-[#FEFEFE] focus:outline-none"
                />
                {commodityQuery.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setCommodityQuery("")}
                    aria-label="Bersihkan pencarian sayur"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex size-6 items-center justify-center rounded-md text-[#4A6857] hover:bg-[#DCECE0] cursor-pointer"
                  >
                    <X size={12} aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              <div className="mt-2 flex items-center justify-between px-1 text-[11px] text-[#4A6857]">
                <span className="font-mono">
                  {filteredCommodities.length} komoditas
                </span>
                {selectedCommodityItems.length > 0 ? (
                  <button
                    type="button"
                    onClick={onClearCommodities}
                    className="font-semibold text-[#014F2F] hover:underline cursor-pointer"
                  >
                    Hapus pilihan
                  </button>
                ) : null}
              </div>

              <ul
                role="listbox"
                aria-multiselectable="true"
                className="mt-1.5 max-h-52 overflow-y-auto space-y-0.5 pr-0.5"
              >
                {filteredCommodities.length === 0 ? (
                  <li className="rounded-xl px-3 py-5 text-center text-xs text-[#567564]">
                    Sayur &ldquo;{commodityQuery}&rdquo; tidak ditemukan.
                  </li>
                ) : (
                  filteredCommodities.map((item) => {
                    const active = filter.commodities.includes(item.slug);
                    return (
                      <li key={item.slug} role="option" aria-selected={active}>
                        <button
                          type="button"
                          onClick={() => onToggleCommodity(item.slug)}
                          className={cn(
                            "flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition-colors cursor-pointer",
                            active
                              ? "bg-[#EBF4EC] font-semibold text-[#014F2F]"
                              : "font-medium text-[#072E1B] hover:bg-[#EBF4EC]/55",
                          )}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={cn(
                                "inline-flex size-4 shrink-0 items-center justify-center rounded border transition-colors",
                                active
                                  ? "border-[#014F2F] bg-[#014F2F] text-[#FEFEFE]"
                                  : "border-[#C4DEC9] bg-[#FEFEFE]",
                              )}
                              aria-hidden="true"
                            >
                              {active ? <Check size={11} strokeWidth={3} /> : null}
                            </span>
                            <span className="truncate">{item.name}</span>
                          </span>
                          {active ? (
                            <span className="font-mono text-[10px] uppercase tracking-wider text-[#65AF3E]">
                              Dipilih
                            </span>
                          ) : null}
                        </button>
                      </li>
                    );
                  })
                )}
              </ul>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Compact Removable Pills Only When Commodities Are Selected */}
        {selectedCommodityItems.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1 pt-0.5">
            {selectedCommodityItems.map((item) => (
              <span
                key={item.slug}
                className="inline-flex items-center gap-1 rounded-lg border border-[#C4DEC9] bg-[#FEFEFE] pl-2 pr-1 py-0.5 text-[11px] font-semibold text-[#014F2F]"
              >
                <span>{item.name}</span>
                <button
                  type="button"
                  onClick={() => onToggleCommodity(item.slug)}
                  aria-label={`Hapus filter ${item.name}`}
                  className="inline-flex size-4 items-center justify-center rounded text-[#4A6857] hover:bg-[#EBF4EC] hover:text-[#072E1B] cursor-pointer"
                >
                  <X size={11} aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
