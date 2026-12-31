import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  DEVICE_ID_COOKIE,
  parseDeviceInfoFromHeaders,
  resolveDeviceId,
} from "@/utils/Info";
import { resolveAccurateIpAndGeo } from "@/utils/serverGeo";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next");
  const safeNext =
    rawNext &&
    rawNext.startsWith("/") &&
    !rawNext.startsWith("//") &&
    !rawNext.startsWith("/\\")
      ? rawNext
      : "/";
  const response = NextResponse.redirect(`${origin}${safeNext}`);

  if (code) {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          },
        },
      },
    );

    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data?.user) {
      try {
        const deviceInfo = parseDeviceInfoFromHeaders(request.headers);
        const geo = await resolveAccurateIpAndGeo(request.headers);
        const { deviceId, shouldSetCookie } = resolveDeviceId(request.headers);
        const nowIso = new Date().toISOString();

        const { data: existing } = await supabase
          .from("login_device_sessions")
          .select("login_count, first_login_at")
          .eq("user_id", data.user.id)
          .eq("device_id", deviceId)
          .maybeSingle();

        const isNewDevice = !existing;
        const nextLoginCount = existing ? (existing.login_count ?? 1) + 1 : 1;

        const baseSession = {
          user_id: data.user.id,
          device_id: deviceId,
          device_name: deviceInfo.deviceName,
          device_type: deviceInfo.deviceType,
          browser: deviceInfo.browser,
          browser_version: deviceInfo.browserVersion,
          os: deviceInfo.os,
          os_version: deviceInfo.osVersion,
          ip_address: geo.ipAddress,
          location: geo.location,
          timezone: geo.timezone,
          user_agent: deviceInfo.userAgent,
          current_page_name: "Dashboard",
          current_page_path: "/",
          is_active: true,
          last_event: "auth_callback_sign_in",
          login_count: nextLoginCount,
          first_login_at: existing?.first_login_at ?? nowIso,
          last_login_at: nowIso,
          last_seen_at: nowIso,
          last_signed_out_at: null,
          revoked_at: null,
        };

        const upRes = await supabase.from("login_device_sessions").upsert(
          {
            ...baseSession,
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
          },
          { onConflict: "user_id,device_id" },
        );
        if (upRes.error?.code === "42703") {
          await supabase
            .from("login_device_sessions")
            .upsert(baseSession, { onConflict: "user_id,device_id" });
        }

        const baseEvent = {
          user_id: data.user.id,
          device_id: deviceId,
          event_type: isNewDevice ? "new_device_sign_in" : "sign_in",
          auth_method: "callback_link_or_oauth",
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
          timezone: geo.timezone,
          user_agent: deviceInfo.userAgent,
          route: "/",
          details: {
            source: "auth_callback",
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

        if (shouldSetCookie) {
          response.cookies.set(DEVICE_ID_COOKIE, deviceId, {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
            path: "/",
            maxAge: 60 * 60 * 24 * 365,
          });
        }
      } catch {
      }
    }
  }

  return response;
}
