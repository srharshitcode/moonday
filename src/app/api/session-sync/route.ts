import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import {
  DEVICE_ID_COOKIE,
  type ClientDeviceMeta,
  parseDeviceInfoFromHeaders,
  resolveDeviceId,
} from "@/utils/Info";
import { resolveAccurateIpAndGeo } from "@/utils/serverGeo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type SyncState = "login" | "open" | "sync" | "input" | "focus" | "idle" | "close";

interface SessionSyncPayload {
  state?: SyncState;
  route?: string;
  view?: string;
  elapsed?: number;
  prevRoute?: string | null;
  prevElapsed?: number;
  detail?: string;
  authMethod?: string;
  deviceMeta?: ClientDeviceMeta | null;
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
  "/admin": "Admin Panel",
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

function sanitizeShortText(value: unknown, maxLen = 64): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/\s+/g, " ").trim();
  return cleaned ? cleaned.slice(0, maxLen) : null;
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
      "login",
      "open",
      "sync",
      "input",
      "focus",
      "idle",
      "close",
    ];
    const state: SyncState = validStates.includes(body.state as SyncState)
      ? (body.state as SyncState)
      : "sync";

    const pagePath = normalizeRoute(body.route);
    const pageName = resolveViewName(pagePath, body.view);
    const safeDelta = clampSeconds(body.elapsed);
    const nowIso = new Date().toISOString();
    const detailText = sanitizeDetail(
      body.detail,
      state === "login"
        ? "sign_in"
        : state === "open"
          ? "page_visit"
          : state === "idle"
            ? "idle"
            : state === "close"
              ? "page_leave"
              : "active_heartbeat",
    );

    const deviceInfo = parseDeviceInfoFromHeaders(
      request.headers,
      body.deviceMeta,
    );
    const geo = await resolveAccurateIpAndGeo(request.headers);
    const { deviceId, shouldSetCookie } = resolveDeviceId(
      request.headers,
      body.deviceMeta?.deviceId,
    );

    if (state !== "login") {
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
          last_action: detailText,
        };
      } else if (state === "close") {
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
          last_action: detailText,
        };
      } else {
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
          last_action: detailText,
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
    }

    let revoked = false;
    try {
      const existingQuery = await supabase
        .from("login_device_sessions")
        .select("*")
        .eq("user_id", user.id)
        .eq("device_id", deviceId)
        .maybeSingle();

      const existingDevice = existingQuery.data as Record<string, unknown> | null;
      const isExplicitLogin = state === "login";
      const isSignOut = state === "close" && detailText === "sign_out";
      const isNewDevice = !existingDevice;

      if (existingDevice?.revoked_at && !isExplicitLogin) {
        revoked = true;
      } else {
        const hasGpsLock =
          existingDevice?.geo_source === "browser_gps" &&
          typeof existingDevice?.latitude === "number" &&
          typeof existingDevice?.longitude === "number";

        const nextLoginCount = existingDevice
          ? isExplicitLogin
            ? (Number(existingDevice.login_count) || 1) + 1
            : Number(existingDevice.login_count) || 1
          : 1;

        const baseDeviceRecord = {
          user_id: user.id,
          device_id: deviceId,
          device_name: deviceInfo.deviceName,
          device_type: deviceInfo.deviceType,
          browser: deviceInfo.browser,
          browser_version: deviceInfo.browserVersion,
          os: deviceInfo.os,
          os_version: deviceInfo.osVersion,
          ip_address: geo.ipAddress,
          location: hasGpsLock
            ? (existingDevice.location as string | null)
            : geo.location || (existingDevice?.location as string | null) || null,
          timezone:
            sanitizeShortText(body.deviceMeta?.timezone, 64) ||
            geo.timezone ||
            (existingDevice?.timezone as string | null) ||
            null,
          language: sanitizeShortText(body.deviceMeta?.language, 32),
          screen_resolution: sanitizeShortText(
            body.deviceMeta?.screenResolution,
            32,
          ),
          viewport: sanitizeShortText(body.deviceMeta?.viewport, 32),
          platform: sanitizeShortText(body.deviceMeta?.platform, 48),
          is_pwa: Boolean(body.deviceMeta?.isPwa),
          user_agent: deviceInfo.userAgent,
          current_page_name: pageName,
          current_page_path: pagePath,
          is_active: state !== "close",
          last_event: isExplicitLogin
            ? detailText
            : isSignOut
              ? "sign_out"
              : state === "idle"
                ? "idle"
                : state === "close"
                  ? "tab_closed"
                  : "session_active",
          login_count: nextLoginCount,
          first_login_at:
            (existingDevice?.first_login_at as string | undefined) ?? nowIso,
          last_login_at:
            isExplicitLogin || isNewDevice
              ? nowIso
              : ((existingDevice?.last_login_at as string | undefined) ?? nowIso),
          last_seen_at: nowIso,
          last_signed_out_at: isSignOut
            ? nowIso
            : isExplicitLogin
              ? null
              : ((existingDevice?.last_signed_out_at as string | null) ?? null),
          revoked_at: isExplicitLogin
            ? null
            : ((existingDevice?.revoked_at as string | null) ?? null),
        };

        const extendedDeviceRecord = {
          ...baseDeviceRecord,
          raw_ip: geo.rawIp,
          ip_version: geo.ipVersion,
          city: hasGpsLock
            ? (existingDevice.city as string | null)
            : geo.city || (existingDevice?.city as string | null) || null,
          region: hasGpsLock
            ? (existingDevice.region as string | null)
            : geo.region || (existingDevice?.region as string | null) || null,
          country: hasGpsLock
            ? (existingDevice.country as string | null)
            : geo.country || (existingDevice?.country as string | null) || null,
          country_code: hasGpsLock
            ? (existingDevice.country_code as string | null)
            : geo.countryCode ||
              (existingDevice?.country_code as string | null) ||
              null,
          postal: hasGpsLock
            ? (existingDevice.postal as string | null)
            : geo.postal || (existingDevice?.postal as string | null) || null,
          isp: geo.isp || (existingDevice?.isp as string | null) || null,
          asn: geo.asn || (existingDevice?.asn as string | null) || null,
          latitude: hasGpsLock
            ? (existingDevice.latitude as number)
            : geo.latitude ?? (existingDevice?.latitude as number | null) ?? null,
          longitude: hasGpsLock
            ? (existingDevice.longitude as number)
            : geo.longitude ?? (existingDevice?.longitude as number | null) ?? null,
          accuracy_m: hasGpsLock
            ? (existingDevice.accuracy_m as number | null)
            : null,
          geo_source: hasGpsLock ? "browser_gps" : geo.geoSource,
        };

        const upsertRes = await supabase
          .from("login_device_sessions")
          .upsert(extendedDeviceRecord, { onConflict: "user_id,device_id" });

        if (upsertRes.error?.code === "42703") {
          await supabase
            .from("login_device_sessions")
            .upsert(baseDeviceRecord, { onConflict: "user_id,device_id" });
        }

        if (isExplicitLogin || isNewDevice || isSignOut) {
          const eventType = isExplicitLogin
            ? isNewDevice
              ? "new_device_sign_in"
              : "sign_in"
            : isSignOut
              ? "sign_out"
              : "new_device_detected";

          const baseEvent = {
            user_id: user.id,
            device_id: deviceId,
            event_type: eventType,
            auth_method:
              sanitizeShortText(body.authMethod, 32) ||
              (isExplicitLogin ? detailText : "session"),
            device_name: deviceInfo.deviceName,
            device_type: deviceInfo.deviceType,
            browser: deviceInfo.browserVersion
              ? `${deviceInfo.browser} ${deviceInfo.browserVersion}`
              : deviceInfo.browser,
            os: deviceInfo.osVersion
              ? `${deviceInfo.os} ${deviceInfo.osVersion}`
              : deviceInfo.os,
            ip_address: geo.ipAddress,
            location: geo.location,
            timezone:
              sanitizeShortText(body.deviceMeta?.timezone, 64) || geo.timezone,
            screen_resolution: sanitizeShortText(
              body.deviceMeta?.screenResolution,
              32,
            ),
            is_pwa: Boolean(body.deviceMeta?.isPwa),
            user_agent: deviceInfo.userAgent,
            route: pagePath,
            details: {
              detail: detailText,
              page_name: pageName,
              language: sanitizeShortText(body.deviceMeta?.language, 32),
              is_localhost: geo.isLocalhostOrPrivate,
            },
          };

          const evRes = await supabase.from("login_activity_events").insert({
            ...baseEvent,
            raw_ip: geo.rawIp,
            ip_version: geo.ipVersion,
            city: geo.city,
            region: geo.region,
            country: geo.country,
            country_code: geo.countryCode,
            postal: geo.postal,
            isp: geo.isp,
            asn: geo.asn,
            latitude: geo.latitude,
            longitude: geo.longitude,
            geo_source: geo.geoSource,
          });

          if (evRes.error?.code === "42703") {
            await supabase.from("login_activity_events").insert(baseEvent);
          }
        }
      }
    } catch {
    }

    const response = NextResponse.json({
      ok: true,
      deviceId,
      revoked,
      ip: geo.ipAddress,
      location: geo.location,
      isp: geo.isp,
      geoSource: geo.geoSource,
    });
    if (shouldSetCookie) {
      response.cookies.set(DEVICE_ID_COOKIE, deviceId, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
    }
    return response;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Session sync failed" },
      { status: 500 },
    );
  }
}
