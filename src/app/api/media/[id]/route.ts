import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ASSET_ENV_MAP: Record<string, string | undefined> = {
  
    // 4 Ambient Audio Tracks

  study: process.env.GITHUB_ASSET_STUDY_ID,
  midnight: process.env.GITHUB_ASSET_MIDNIGHT_ID,
  rain: process.env.GITHUB_ASSET_RAIN_ID,
  thepossibleaudio: process.env.GITHUB_ASSET_THEPOSSIBLEAUDIO_ID,

  // 3 Wallpapers
  
  wallpaper: process.env.GITHUB_ASSET_WALLPAPER_ID,
  thepossiblewall: process.env.GITHUB_ASSET_THEPOSSIBLEWALL_ID,
  stillwallpaper: process.env.GITHUB_ASSET_STILLWALLPAPER_ID,
};

interface CachedSignedAsset {
  url: string;
  expiresAt: number;
}

const signedUrlCache = new Map<string, CachedSignedAsset>();
const inFlightResolutions = new Map<
  string,
  Promise<CachedSignedAsset | null>
>();

function parseSignedUrlExpiry(signedUrl: string): number {
  const now = Date.now();
  const fallbackMs = 45_000;
  try {
    const parsed = new URL(signedUrl);

    const se = parsed.searchParams.get("se");
    if (se) {
      const ms = Date.parse(se);
      if (Number.isFinite(ms) && ms > now + 20_000) {
        return ms - 15_000;
      }
    }

    // Unix epoch `exp` / `Expires` fallback

    const exp =
      parsed.searchParams.get("exp") || parsed.searchParams.get("Expires");
    if (exp) {
      const sec = Number(exp);
      if (Number.isFinite(sec) && sec * 1000 > now + 20_000) {
        return sec * 1000 - 15_000;
      }
    }
  } catch {}
  return now + fallbackMs;
}

async function resolvePrivateAsset(
  id: string,
  forceRefresh: boolean,
): Promise<CachedSignedAsset | null> {
  const assetId = ASSET_ENV_MAP[id];
  const token = process.env.GITHUB_MEDIA_TOKEN;
  const owner = process.env.GITHUB_MEDIA_OWNER;
  const repo = process.env.GITHUB_MEDIA_REPO;

  if (!assetId || !token || !owner || !repo) return null;

  const now = Date.now();
  if (!forceRefresh) {
    const cached = signedUrlCache.get(id);
    if (cached && cached.expiresAt > now) {
      return cached;
    }
  }

  const existing = inFlightResolutions.get(id);
  if (existing && !forceRefresh) return existing;

  const promise = (async () => {
    try {
      const ghRes = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/releases/assets/${assetId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/octet-stream",
            "X-GitHub-Api-Version": "2022-11-28",
          },
          redirect: "manual",
          cache: "no-store",
        },
      );

      const signedUrl = ghRes.headers.get("location");
      if (!signedUrl) return null;

      const entry: CachedSignedAsset = {
        url: signedUrl,
        expiresAt: parseSignedUrlExpiry(signedUrl),
      };
      signedUrlCache.set(id, entry);
      return entry;
    } finally {
      inFlightResolutions.delete(id);
    }
  })();

  inFlightResolutions.set(id, promise);
  return promise;
}

async function handleMediaRequest(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!ASSET_ENV_MAP[id]) {
    return NextResponse.json(
      { error: `Media asset "${id}" is not configured` },
      { status: 404 },
    );
  }

  const reqUrl = new URL(request.url);
  const mode = reqUrl.searchParams.get("mode");
  const forceRefresh = reqUrl.searchParams.has("r");

  const resolved = await resolvePrivateAsset(id, forceRefresh);
  if (!resolved) {
    return NextResponse.json(
      { error: "Could not resolve private media asset" },
      { status: 502 },
    );
  }

  const ttlSec = Math.max(
    10,
    Math.floor((resolved.expiresAt - Date.now()) / 1000),
  );

  if (mode === "url") {
    return NextResponse.json(
      { url: resolved.url, expiresAt: resolved.expiresAt },
      {
        status: 200,
        headers: {
          "Cache-Control": `private, max-age=${ttlSec}`,
        },
      },
    );
  }

  return NextResponse.redirect(resolved.url, {
    status: 302,
    headers: {
      "Cache-Control": `private, max-age=${ttlSec}`,
    },
  });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleMediaRequest(request, context);
}

export async function HEAD(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleMediaRequest(request, context);
}
