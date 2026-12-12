/**
 * @file useLotFilters Hook - Synchronizes map & list filters (commodity, grade, buyer segment, radius, price, view) with URL searchParams.
 */

"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import { DEFAULT_MAP_FILTER } from "@/constants/map";
import { BUYER_SEGMENT_MAP } from "@/constants/segments";
import { parseMapSearchParams, serializeMapFilterToSearchParams } from "@/lib/geo";
import type { BuyerSegmentId, Grade } from "@/types/domain";
import type { LotMapFilter, MapViewMode } from "@/types/map";

export interface UseLotFiltersResult {
  readonly filter: LotMapFilter;
  readonly toggleCommodity: (slug: string) => void;
  readonly clearCommodities: () => void;
  readonly toggleGrade: (grade: Grade) => void;
  readonly setSegment: (segment: BuyerSegmentId | null) => void;
  readonly setRadiusKm: (radiusKm: number | null) => void;
  readonly setPriceRange: (minPrice: number | null, maxPrice: number | null) => void;
  readonly setView: (view: MapViewMode) => void;
  readonly resetFilters: () => void;
}

export function useLotFilters(defaultSegment: BuyerSegmentId | null = null): UseLotFiltersResult {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const filter = useMemo<LotMapFilter>(() => {
    const record: Record<string, string> = {};
    searchParams.forEach((value, key) => {
      record[key] = value;
    });
    const parsed = parseMapSearchParams(record);
    if (
      defaultSegment !== null &&
      parsed.segment === null &&
      parsed.grades.length === 0 &&
      !searchParams.has("segment")
    ) {
      return {
        ...parsed,
        segment: defaultSegment,
        grades: [...BUYER_SEGMENT_MAP[defaultSegment].acceptedGrades],
      };
    }
    return parsed;
  }, [searchParams, defaultSegment]);

  const commitFilter = useCallback(
    (next: LotMapFilter) => {
      const nextParams = serializeMapFilterToSearchParams(next);
      // Tandai "semua pembeli" secara eksplisit; tanpa ini segmen default profil terpasang lagi.
      if (defaultSegment !== null && next.segment === null && next.grades.length === 0) {
        nextParams.set("segment", "all");
      }
      const qs = nextParams.toString();
      router.replace(qs.length > 0 ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [defaultSegment, pathname, router],
  );

  const toggleCommodity = useCallback(
    (slug: string) => {
      const exists = filter.commodities.includes(slug);
      const commodities = exists
        ? filter.commodities.filter((item) => item !== slug)
        : [...filter.commodities, slug];
      commitFilter({ ...filter, commodities });
    },
    [commitFilter, filter],
  );

  const clearCommodities = useCallback(() => {
    commitFilter({ ...filter, commodities: [] });
  }, [commitFilter, filter]);

  const toggleGrade = useCallback(
    (grade: Grade) => {
      const exists = filter.grades.includes(grade);
      const grades = exists
        ? filter.grades.filter((item) => item !== grade)
        : [...filter.grades, grade];
      commitFilter({ ...filter, grades, segment: null });
    },
    [commitFilter, filter],
  );

  const setSegment = useCallback(
    (segment: BuyerSegmentId | null) => {
      const grades = segment ? [...BUYER_SEGMENT_MAP[segment].acceptedGrades] : [];
      commitFilter({ ...filter, segment, grades });
    },
    [commitFilter, filter],
  );

  const setRadiusKm = useCallback(
    (radiusKm: number | null) => {
      commitFilter({ ...filter, radiusKm });
    },
    [commitFilter, filter],
  );

  const setPriceRange = useCallback(
    (minPrice: number | null, maxPrice: number | null) => {
      commitFilter({ ...filter, minPrice, maxPrice });
    },
    [commitFilter, filter],
  );

  const setView = useCallback(
    (view: MapViewMode) => {
      commitFilter({ ...filter, view });
    },
    [commitFilter, filter],
  );

  const resetFilters = useCallback(() => {
    commitFilter({ ...DEFAULT_MAP_FILTER, view: filter.view });
  }, [commitFilter, filter.view]);

  return {
    filter,
    toggleCommodity,
    clearCommodities,
    toggleGrade,
    setSegment,
    setRadiusKm,
    setPriceRange,
    setView,
    resetFilters,
  };
}
