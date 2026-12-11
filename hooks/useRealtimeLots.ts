/**
 * @file useRealtimeLots Hook - Subscribes to Supabase Realtime postgres_changes on public.lots with burst debouncing and strict channel cleanup.
 */

"use client";

import { useEffect, useId, useRef, useState } from "react";
import { REALTIME_LOTS_DEBOUNCE_MS } from "@/constants/pricing";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

export type RealtimeSyncStatus = "connecting" | "live" | "offline";

export interface UseRealtimeLotsOptions {
  readonly onLotsChanged: () => void;
  readonly debounceMs?: number;
  readonly enabled?: boolean;
}

export interface UseRealtimeLotsReturn {
  readonly status: RealtimeSyncStatus;
  readonly eventCount: number;
}

export function useRealtimeLots({
  onLotsChanged,
  debounceMs = REALTIME_LOTS_DEBOUNCE_MS,
  enabled = true,
}: UseRealtimeLotsOptions): UseRealtimeLotsReturn {
  const instanceId = useId();
  const [channelStatus, setChannelStatus] = useState<RealtimeSyncStatus>("connecting");
  const [eventCount, setEventCount] = useState<number>(0);

  // Simpan callback terbaru di ref agar perubahan filter/viewport peta tidak memicu reconnect WebSocket.
  const callbackRef = useRef(onLotsChanged);
  useEffect(() => {
    callbackRef.current = onLotsChanged;
  }, [onLotsChanged]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let supabase: ReturnType<typeof createBrowserSupabaseClient>;
    try {
      supabase = createBrowserSupabaseClient();
    } catch {
      return;
    }

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    let isMounted = true;

    const channelName = `sintas-lots-live-${instanceId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "lots",
        },
        () => {
          if (!isMounted) {
            return;
          }
          if (debounceTimer !== null) {
            clearTimeout(debounceTimer);
          }
          debounceTimer = setTimeout(() => {
            if (!isMounted) {
              return;
            }
            setEventCount((prev) => prev + 1);
            callbackRef.current();
          }, debounceMs);
        },
      )
      .subscribe((subscriptionState) => {
        if (!isMounted) {
          return;
        }
        if (subscriptionState === "SUBSCRIBED") {
          setChannelStatus("live");
        } else if (
          subscriptionState === "CLOSED" ||
          subscriptionState === "CHANNEL_ERROR" ||
          subscriptionState === "TIMED_OUT"
        ) {
          setChannelStatus("offline");
        }
      });

    return () => {
      isMounted = false;
      if (debounceTimer !== null) {
        clearTimeout(debounceTimer);
      }
      void supabase.removeChannel(channel);
    };
  }, [debounceMs, enabled, instanceId]);

  return {
    status: enabled ? channelStatus : "offline",
    eventCount,
  };
}
