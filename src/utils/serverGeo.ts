export interface ResolvedGeoInfo {
  ipAddress: string;
  rawIp: string;
  ipVersion: "IPv4" | "IPv6" | "Unknown";
  isLocalhostOrPrivate: boolean;
  city: string | null;
  region: string | null;
  country: string | null;
  countryCode: string | null;
  postal: string | null;
  isp: string | null;
  asn: string | null;
  latitude: number | null;
  longitude: number | null;
  timezone: string | null;
  location: string | null;
  geoSource: "browser_gps" | "cdn_headers" | "ipwho_is" | "ipapi_co" | "none";
}

interface CacheEntry {
  data: ResolvedGeoInfo;
  expiresAt: number;
}

const geoCache = new Map<string, CacheEntry>();
const PUBLIC_SELF_CACHE_KEY = "__server_public_ip__";

function decodeHeader(value: string | null, maxLen = 100): string | null {
  if (!value) return null;
  const trimmed = value.replace(/\s+/g, " ").trim().slice(0, maxLen);
  if (!trimmed) return null;
  try {
    return decodeURIComponent(trimmed);
  } catch {
    return trimmed;
  }
}

export function normalizeIp(raw: string | null): string {
  if (!raw) return "";
  let cleaned = raw.trim();
  if (cleaned.startsWith("[") && cleaned.includes("]")) {
    cleaned = cleaned.slice(1, cleaned.indexOf("]"));
  }
  cleaned = cleaned.replace(/^::ffff:/i, "");
  return cleaned.slice(0, 64);
}

export function detectIpVersion(ip: string): "IPv4" | "IPv6" | "Unknown" {
  if (!ip) return "Unknown";
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) return "IPv4";
  if (ip.includes(":")) return "IPv6";
  return "Unknown";
}

export function isPrivateOrLoopbackIp(ip: string): boolean {
  if (!ip) return true;
  const lower = ip.toLowerCase();
  if (
    lower === "::1" ||
    lower === "0:0:0:0:0:0:0:1" ||
    lower === "::" ||
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower.startsWith("127.")
  ) {
    return true;
  }
  if (
    lower.startsWith("10.") ||
    lower.startsWith("192.168.") ||
    lower.startsWith("169.254.") ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(lower)
  ) {
    return true;
  }
  if (
    lower.startsWith("fc") ||
    lower.startsWith("fd") ||
    lower.startsWith("fe80:")
  ) {
    return true;
  }
  return false;
}

function extractRawRequestIp(headers: Headers): string {
  const cfIp = normalizeIp(headers.get("cf-connecting-ip"));
  if (cfIp) return cfIp;

  const trueClientIp = normalizeIp(headers.get("true-client-ip"));
  if (trueClientIp) return trueClientIp;

  const xff = headers.get("x-forwarded-for");
  if (xff) {
    const candidates = xff.split(",").map((p) => normalizeIp(p)).filter(Boolean);
    const firstPublic = candidates.find((ip) => !isPrivateOrLoopbackIp(ip));
    if (firstPublic) return firstPublic;
    if (candidates[0]) return candidates[0];
  }

  const realIp = normalizeIp(headers.get("x-real-ip"));
  if (realIp) return realIp;

  return "::1";
}

function buildLocationLabel(parts: Array<string | null | undefined>): string | null {
  const clean = parts
    .map((p) => (typeof p === "string" ? p.trim() : ""))
    .filter((p) => p && p !== "XX" && p !== "T1");
  const deduped = Array.from(new Set(clean));
  return deduped.length > 0 ? deduped.join(", ") : null;
}

function parseNumberOrNull(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string" && raw.trim()) {
    const n = Number(raw);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function readCdnGeoHeaders(
  headers: Headers,
  rawIp: string,
): ResolvedGeoInfo | null {
  const city = decodeHeader(
    headers.get("x-vercel-ip-city") || headers.get("cf-ipcity"),
  );
  const region = decodeHeader(
    headers.get("x-vercel-ip-country-region") ||
      headers.get("cf-region") ||
      headers.get("cf-region-code"),
  );
  const country = decodeHeader(
    headers.get("x-vercel-ip-country") || headers.get("cf-ipcountry"),
  );
  const postal = decodeHeader(
    headers.get("x-vercel-ip-postal-code") || headers.get("cf-postal-code"),
    24,
  );
  const latitude = parseNumberOrNull(
    headers.get("x-vercel-ip-latitude") || headers.get("cf-iplatitude"),
  );
  const longitude = parseNumberOrNull(
    headers.get("x-vercel-ip-longitude") || headers.get("cf-iplongitude"),
  );
  const timezone = decodeHeader(
    headers.get("x-vercel-ip-timezone") || headers.get("cf-timezone"),
    64,
  );

  const location = buildLocationLabel([city, region, country]);
  if (!location || isPrivateOrLoopbackIp(rawIp)) return null;

  return {
    ipAddress: rawIp,
    rawIp,
    ipVersion: detectIpVersion(rawIp),
    isLocalhostOrPrivate: false,
    city,
    region,
    country,
    countryCode: country && country.length === 2 ? country.toUpperCase() : null,
    postal,
    isp: null,
    asn: null,
    latitude,
    longitude,
    timezone,
    location,
    geoSource: "cdn_headers",
  };
}

async function fetchIpWhoIs(targetIp?: string): Promise<ResolvedGeoInfo | null> {
  try {
    const endpoint = targetIp
      ? `https://ipwho.is/${encodeURIComponent(targetIp)}`
      : "https://ipwho.is/";
    const res = await fetch(endpoint, {
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      success?: boolean;
      ip?: string;
      type?: string;
      city?: string;
      region?: string;
      country?: string;
      country_code?: string;
      postal?: string;
      latitude?: number;
      longitude?: number;
      connection?: {
        asn?: number;
        org?: string;
        isp?: string;
      };
      timezone?: {
        id?: string;
      };
    };
    if (data.success === false || !data.ip) return null;

    const ip = normalizeIp(data.ip);
    const city = data.city?.trim() || null;
    const region = data.region?.trim() || null;
    const country = data.country?.trim() || null;
    const isp = data.connection?.isp?.trim() || data.connection?.org?.trim() || null;
    const asn =
      typeof data.connection?.asn === "number"
        ? `AS${data.connection.asn}`
        : null;

    return {
      ipAddress: ip,
      rawIp: targetIp || "::1",
      ipVersion:
        data.type === "IPv4" || data.type === "IPv6"
          ? data.type
          : detectIpVersion(ip),
      isLocalhostOrPrivate: false,
      city,
      region,
      country,
      countryCode: data.country_code?.trim().toUpperCase() || null,
      postal: data.postal?.trim() || null,
      isp,
      asn,
      latitude: parseNumberOrNull(data.latitude),
      longitude: parseNumberOrNull(data.longitude),
      timezone: data.timezone?.id?.trim() || null,
      location: buildLocationLabel([city, region, country]),
      geoSource: "ipwho_is",
    };
  } catch {
    return null;
  }
}

async function fetchIpApiCo(targetIp?: string): Promise<ResolvedGeoInfo | null> {
  try {
    const endpoint = targetIp
      ? `https://ipapi.co/${encodeURIComponent(targetIp)}/json/`
      : "https://ipapi.co/json/";
    const res = await fetch(endpoint, {
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
      headers: {
        Accept: "application/json",
        "User-Agent": "MoonDayApp/1.0",
      },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      error?: boolean;
      ip?: string;
      version?: string;
      city?: string;
      region?: string;
      country_name?: string;
      country_code?: string;
      postal?: string;
      org?: string;
      asn?: string;
      latitude?: number;
      longitude?: number;
      timezone?: string;
    };
    if (data.error || !data.ip) return null;

    const ip = normalizeIp(data.ip);
    const city = data.city?.trim() || null;
    const region = data.region?.trim() || null;
    const country = data.country_name?.trim() || null;

    return {
      ipAddress: ip,
      rawIp: targetIp || "::1",
      ipVersion:
        data.version === "IPv4" || data.version === "IPv6"
          ? data.version
          : detectIpVersion(ip),
      isLocalhostOrPrivate: false,
      city,
      region,
      country,
      countryCode: data.country_code?.trim().toUpperCase() || null,
      postal: data.postal?.trim() || null,
      isp: data.org?.trim() || null,
      asn: data.asn?.trim() || null,
      latitude: parseNumberOrNull(data.latitude),
      longitude: parseNumberOrNull(data.longitude),
      timezone: data.timezone?.trim() || null,
      location: buildLocationLabel([city, region, country]),
      geoSource: "ipapi_co",
    };
  } catch {
    return null;
  }
}

export async function resolveAccurateIpAndGeo(
  headers: Headers,
): Promise<ResolvedGeoInfo> {
  const rawIp = extractRawRequestIp(headers);
  const isPrivate = isPrivateOrLoopbackIp(rawIp);

  const fromCdn = readCdnGeoHeaders(headers, rawIp);
  if (fromCdn) return fromCdn;

  const cacheKey = isPrivate ? PUBLIC_SELF_CACHE_KEY : rawIp;
  const now = Date.now();
  const cached = geoCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return {
      ...cached.data,
      rawIp,
      isLocalhostOrPrivate: isPrivate,
    };
  }

  const targetIp = isPrivate ? undefined : rawIp;
  const resolved =
    (await fetchIpWhoIs(targetIp)) || (await fetchIpApiCo(targetIp));

  if (resolved) {
    const finalEntry: ResolvedGeoInfo = {
      ...resolved,
      rawIp,
      isLocalhostOrPrivate: isPrivate,
    };
    geoCache.set(cacheKey, {
      data: finalEntry,
      expiresAt: now + (isPrivate ? 10 * 60_000 : 60 * 60_000),
    });
    return finalEntry;
  }

  return {
    ipAddress: rawIp || "Unknown IP",
    rawIp,
    ipVersion: detectIpVersion(rawIp),
    isLocalhostOrPrivate: isPrivate,
    city: null,
    region: null,
    country: null,
    countryCode: null,
    postal: null,
    isp: null,
    asn: null,
    latitude: null,
    longitude: null,
    timezone: null,
    location: null,
    geoSource: "none",
  };
}

export async function reverseGeocodeGps(
  latitude: number,
  longitude: number,
): Promise<{
  city: string | null;
  region: string | null;
  country: string | null;
  countryCode: string | null;
  postal: string | null;
  location: string;
}> {
  const fallbackLabel = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(String(latitude))}&lon=${encodeURIComponent(String(longitude))}&zoom=16&addressdetails=1`;
    const res = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
      headers: {
        Accept: "application/json",
        "User-Agent": "MoonDayTracker/1.0 (https://moonday.local)",
      },
    });
    if (!res.ok) {
      return {
        city: null,
        region: null,
        country: null,
        countryCode: null,
        postal: null,
        location: fallbackLabel,
      };
    }
    const data = (await res.json()) as {
      display_name?: string;
      address?: {
        road?: string;
        neighbourhood?: string;
        suburb?: string;
        city?: string;
        town?: string;
        village?: string;
        county?: string;
        state?: string;
        country?: string;
        country_code?: string;
        postcode?: string;
      };
    };
    const addr = data.address || {};
    const area = addr.suburb || addr.neighbourhood || addr.road || null;
    const city =
      addr.city || addr.town || addr.village || addr.county || null;
    const region = addr.state || null;
    const country = addr.country || null;
    const location =
      buildLocationLabel([area, city, region, country]) ||
      data.display_name?.split(",").slice(0, 4).join(",").trim() ||
      fallbackLabel;

    return {
      city,
      region,
      country,
      countryCode: addr.country_code?.toUpperCase() || null,
      postal: addr.postcode || null,
      location: location.slice(0, 180),
    };
  } catch {
    return {
      city: null,
      region: null,
      country: null,
      countryCode: null,
      postal: null,
      location: fallbackLabel,
    };
  }
}
