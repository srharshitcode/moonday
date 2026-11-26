import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type SyncState = "open" | "sync" | "input" | "focus" | "close";

interface SessionSyncPayload {
  state?: SyncState;
  route?: string;
  view?: string;
  elapsed?: number;
  prevRoute?: string | null;
  prevElapsed?: number;
  detail?: string;
}

const VIEW_LABELS: Record<string, string> = {
  "/": "Dashboard",
  "/dashboard": "Dashboard",
  "/log": "Log your MoonDay",
  "/calendar": "Calendar",
  "/history": "History & Search",
  "/insights": "Cycle Insights",
  "/cycle-insights": "Cycle Insights",
  "/reports": "Reports",
  "/medical-report": "Medical Report",
  "/education": "Education",
  "/journal": "Personal Journal",
  "/pomodoro": "Pomodoro Focus",
  "/notes": "Private Notes",
  "/private-notes": "Private Notes",
  "/self-care": "Self-Care",
  "/reminders": "Reminders",
  "/settings": "Settings",
};

function normalizeRoute(rawRoute?: string | null): string {
  if (!rawRoute || typeof rawRoute !== "string") return "/";
  const clean = rawRoute.split("?")[0].split("#")[0].trim();
  if (!clean || clean === "/") return "/";
  return clean.endsWith("/") ? clean.slice(0, -1) : clean;
}

function resolveViewName(route: string, providedView?: string): string {
  if (VIEW_LABELS[route]) return VIEW_LABELS[route];

  for (const [prefix, label] of Object.entries(VIEW_LABELS)) {
    if (prefix !== "/" && route.startsWith(`${prefix}/`)) {
      return label;
    }
  }

  if (providedView && providedView.trim()) {
    return providedView.trim().slice(0, 80);
  }

  const slug = route
    .replace(/^\/+/, "")
    .replace(/[-_/]+/g, " ")
    .trim();
  if (!slug) return "Dashboard";
  return slug.replace(/\b\w/g, (ch) => ch.toUpperCase()).slice(0, 80);
}

function clampSeconds(rawValue: unknown): number {
  const num = Number(rawValue ?? 0);
  if (!Number.isFinite(num)) return 0;
  return Math.min(Math.max(Math.round(num), 0), 300);
}

function sanitizeDetail(rawDetail: unknown, fallback: string): string {
  if (typeof rawDetail !== "string") return fallback;
  const cleaned = rawDetail.replace(/\s+/g, " ").trim().slice(0, 80);
  return cleaned || fallback;
}

function parsePageTimes(raw: unknown): Record<string, number> {
  const result: Record<string, number> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return result;

  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const secs = Number(val);
    if (Number.isFinite(secs) && secs >= 0) {
      result[key] = Math.round(secs);
    }
  }
  return result;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    // Read raw text so both fetch() JSON and navigator.sendBeacon() parse reliably
    
    const rawBody = await request.text();
    if (!rawBody) {
      return NextResponse.json(
        { ok: false, error: "Empty payload" },
        { status: 400 },
      );
    }

    let body: SessionSyncPayload;
    try {
      body = JSON.parse(rawBody) as SessionSyncPayload;
    } catch {
      return NextResponse.json(
        { ok: false, error: "Invalid JSON" },
        { status: 400 },
      );
    }

    const validStates: SyncState[] = [
      "open",
      "sync",
      "input",
      "focus",
      "close",
    ];
    const state: SyncState = validStates.includes(body.state as SyncState)
      ? (body.state as SyncState)
      : "sync";

    const pagePath = normalizeRoute(body.route);
    const pageName = resolveViewName(pagePath, body.view);
    const safeDelta = clampSeconds(body.elapsed);
    const nowIso = new Date().toISOString();

    const { data: existing } = await supabase
      .from("user_activity_summary")
      .select(
        "last_page_path, last_visited_at, current_page_seconds, total_visits, page_times_seconds",
      )
      .eq("user_id", user.id)
      .maybeSingle();

    const pageTimes = parsePageTimes(existing?.page_times_seconds);
    const prevVisits = existing?.total_visits ?? 0;
    const isSamePage = existing?.last_page_path === pagePath;
    const prevCurrentSecs = isSamePage
      ? (existing?.current_page_seconds ?? 0)
      : 0;

    let record: {
      user_id: string;
      last_page_name: string;
      last_page_path: string;
      is_connected: boolean;
      last_visited_at: string;
      last_activity_at: string;
      last_disconnected_at: string | null;
      current_page_seconds: number;
      page_times_seconds: Record<string, number>;
      total_visits: number;
      last_action: string;
    };

    if (state === "open") {

      // Credit final seconds spent on the previous page before switching

      if (body.prevRoute) {
        const prevPath = normalizeRoute(body.prevRoute);
        const prevDelta = clampSeconds(body.prevElapsed);
        if (prevPath !== pagePath && prevDelta > 0) {
          const prevName = resolveViewName(prevPath);
          pageTimes[prevName] = (pageTimes[prevName] ?? 0) + prevDelta;
        }
      }

      if (pageTimes[pageName] === undefined) {
        pageTimes[pageName] = 0;
      }

      record = {
        user_id: user.id,
        last_page_name: pageName,
        last_page_path: pagePath,
        is_connected: true,
        last_visited_at: nowIso,
        last_activity_at: nowIso,
        last_disconnected_at: null,
        current_page_seconds: 0,
        page_times_seconds: pageTimes,
        total_visits: prevVisits + 1,
        last_action: sanitizeDetail(body.detail, "page_visit"),
      };

    } 
    else if (state === "close") {
      pageTimes[pageName] = (pageTimes[pageName] ?? 0) + safeDelta;

      record = {
        user_id: user.id,
        last_page_name: pageName,
        last_page_path: pagePath,
        is_connected: false,
        last_visited_at: existing?.last_visited_at ?? nowIso,
        last_activity_at: nowIso,
        last_disconnected_at: nowIso,
        current_page_seconds: prevCurrentSecs + safeDelta,
        page_times_seconds: pageTimes,
        total_visits: Math.max(1, prevVisits),
        last_action: sanitizeDetail(body.detail, "page_leave"),
      };
    } else {

      // sync | input | focus
      
      pageTimes[pageName] = (pageTimes[pageName] ?? 0) + safeDelta;

      record = {
        user_id: user.id,
        last_page_name: pageName,
        last_page_path: pagePath,
        is_connected: true,
        last_visited_at: existing?.last_visited_at ?? nowIso,
        last_activity_at: nowIso,
        last_disconnected_at: null,
        current_page_seconds: prevCurrentSecs + safeDelta,
        page_times_seconds: pageTimes,
        total_visits: Math.max(1, prevVisits),
        last_action: sanitizeDetail(body.detail, "active_heartbeat"),
      };
    }

    const { error } = await supabase
      .from("user_activity_summary")
      .upsert(record, { onConflict: "user_id" });

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 500 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Session sync failed" },
      { status: 500 },
    );
  }
}
