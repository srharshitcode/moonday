import { NextResponse } from "next/server";
import { getServerAdminStatus } from "@/utils/adminAuth";
import { fetchAdminOverviewPayload } from "@/utils/adminOverview";
import {
  DEVICE_ID_COOKIE,
  parseCookieHeaderValue,
  sanitizeDeviceId,
} from "@/utils/deviceInfo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { user, isAdmin, displayName } = await getServerAdminStatus();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAdmin) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const currentDeviceId = sanitizeDeviceId(
    parseCookieHeaderValue(request.headers.get("cookie"), DEVICE_ID_COOKIE),
  );

  const payload = await fetchAdminOverviewPayload(
    user,
    displayName,
    currentDeviceId,
  );

  return NextResponse.json(payload, {
    headers: { "Cache-Control": "no-store, private" },
  });
}
