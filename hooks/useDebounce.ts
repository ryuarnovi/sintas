/**
 * @file useDebounce Hook - Generic debounce hook delaying reactive updates for search inputs and map viewport bounds.
 */

"use client";

import { useEffect, useState } from "react";

export function useDebounce<TValue>(value: TValue, delayMs: number): TValue {
  const [debouncedValue, setDebouncedValue] = useState<TValue>(value);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [value, delayMs]);

  return debouncedValue;
}
