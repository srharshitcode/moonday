import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import {
  DEVICE_ID_COOKIE,
  parseDeviceInfoFromHeaders,
  resolveDeviceId,
} from "@/utils/deviceInfo";
import {
  resolveAccurateIpAndGeo,
  reverseGeocodeGps,
} from "@/utils/serverGeo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body: {
      latitude?: number;
      longitude?: number;
      accuracyMeters?: number;
      deviceId?: string;
    };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    const lat = Number(body.latitude);
    const lon = Number(body.longitude);
    const accuracy =
      body.accuracyMeters !== undefined &&
      Number.isFinite(Number(body.accuracyMeters))
        ? Math.max(0, Math.round(Number(body.accuracyMeters)))
        : null;

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      lat < -90 ||
      lat > 90 ||
      lon < -180 ||
      lon > 180
    ) {
      return NextResponse.json(
        { error: "Invalid GPS coordinates" },
        { status: 400 },
      );
    }

    const { deviceId, shouldSetCookie } = resolveDeviceId(
      request.headers,
      body.deviceId,
    );
    const deviceInfo = parseDeviceInfoFromHeaders(request.headers);
    const [gpsGeo, ipGeo] = await Promise.all([
      reverseGeocodeGps(lat, lon),
      resolveAccurateIpAndGeo(request.headers),
    ]);

    const nowIso = new Date().toISOString();

    const { data: existingDevice } = await supabase
      .from("login_device_sessions")
      .select("id, first_login_at, last_login_at, login_count")
      .eq("user_id", user.id)
      .eq("device_id", deviceId)
      .maybeSingle();

    const baseUpsert = {
      user_id: user.id,
      device_id: deviceId,
      device_name: deviceInfo.deviceName,
      device_type: deviceInfo.deviceType,
      browser: deviceInfo.browser,
      browser_version: deviceInfo.browserVersion,
      os: deviceInfo.os,
      os_version: deviceInfo.osVersion,
      ip_address: ipGeo.ipAddress,
      location: gpsGeo.location,
      timezone: ipGeo.timezone,
      user_agent: deviceInfo.userAgent,
      current_page_name: "Admin Panel",
      current_page_path: "/admin",
      is_active: true,
      last_event: "location_updated",
      login_count: existingDevice?.login_count ?? 1,
      first_login_at: existingDevice?.first_login_at ?? nowIso,
      last_login_at: existingDevice?.last_login_at ?? nowIso,
      last_seen_at: nowIso,
    };

    const extendedUpsert = {
      ...baseUpsert,
      raw_ip: ipGeo.rawIp,
      ip_version: ipGeo.ipVersion,
      city: gpsGeo.city,
      region: gpsGeo.region,
      country: gpsGeo.country,
      country_code: gpsGeo.countryCode,
      postal: gpsGeo.postal,
      isp: ipGeo.isp,
      asn: ipGeo.asn,
      latitude: lat,
      longitude: lon,
      accuracy_m: accuracy,
      geo_source: "browser_gps",
    };

    let upsertRes = await supabase
      .from("login_device_sessions")
      .upsert(extendedUpsert, { onConflict: "user_id,device_id" });

    if (upsertRes.error?.code === "42703") {
      upsertRes = await supabase
        .from("login_device_sessions")
        .upsert(baseUpsert, { onConflict: "user_id,device_id" });
    }

    if (upsertRes.error) {
      return NextResponse.json(
        { ok: false, error: upsertRes.error.message },
        { status: 500 },
      );
    }

    const baseEvent = {
      user_id: user.id,
      device_id: deviceId,
      event_type: "location_updated",
      auth_method: "browser_gps",
      device_name: deviceInfo.deviceName,
      device_type: deviceInfo.deviceType,
      browser: deviceInfo.browserVersion
        ? `${deviceInfo.browser} ${deviceInfo.browserVersion}`
        : deviceInfo.browser,
      os: deviceInfo.osVersion
        ? `${deviceInfo.os} ${deviceInfo.osVersion}`
        : deviceInfo.os,
      ip_address: ipGeo.ipAddress,
      location: gpsGeo.location,
      route: "/admin",
      details: {
        accuracy_m: accuracy,
        latitude: lat,
        longitude: lon,
        source: "browser_gps",
      },
    };

    const evRes = await supabase.from("login_activity_events").insert({
      ...baseEvent,
      raw_ip: ipGeo.rawIp,
      ip_version: ipGeo.ipVersion,
      city: gpsGeo.city,
      region: gpsGeo.region,
      country: gpsGeo.country,
      country_code: gpsGeo.countryCode,
      postal: gpsGeo.postal,
      isp: ipGeo.isp,
      asn: ipGeo.asn,
      latitude: lat,
      longitude: lon,
      accuracy_m: accuracy,
      geo_source: "browser_gps",
    });

    if (evRes.error?.code === "42703") {
      await supabase.from("login_activity_events").insert(baseEvent);
    }

    const response = NextResponse.json({
      ok: true,
      location: gpsGeo.location,
      latitude: lat,
      longitude: lon,
      accuracyMeters: accuracy,
      ipAddress: ipGeo.ipAddress,
      isp: ipGeo.isp,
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
      { ok: false, error: "Failed to update device location" },
      { status: 500 },
    );
  }
}
