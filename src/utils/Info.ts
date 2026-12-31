export type DeviceType = "desktop" | "mobile" | "tablet" | "bot" | "unknown";

export interface ClientDeviceMeta {
  deviceId?: string;
  screenResolution?: string;
  viewport?: string;
  timezone?: string;
  language?: string;
  platform?: string;
  platformVersion?: string;
  model?: string;
  isPwa?: boolean;
  touchPoints?: number;
}

interface NavigatorUADataLike {
  getHighEntropyValues?: (
    hints: string[],
  ) => Promise<{ platformVersion?: string; model?: string }>;
}

let cachedHighEntropyHints: {
  platformVersion?: string;
  model?: string;
} | null = null;
let highEntropyRequestStarted = false;

function primeHighEntropyHints(): void {
  if (typeof window === "undefined" || highEntropyRequestStarted) return;
  const uaData = (
    window.navigator as Navigator & { userAgentData?: NavigatorUADataLike }
  ).userAgentData;
  if (!uaData || typeof uaData.getHighEntropyValues !== "function") return;
  highEntropyRequestStarted = true;
  uaData
    .getHighEntropyValues(["platformVersion", "model"])
    .then((values) => {
      const platformVersion =
        typeof values.platformVersion === "string"
          ? values.platformVersion.trim().slice(0, 32)
          : undefined;
      const model =
        typeof values.model === "string"
          ? values.model.trim().slice(0, 80)
          : undefined;
      cachedHighEntropyHints = {
        platformVersion: platformVersion || undefined,
        model: model || undefined,
      };
    })
    .catch(() => {});
}

function formatAndroidHintVersion(raw: string): string | null {
  const cleaned = raw.replace(/^"+|"+$/g, "").trim();
  const match = cleaned.match(/^(\d+)(?:\.(\d+))?/);
  if (!match) return null;
  const major = Number(match[1]);
  const minor = match[2] ? Number(match[2]) : 0;
  if (!Number.isFinite(major) || major <= 0) return null;
  return minor > 0 ? `${major}.${minor}` : String(major);
}

export interface ParsedDeviceInfo {
  deviceType: DeviceType;
  browser: string;
  browserVersion: string | null;
  os: string;
  osVersion: string | null;
  deviceName: string;
  userAgent: string;
  ipAddress: string;
  location: string | null;
}

export const DEVICE_ID_COOKIE = "moonday_device_id";
export const DEVICE_ID_STORAGE_KEY = "moonday_device_id";

function cleanHeader(value: string | null, maxLen = 160): string | null {
  if (!value) return null;
  const trimmed = value.replace(/\s+/g, " ").trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

function decodeHeaderValue(value: string | null): string | null {
  const cleaned = cleanHeader(value, 100);
  if (!cleaned) return null;
  try {
    return decodeURIComponent(cleaned);
  } catch {
    return cleaned;
  }
}

export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.replace(/^::ffff:/i, "").slice(0, 64);
  }
  const realIp =
    headers.get("cf-connecting-ip") ||
    headers.get("x-real-ip") ||
    headers.get("true-client-ip");
  if (realIp) {
    return realIp.trim().replace(/^::ffff:/i, "").slice(0, 64);
  }
  return "Unknown IP";
}

export function extractApproxLocation(headers: Headers): string | null {
  const city = decodeHeaderValue(
    headers.get("x-vercel-ip-city") || headers.get("cf-ipcity"),
  );
  const region = decodeHeaderValue(
    headers.get("x-vercel-ip-country-region") ||
      headers.get("cf-region-code") ||
      headers.get("cf-region"),
  );
  const country = decodeHeaderValue(
    headers.get("x-vercel-ip-country") || headers.get("cf-ipcountry"),
  );

  const parts = [city, region, country].filter(
    (p): p is string => Boolean(p) && p !== "XX" && p !== "T1",
  );
  return parts.length > 0 ? parts.join(", ") : null;
}

function detectBrowser(
  ua: string,
  secChUa: string | null,
): { browser: string; version: string | null } {
  const brandHint = secChUa || "";

  const rules: Array<{ test: RegExp; name: string; version?: RegExp }> = [
    { test: /EdgA?\/([\d.]+)/i, name: "Microsoft Edge", version: /EdgA?\/([\d.]+)/i },
    { test: /OPR\/([\d.]+)|Opera\/([\d.]+)/i, name: "Opera", version: /(?:OPR|Opera)\/([\d.]+)/i },
    { test: /SamsungBrowser\/([\d.]+)/i, name: "Samsung Internet", version: /SamsungBrowser\/([\d.]+)/i },
    { test: /Brave/i, name: "Brave", version: /Chrome\/([\d.]+)/i },
    { test: /Vivaldi\/([\d.]+)/i, name: "Vivaldi", version: /Vivaldi\/([\d.]+)/i },
    { test: /UCBrowser\/([\d.]+)/i, name: "UC Browser", version: /UCBrowser\/([\d.]+)/i },
    { test: /CriOS\/([\d.]+)/i, name: "Chrome (iOS)", version: /CriOS\/([\d.]+)/i },
    { test: /FxiOS\/([\d.]+)/i, name: "Firefox (iOS)", version: /FxiOS\/([\d.]+)/i },
    { test: /Firefox\/([\d.]+)/i, name: "Firefox", version: /Firefox\/([\d.]+)/i },
    { test: /Chrome\/([\d.]+)/i, name: "Chrome", version: /Chrome\/([\d.]+)/i },
    { test: /Version\/([\d.]+).*Safari/i, name: "Safari", version: /Version\/([\d.]+)/i },
    { test: /Safari\/([\d.]+)/i, name: "Safari" },
  ];

  if (/Brave/i.test(brandHint)) {
    const v = ua.match(/Chrome\/([\d.]+)/i)?.[1] ?? null;
    return { browser: "Brave", version: v ? v.split(".")[0] : null };
  }

  for (const rule of rules) {
    if (rule.test.test(ua)) {
      const fullVersion = rule.version ? ua.match(rule.version)?.[1] ?? null : null;
      const majorVersion = fullVersion ? fullVersion.split(".")[0] : null;
      return { browser: rule.name, version: majorVersion };
    }
  }

  if (ua.includes("curl/")) return { browser: "cURL", version: null };
  return { browser: "Unknown Browser", version: null };
}

function detectOs(
  ua: string,
  platformHint: string | null,
): { os: string; version: string | null } {
  const winMatch = ua.match(/Windows NT ([\d.]+)/i);
  if (winMatch) {
    const nt = winMatch[1];
    const label =
      nt === "10.0"
        ? platformHint && /13|14|15/.test(platformHint)
          ? "11"
          : "10/11"
        : nt === "6.3"
          ? "8.1"
          : nt === "6.2"
            ? "8"
            : nt === "6.1"
              ? "7"
              : nt;
    return { os: "Windows", version: label };
  }

  const iosMatch = ua.match(/(?:iPhone|iPad|iPod).*?OS ([\d_]+)/i);
  if (iosMatch) {
    const isPad = /iPad/i.test(ua);
    return {
      os: isPad ? "iPadOS" : "iOS",
      version: iosMatch[1].replace(/_/g, "."),
    };
  }

  const androidMatch = ua.match(/Android ([\d.]+)/i);
  if (androidMatch) {
    const hintVersion = platformHint
      ? formatAndroidHintVersion(platformHint)
      : null;
    return { os: "Android", version: hintVersion || androidMatch[1] };
  }

  const macMatch = ua.match(/Mac OS X ([\d_]+)/i);
  if (macMatch) {
    return {
      os: "macOS",
      version: macMatch[1].replace(/_/g, "."),
    };
  }

  if (/CrOS/i.test(ua)) return { os: "ChromeOS", version: null };
  if (/Ubuntu/i.test(ua)) return { os: "Ubuntu Linux", version: null };
  if (/Linux/i.test(ua)) return { os: "Linux", version: null };

  return { os: "Unknown OS", version: null };
}

function detectDeviceType(ua: string, platformHint?: string | null): DeviceType {
  if (/bot|crawl|spider|slurp|headless/i.test(ua)) return "bot";
  if (/iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua)) {
    return "tablet";
  }
  if (
    /Mobile|iPhone|iPod|Android.*Mobile|Windows Phone|BlackBerry|IEMobile|Opera Mini/i.test(
      ua,
    )
  ) {
    return "mobile";
  }
  if (platformHint && /MacIntel/i.test(platformHint) && /Mobile/i.test(ua)) {
    return "tablet";
  }
  if (ua) return "desktop";
  return "unknown";
}

function detectHardwareHint(ua: string): string | null {
  if (/iPhone/i.test(ua)) return "iPhone";
  if (/iPad/i.test(ua)) return "iPad";
  if (/Pixel\s?[0-9a-zA-Z]+/i.test(ua)) {
    return ua.match(/Pixel\s?[0-9a-zA-Z]+/i)?.[0] ?? "Pixel";
  }
  const samsung = ua.match(/\b(SM-[A-Z0-9]+)\b/i);
  if (samsung) return `Samsung (${samsung[1]})`;
  if (/Macintosh/i.test(ua)) return "Mac";
  return null;
}

export function parseDeviceInfoFromHeaders(
  headers: Headers,
  clientMeta?: ClientDeviceMeta | null,
): ParsedDeviceInfo {
  const ua = cleanHeader(headers.get("user-agent"), 512) || "";
  const secChUa = cleanHeader(headers.get("sec-ch-ua"), 240);
  const secPlatformVersion = cleanHeader(
    headers.get("sec-ch-ua-platform-version"),
    40,
  );
  const resolvedPlatformVersion =
    cleanHeader(clientMeta?.platformVersion ?? null, 40) || secPlatformVersion;
  const platformHint =
    cleanHeader(clientMeta?.platform ?? null, 60) ||
    cleanHeader(headers.get("sec-ch-ua-platform"), 60) ||
    resolvedPlatformVersion;

  const { browser, version: browserVersion } = detectBrowser(ua, secChUa);
  const { os, version: osVersion } = detectOs(ua, resolvedPlatformVersion);
  const deviceType = detectDeviceType(ua, platformHint);
  const rawModel =
    cleanHeader(clientMeta?.model ?? null, 80)?.replace(/^"+|"+$/g, "").trim() ||
    cleanHeader(headers.get("sec-ch-ua-model"), 80)
      ?.replace(/^"+|"+$/g, "")
      .trim() ||
    null;
  const modelLabel = rawModel
    ? /^SM-[A-Z0-9]+$/i.test(rawModel)
      ? `Samsung (${rawModel.toUpperCase()})`
      : rawModel
    : null;
  const hardwareHint = modelLabel || detectHardwareHint(ua);

  const osLabel = osVersion ? `${os} ${osVersion}` : os;
  const browserLabel = browserVersion ? `${browser} ${browserVersion}` : browser;
  const deviceName = hardwareHint
    ? `${hardwareHint} · ${browserLabel}`
    : `${osLabel} · ${browserLabel}`;

  return {
    deviceType,
    browser,
    browserVersion,
    os,
    osVersion,
    deviceName: deviceName.slice(0, 120),
    userAgent: ua,
    ipAddress: extractClientIp(headers),
    location: extractApproxLocation(headers),
  };
}

export function sanitizeDeviceId(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, "");
  if (cleaned.length < 8 || cleaned.length > 80) return null;
  return cleaned;
}

export function collectClientDeviceMeta(): ClientDeviceMeta {
  if (typeof window === "undefined") return {};
  let storedId: string | undefined;
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) {
      storedId = existing;
    } else if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      storedId = `md_${crypto.randomUUID()}`;
      window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, storedId);
    }
  } catch {}

  const isPwa =
    typeof window.matchMedia === "function" &&
    (window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone));

  const timezone = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
    } catch {
      return undefined;
    }
  })();

  primeHighEntropyHints();

  return {
    deviceId: storedId,
    screenResolution: `${window.screen?.width ?? 0}x${window.screen?.height ?? 0}`,
    viewport: `${window.innerWidth}x${window.innerHeight}`,
    timezone,
    language: window.navigator?.language || undefined,
    platform: window.navigator?.platform || undefined,
    platformVersion: cachedHighEntropyHints?.platformVersion,
    model: cachedHighEntropyHints?.model,
    touchPoints: window.navigator?.maxTouchPoints ?? 0,
    isPwa,
  };
}

export function parseCookieHeaderValue(
  cookieHeader: string | null,
  name: string,
): string | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return null;
}

export function resolveDeviceId(
  headers: Headers,
  clientDeviceId?: string | null,
): { deviceId: string; shouldSetCookie: boolean } {
  const fromCookie = sanitizeDeviceId(
    parseCookieHeaderValue(headers.get("cookie"), DEVICE_ID_COOKIE),
  );
  if (fromCookie) {
    return { deviceId: fromCookie, shouldSetCookie: false };
  }
  const fromClient = sanitizeDeviceId(clientDeviceId);
  if (fromClient) {
    return { deviceId: fromClient, shouldSetCookie: true };
  }
  const generated =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? `md_${crypto.randomUUID()}`
      : `md_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
  return { deviceId: generated, shouldSetCookie: true };
}
