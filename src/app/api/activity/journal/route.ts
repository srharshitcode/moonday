import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import {
  DEVICE_ID_COOKIE,
  type ClientDeviceMeta,
  parseDeviceInfoFromHeaders,
  resolveDeviceId,
} from "@/utils/deviceInfo";
import { resolveAccurateIpAndGeo } from "@/utils/serverGeo";
import type { JournalTrackedAction } from "@/types/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_ACTIONS = new Set<JournalTrackedAction>([
  "reader_open",
  "expand_inline",
  "collapse_inline",
  "copy",
  "download_md",
  "export_anthology",
  "print",
  "edit_open",
  "edit_save",
  "create_save",
  "delete",
  "pin",
  "unpin",
  "star",
  "unstar",
]);

interface JournalActivityPayload {
  action?: string;
  journalId?: string | null;
  journalTitle?: string | null;
  previousTitle?: string | null;
  entryDate?: string | null;
  entryCreatedAt?: string | null;
  actionSource?: string | null;
  metadata?: Record<string, unknown> | null;
  deviceMeta?: ClientDeviceMeta | null;
}

function computeEntryAge(
  entryDate?: string | null,
  entryCreatedAt?: string | null,
): { ageDays: number | null; isOld: boolean } {
  const now = new Date();
  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );

  if (entryDate && /^\d{4}-\d{2}-\d{2}/.test(entryDate)) {
    const [y, m, d] = entryDate.slice(0, 10).split("-").map(Number);
    if (Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d)) {
      const entryUtc = Date.UTC(y, m - 1, d);
      const diff = Math.max(0, Math.floor((todayUtc - entryUtc) / 86_400_000));
      return { ageDays: diff, isOld: diff >= 2 };
    }
  }

  if (entryCreatedAt) {
    const ms = Date.parse(entryCreatedAt);
    if (Number.isFinite(ms)) {
      const diff = Math.max(0, Math.floor((Date.now() - ms) / 86_400_000));
      return { ageDays: diff, isOld: diff >= 2 };
    }
  }

  return { ageDays: null, isOld: false };
}

function sanitizeMetadata(
  raw: unknown,
): Record<string, string | number | boolean | null> {
  const out: Record<string, string | number | boolean | null> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(
    0,
    20,
  )) {
    const key = k.replace(/[^a-zA-Z0-9_]/g, "").slice(0, 40);
    if (!key) continue;
    if (typeof v === "string") out[key] = v.slice(0, 200);
    else if (typeof v === "number" && Number.isFinite(v)) out[key] = v;
    else if (typeof v === "boolean") out[key] = v;
    else if (v === null) out[key] = null;
  }
  return out;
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

    const rawText = await request.text();
    if (!rawText) {
      return NextResponse.json(
        { ok: false, error: "Empty payload" },
        { status: 400 },
      );
    }

    let body: JournalActivityPayload;
    try {
      body = JSON.parse(rawText) as JournalActivityPayload;
    } catch {
      return NextResponse.json(
        { ok: false, error: "Invalid JSON" },
        { status: 400 },
      );
    }

    const action = body.action as JournalTrackedAction | undefined;
    if (!action || !ALLOWED_ACTIONS.has(action)) {
      return NextResponse.json(
        { ok: false, error: "Invalid journal action" },
        { status: 400 },
      );
    }

    const deviceInfo = parseDeviceInfoFromHeaders(
      request.headers,
      body.deviceMeta,
    );
    const geo = await resolveAccurateIpAndGeo(request.headers);
    const { deviceId, shouldSetCookie } = resolveDeviceId(
      request.headers,
      body.deviceMeta?.deviceId,
    );

    const entryDate =
      typeof body.entryDate === "string" && /^\d{4}-\d{2}-\d{2}/.test(body.entryDate)
        ? body.entryDate.slice(0, 10)
        : null;
    const { ageDays, isOld } = computeEntryAge(entryDate, body.entryCreatedAt);

    const cleanTitle =
      typeof body.journalTitle === "string" && body.journalTitle.trim()
        ? body.journalTitle.trim().slice(0, 180)
        : action === "export_anthology"
          ? "Journal Anthology Export"
          : "Untitled Reflection";

    const cleanPrevTitle =
      typeof body.previousTitle === "string" &&
      body.previousTitle.trim() &&
      body.previousTitle.trim() !== cleanTitle
        ? body.previousTitle.trim().slice(0, 180)
        : null;

    const cleanSource =
      typeof body.actionSource === "string" && body.actionSource.trim()
        ? body.actionSource.trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40)
        : "ui";

    const metadata = sanitizeMetadata(body.metadata);
    if (body.entryCreatedAt && typeof body.entryCreatedAt === "string") {
      metadata.entry_created_at = body.entryCreatedAt.slice(0, 40);
    }

    const baseRow = {
      user_id: user.id,
      journal_id:
        typeof body.journalId === "string" && body.journalId.trim()
          ? body.journalId.trim().slice(0, 100)
          : null,
      journal_title: cleanTitle,
      previous_title: cleanPrevTitle,
      entry_date: entryDate,
      action,
      action_source: cleanSource,
      is_old_journal: isOld,
      entry_age_days: ageDays,
      metadata,
      device_id: deviceId,
      device_name: deviceInfo.deviceName,
      browser: deviceInfo.browserVersion
        ? `${deviceInfo.browser} ${deviceInfo.browserVersion}`
        : deviceInfo.browser,
      os: deviceInfo.osVersion
        ? `${deviceInfo.os} ${deviceInfo.osVersion}`
        : deviceInfo.os,
      device_type: deviceInfo.deviceType,
      ip_address: geo.ipAddress,
      location: geo.location,
      user_agent: deviceInfo.userAgent,
    };

    const extendedRow = {
      ...baseRow,
      raw_ip: geo.rawIp,
      ip_version: geo.ipVersion,
      city: geo.city,
      region: geo.region,
      country: geo.country,
      isp: geo.isp,
      latitude: geo.latitude,
      longitude: geo.longitude,
      geo_source: geo.geoSource,
    };

    let insertRes = await supabase
      .from("journal_activity_logs")
      .insert(extendedRow)
      .select("*")
      .maybeSingle();

    if (insertRes.error?.code === "42703") {
      insertRes = await supabase
        .from("journal_activity_logs")
        .insert(baseRow)
        .select("*")
        .maybeSingle();
    }

    if (insertRes.error) {
      return NextResponse.json(
        { ok: false, error: insertRes.error.message, code: insertRes.error.code },
        { status: 500 },
      );
    }

    const response = NextResponse.json({
      ok: true,
      event: insertRes.data ?? null,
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
      { ok: false, error: "Failed to record journal activity" },
      { status: 500 },
    );
  }
}
