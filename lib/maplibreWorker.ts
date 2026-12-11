/**
 * @file MapLibre Worker Initializer - Registers the static public worker script once so MapLibre GL v6 runs reliably under Next.js Turbopack.
 */

"use client";

import { setWorkerUrl } from "maplibre-gl";

let workerConfigured = false;

export function ensureMapLibreWorker(): void {
  if (workerConfigured || typeof window === "undefined") {
    return;
  }
  setWorkerUrl("/maplibre-gl-worker.mjs");
  workerConfigured = true;
}
