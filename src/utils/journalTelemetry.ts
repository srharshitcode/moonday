"use client";

import { collectClientDeviceMeta } from "@/utils/deviceInfo";
import { createClient } from "@/utils/supabase/client";
import type { JournalTrackedAction } from "@/types/admin";

export interface TrackJournalEventInput {
  action: JournalTrackedAction;
  journalId?: string | null;
  journalTitle?: string | null;
  previousTitle?: string | null;
  entryDate?: string | null;
  entryCreatedAt?: string | null;
  actionSource?: string;
  metadata?: Record<string, string | number | boolean | null>;
}

const SAME_TAB_CHANNEL = "moonday_admin_journal_live";

type PulseChannel = ReturnType<ReturnType<typeof createClient>["channel"]>;
let cachedPulseChannel: PulseChannel | null = null;
let cachedPulseReady = false;

function getPulseChannel(): PulseChannel | null {
  if (typeof window === "undefined") return null;
  if (cachedPulseChannel) return cachedPulseChannel;
  try {
    const supabase = createClient();
    const ch = supabase.channel("moonday-admin-pulse", {
      config: { broadcast: { self: false } },
    });
    ch.subscribe((status) => {
      cachedPulseReady = status === "SUBSCRIBED";
    });
    cachedPulseChannel = ch;
    return ch;
  } catch {
    return null;
  }
}

export function trackJournalActivity(input: TrackJournalEventInput): void {
  if (typeof window === "undefined" || !navigator.onLine) return;

  const ch = getPulseChannel();

  const body = JSON.stringify({
    ...input,
    deviceMeta: collectClientDeviceMeta(),
  });

  fetch("/api/activity/journal", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  })
    .then(async (res) => {
      if (!res.ok) {
        if (process.env.NODE_ENV !== "production") {
          const text = await res.text().catch(() => "");
          console.warn("[MoonDay] Journal telemetry failed:", res.status, text);
        }
        return;
      }

      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        skipped?: boolean;
      } | null;

      if (!data?.ok || data.skipped) return;

      try {
        if (typeof BroadcastChannel !== "undefined") {
          const bc = new BroadcastChannel(SAME_TAB_CHANNEL);
          bc.postMessage({ type: "journal_event", ts: Date.now() });
          bc.close();
        }
      } catch {}

      try {
        if (ch && cachedPulseReady) {
          void ch.send({
            type: "broadcast",
            event: "pulse",
            payload: { kind: "journal", ts: Date.now() },
          });
        }
      } catch {}
    })
    .catch(() => {});
}
