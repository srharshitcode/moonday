import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { getServerAdminStatus } from "@/utils/adminAuth";
import {
  DEVICE_ID_COOKIE,
  parseCookieHeaderValue,
  sanitizeDeviceId,
} from "@/utils/Info";
import { resolveAccurateIpAndGeo } from "@/utils/serverGeo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const { user, isAdmin } = await getServerAdminStatus();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAdmin) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let body: { sessionId?: string; remove?: boolean };
  try {
    body = (await request.json()) as { sessionId?: string; remove?: boolean };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const sessionId =
    typeof body.sessionId === "string" ? body.sessionId.trim() : "";
  if (!sessionId) {
    return NextResponse.json({ error: "sessionId required" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: targetSession, error: findErr } = await supabase
    .from("login_device_sessions")
    .select(
      "id, user_id, device_id, device_name, device_type, browser, os, ip_address, location",
    )
    .eq("id", sessionId)
    .maybeSingle();

  if (findErr || !targetSession) {
    return NextResponse.json(
      { error: "Device session not found" },
      { status: 404 },
    );
  }

  const currentDeviceId = sanitizeDeviceId(
    parseCookieHeaderValue(request.headers.get("cookie"), DEVICE_ID_COOKIE),
  );

  if (
    targetSession.device_id === currentDeviceId &&
    targetSession.user_id === user.id
  ) {
    return NextResponse.json(
      {
        error: "Cannot remotely revoke the current device. Use Sign Out instead.",
      },
      { status: 400 },
    );
  }

  const nowIso = new Date().toISOString();

  if (body.remove) {
    const { error: delErr } = await supabase
      .from("login_device_sessions")
      .delete()
      .eq("id", sessionId);
    if (delErr) {
      return NextResponse.json(
        { ok: false, error: delErr.message },
        { status: 500 },
      );
    }
  } else {
    const { error: updErr } = await supabase
      .from("login_device_sessions")
      .update({
        revoked_at: nowIso,
        is_active: false,
        last_event: "device_revoked",
        last_signed_out_at: nowIso,
      })
      .eq("id", sessionId);
    if (updErr) {
      return NextResponse.json(
        { ok: false, error: updErr.message },
        { status: 500 },
      );
    }
  }

  const adminGeo = await resolveAccurateIpAndGeo(request.headers);
  const baseEvent = {
    user_id: targetSession.user_id,
    device_id: targetSession.device_id,
    event_type: body.remove ? "device_removed" : "device_revoked",
    auth_method: "admin_action",
    device_name: targetSession.device_name,
    device_type: targetSession.device_type,
    browser: targetSession.browser,
    os: targetSession.os,
    ip_address: adminGeo.ipAddress,
    location: adminGeo.location,
    route: "/admin",
    details: {
      revoked_by_admin: user.id,
      target_ip: targetSession.ip_address,
    },
  };

  const evRes = await supabase.from("login_activity_events").insert({
    ...baseEvent,
    raw_ip: adminGeo.rawIp,
    ip_version: adminGeo.ipVersion,
    city: adminGeo.city,
    region: adminGeo.region,
    country: adminGeo.country,
    country_code: adminGeo.countryCode,
    postal: adminGeo.postal,
    isp: adminGeo.isp,
    asn: adminGeo.asn,
    latitude: adminGeo.latitude,
    longitude: adminGeo.longitude,
    geo_source: adminGeo.geoSource,
  });

  if (evRes.error?.code === "42703") {
    await supabase.from("login_activity_events").insert(baseEvent);
  }

  return NextResponse.json({
    ok: true,
    session: {
      id: targetSession.id,
      user_id: targetSession.user_id,
      device_id: targetSession.device_id,
      revoked_at: body.remove ? null : nowIso,
      is_active: false,
      last_event: body.remove ? "device_removed" : "device_revoked",
      last_signed_out_at: nowIso,
      removed: Boolean(body.remove),
    },
  });
}
