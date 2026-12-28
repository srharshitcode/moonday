"use client";

import React, {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
  memo,
} from "react";
import Link from "next/link";
import { format } from "date-fns";
import { createClient } from "@/utils/supabase/client";
import {
  DEFAULT_APP_TAB_TITLE,
  appendUserFirstNameToTitle,
} from "@/utils/userTabTitle";
import { useUserFirstName } from "@/components/TabTitleSync";
import {
  Settings,
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  Plus,
  Minus,
  Trash2,
  Check,
  Upload,
  Volume2,
  VolumeX,
  Image as ImageIcon,
  Film,
  Music,
  ArrowLeft,
  Maximize2,
  Minimize2,
  X,
  Download,
  Bell,
  Clock,
  Palette,
  Headphones,
  Sliders,
  Sparkles,
  Target,
  Eye,
  EyeOff,
  Sun,
  Monitor,
  Cloud,
  CloudOff,
  Search,
} from "lucide-react";

type TimerMode = "focus" | "shortBreak" | "longBreak";

type AcousticTone =
  | "velvet_harp"
  | "singing_bowl"
  | "kalimba_drop"
  | "raindrop_chime"
  | "music_box"
  | "solfeggio528"
  | "whisper_bell"
  | "custom_upload"
  | "silent";

type AmbientSoundId =
  | "none"
  | "deep_focus_study"
  | "midnight_deep_focus"
  | "deep_mountain_rain"
  | "the_possible_audio"
  | "soft_rain"
  | "pink_noise"
  | "forest_wind"
  | "binaural_432"
  | "warm_drone"
  | "custom_audio";

type HostedWallpaperId =
  | "none"
  | "sanctuary_live"
  | "the_possible_live"
  | "still_sanctuary";

type IdleDisplayMode = "off" | "fade" | "hide";
type FontStyleId = "serif" | "sans" | "mono";
type TimerVisualStyle = "ring" | "minimal" | "bar";
type SettingsSectionId =
  | "pacing"
  | "scenes"
  | "dial"
  | "ambient"
  | "chimes"
  | "zen";
type TaskSyncState = "loading" | "synced" | "saving" | "local";

interface TodoItem {
  id: string;
  text: string;
  completed: boolean;
  estPomodoros: number;
  completedPomodoros: number;
}

interface DbPomodoroTask {
  id: string;
  user_id: string;
  text: string;
  completed: boolean;
  est_pomodoros: number;
  completed_pomodoros: number;
  is_active: boolean;
  sort_order: number;
}

interface IllustratedTheme {
  id: string;
  name: string;
  subtitle: string;
  isDark: boolean;
  bgGradient: string;
  accentHex: string;
  cardBg: string;
  modalBg: string;
  textColor: string;
  mutedColor: string;
  horizonColors: [string, string, string];
  celestialColor: string;
}

interface AdaptivePalette {
  isDark: boolean;
  accentHex: string;
  tintRgb: [number, number, number];
  modalBg: string;
  textColor: string;
  mutedColor: string;
  borderColor: string;
  baseHex: string;
}

interface ResolvedMediaAsset {
  url: string;
  expiresAt: number;
}

const STORAGE_KEY = "moonday_pomodoro_sanctuary_v1";
const TODO_BATCH_SIZE = 40;
const QUICK_CUSTOM_MINUTES = [5, 10, 15, 25, 30, 45, 60, 90, 120] as const;
function formatTimerDigits(secs: number): string {
  const safe = Math.max(0, Math.floor(secs));
  if (safe >= 6000) {
    const h = Math.floor(safe / 3600);
    const m = Math.floor((safe % 3600) / 60);
    const s = safe % 60;
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function createTaskUuid(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

// ============================================================================
// 4 PRIVATE HOSTED AMBIENT AUDIO TRACKS 
// ============================================================================

const CURATED_AMBIENT_TRACKS: Array<{
  id: Extract<
    AmbientSoundId,
    | "deep_focus_study"
    | "midnight_deep_focus"
    | "deep_mountain_rain"
    | "the_possible_audio"
  >;
  mediaKey: string;
  label: string;
  sub: string;
  badge: string;
  url: string;
}> = [
  {
    id: "deep_focus_study",
    mediaKey: "study",
    label: "Deep Focus Ambient Study",
    sub: "Warm studio flow for reading & coding",
    badge: "Studio",
    url: "/api/media/study",
  },
  {
    id: "midnight_deep_focus",
    mediaKey: "midnight",
    label: "Midnight Deep Focus",
    sub: "Late-night atmospheric immersion",
    badge: "Studio",
    url: "/api/media/midnight",
  },
  {
    id: "deep_mountain_rain",
    mediaKey: "rain",
    label: "Deep Mountain Rain",
    sub: "Continuous natural mountain rainfall",
    badge: "Studio",
    url: "/api/media/rain",
  },
  {
    id: "the_possible_audio",
    mediaKey: "thepossibleaudio",
    label: "The Possible",
    sub: "Signature studio focus soundscape",
    badge: "Studio",
    url: "/api/media/thepossibleaudio",
  },
];

// ============================================================================
// 3 PRIVATE HOSTED WALLPAPERS 
// ============================================================================

const HOSTED_WALLPAPERS: Array<{
  id: Exclude<HostedWallpaperId, "none">;
  mediaKey: string;
  label: string;
  sub: string;
  type: "video" | "image";
  badge: string;
  url: string;
}> = [
  {
    id: "sanctuary_live",
    mediaKey: "wallpaper",
    label: "Sanctuary Live Wallpaper",
    sub: "2-minute looping motion backdrop",
    type: "video",
    badge: "Live Loop",
    url: "/api/media/wallpaper",
  },
  {
    id: "the_possible_live",
    mediaKey: "thepossiblewall",
    label: "The Possible Live",
    sub: "Looping cinematic focus backdrop",
    type: "video",
    badge: "Live Loop",
    url: "/api/media/thepossiblewall",
  },
  {
    id: "still_sanctuary",
    mediaKey: "stillwallpaper",
    label: "Sanctuary Still Wallpaper",
    sub: "Crisp zero-motion HD atmosphere",
    type: "image",
    badge: "HD Still",
    url: "/api/media/stillwallpaper",
  },
];

const VALID_HOSTED_WALLPAPER_IDS: ReadonlyArray<HostedWallpaperId> = [
  "none",
  "sanctuary_live",
  "the_possible_live",
  "still_sanctuary",
];

const VALID_PERSISTABLE_AMBIENT_IDS: ReadonlyArray<AmbientSoundId> = [
  "none",
  "deep_focus_study",
  "midnight_deep_focus",
  "deep_mountain_rain",
  "the_possible_audio",
  "soft_rain",
  "pink_noise",
  "forest_wind",
  "binaural_432",
  "warm_drone",
];

// ============================================================================
// CLIENT-SIDE DIRECT CDN URL CACHE 
// ============================================================================

const clientMediaUrlCache = new Map<string, ResolvedMediaAsset>();

async function resolveDirectMediaAsset(
  mediaKey: string,
  forceRefresh = false,
): Promise<ResolvedMediaAsset> {
  const now = Date.now();
  if (!forceRefresh) {
    const cached = clientMediaUrlCache.get(mediaKey);
    if (cached && cached.expiresAt > now + 5_000) {
      return cached;
    }
  }

  try {
    const query = forceRefresh ? `?mode=url&r=${now}` : "?mode=url";
    const res = await fetch(`/api/media/${mediaKey}${query}`, {
      credentials: "same-origin",
    });
    if (res.ok) {
      const data = (await res.json()) as { url?: string; expiresAt?: number };
      if (data?.url) {
        const entry: ResolvedMediaAsset = {
          url: data.url,
          expiresAt: data.expiresAt || now + 40_000,
        };
        clientMediaUrlCache.set(mediaKey, entry);
        return entry;
      }
    }
  } catch {}

  return {
    url: forceRefresh
      ? `/api/media/${mediaKey}?r=${now}`
      : `/api/media/${mediaKey}`,
    expiresAt: now + 30_000,
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0");
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
}

function extractPaletteFromImageElement(
  img: HTMLImageElement,
): AdaptivePalette | null {
  try {
    const canvas = document.createElement("canvas");
    const size = 24;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let count = 0;

    let bestAccent = { r: 148, g: 82, b: 106, score: -1 };

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 128) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      rSum += r;
      gSum += g;
      bSum += b;
      count++;

      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const sat = max === 0 ? 0 : (max - min) / max;
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const lumWeight = 1 - Math.abs(lum - 0.5) * 1.4;
      const score = sat * Math.max(0.15, lumWeight);
      if (score > bestAccent.score) {
        bestAccent = { r, g, b, score };
      }
    }

    if (count === 0) return null;

    const avgR = Math.round(rSum / count);
    const avgG = Math.round(gSum / count);
    const avgB = Math.round(bSum / count);
    const avgLum = (0.299 * avgR + 0.587 * avgG + 0.114 * avgB) / 255;
    const isDark = avgLum < 0.54;

    let accR = bestAccent.r;
    let accG = bestAccent.g;
    let accB = bestAccent.b;
    const accLum = (0.299 * accR + 0.587 * accG + 0.114 * accB) / 255;

    if (bestAccent.score < 0.12) {
      accR = isDark ? 214 : 132;
      accG = isDark ? 152 : 84;
      accB = isDark ? 174 : 104;
    } else if (isDark && accLum < 0.42) {
      accR = Math.min(240, Math.round(accR + (255 - accR) * 0.42));
      accG = Math.min(240, Math.round(accG + (255 - accG) * 0.42));
      accB = Math.min(240, Math.round(accB + (255 - accB) * 0.42));
    } else if (!isDark && accLum > 0.56) {
      accR = Math.round(accR * 0.62);
      accG = Math.round(accG * 0.62);
      accB = Math.round(accB * 0.62);
    }

    // Eye-comfortable matte tinting (avoids glaring white glaze on bright photos)
    const tintR = isDark
      ? Math.round(avgR * 0.45 + 14)
      : Math.round(avgR * 0.34 + 136);
    const tintG = isDark
      ? Math.round(avgG * 0.45 + 14)
      : Math.round(avgG * 0.34 + 134);
    const tintB = isDark
      ? Math.round(avgB * 0.45 + 16)
      : Math.round(avgB * 0.34 + 132);

    return {
      isDark,
      accentHex: rgbToHex(accR, accG, accB),
      tintRgb: [tintR, tintG, tintB],
      modalBg: isDark
        ? `rgba(${Math.max(18, tintR)}, ${Math.max(18, tintG)}, ${Math.max(22, tintB)}, 0.88)`
        : `rgba(${Math.min(228, tintR + 10)}, ${Math.min(226, tintG + 10)}, ${Math.min(224, tintB + 10)}, 0.93)`,
      textColor: isDark ? "#f6f2f4" : "#211b1e",
      mutedColor: isDark
        ? "rgba(246, 242, 244, 0.72)"
        : "rgba(33, 27, 30, 0.68)",
      borderColor: isDark
        ? "rgba(255, 255, 255, 0.2)"
        : "rgba(33, 27, 30, 0.16)",
      baseHex: rgbToHex(avgR, avgG, avgB),
    };
  } catch {
    return null;
  }
}

// ============================================================================
// EYE-COMFORT ILLUSTRATED SANCTUARY SCENES
// ============================================================================

const ILLUSTRATED_THEMES: IllustratedTheme[] = [
  {
    id: "rosewater_sanctuary",
    name: "Rosewater Valley",
    subtitle: "Muted dusty rose & matte silk mist",
    isDark: false,
    bgGradient:
      "linear-gradient(180deg, #dcd0d4 0%, #cfbfc5 52%, #bfa9b2 100%)",
    accentHex: "#8f4f66",
    cardBg: "rgba(229, 220, 223, 0.58)",
    modalBg: "rgba(227, 218, 221, 0.93)",
    textColor: "#261c20",
    mutedColor: "#57444c",
    horizonColors: ["#ccb8c0", "#bda4ae", "#ab8e9a"],
    celestialColor: "#ebe1e4",
  },
  {
    id: "amber_parchment",
    name: "Honey E-Ink Paper",
    subtitle: "Zero-glare warm matte parchment",
    isDark: false,
    bgGradient:
      "linear-gradient(180deg, #dbd4c7 0%, #cec5b4 55%, #beb29e 100%)",
    accentHex: "#7a5d3a",
    cardBg: "rgba(229, 223, 212, 0.6)",
    modalBg: "rgba(226, 220, 208, 0.93)",
    textColor: "#26211a",
    mutedColor: "#574d3f",
    horizonColors: ["#c9beaa", "#b8aa93", "#a5947a"],
    celestialColor: "#ece7dc",
  },
  {
    id: "warm_chai_oat",
    name: "Warm Chai & Oat",
    subtitle: "Spiced oat linen & soft cinnamon",
    isDark: false,
    bgGradient:
      "linear-gradient(180deg, #d9cfc6 0%, #cbbeb2 55%, #baa999 100%)",
    accentHex: "#7d4d32",
    cardBg: "rgba(226, 218, 210, 0.6)",
    modalBg: "rgba(224, 215, 206, 0.93)",
    textColor: "#261d17",
    mutedColor: "#59483e",
    horizonColors: ["#c5b5a7", "#b4a08f", "#a08976"],
    celestialColor: "#ebe3db",
  },
  {
    id: "kyoto_matcha",
    name: "Kyoto Matcha Mist",
    subtitle: "Soft sage mountains & calm dew",
    isDark: false,
    bgGradient:
      "linear-gradient(180deg, #cfd9d1 0%, #bfccbf 55%, #abbcad 100%)",
    accentHex: "#41664d",
    cardBg: "rgba(218, 227, 220, 0.58)",
    modalBg: "rgba(215, 225, 217, 0.93)",
    textColor: "#1a261e",
    mutedColor: "#435749",
    horizonColors: ["#b5c6b8", "#9fb5a3", "#859f8a"],
    celestialColor: "#e2eae4",
  },
  {
    id: "eucalyptus_olive",
    name: "Eucalyptus Grove",
    subtitle: "Muted olive & overcast silver mist",
    isDark: false,
    bgGradient:
      "linear-gradient(180deg, #d1d6cd 0%, #c2c9bc 55%, #afb8a7 100%)",
    accentHex: "#495e3d",
    cardBg: "rgba(219, 224, 216, 0.6)",
    modalBg: "rgba(216, 221, 212, 0.93)",
    textColor: "#1e241a",
    mutedColor: "#4a5644",
    horizonColors: ["#b9c2b2", "#a5b09c", "#8e9b84"],
    celestialColor: "#e4e8e1",
  },
  {
    id: "lavender_dusk",
    name: "Lavender Meadow",
    subtitle: "Soft lilac dusk & quiet hills",
    isDark: false,
    bgGradient:
      "linear-gradient(180deg, #d5d1e0 0%, #c5bfd6 55%, #b1a8c7 100%)",
    accentHex: "#5c4d84",
    cardBg: "rgba(223, 219, 232, 0.58)",
    modalBg: "rgba(220, 216, 230, 0.93)",
    textColor: "#201b2b",
    mutedColor: "#4e4663",
    horizonColors: ["#bdb5d1", "#a99fc2", "#9285b0"],
    celestialColor: "#e6e3ef",
  },
  {
    id: "terracotta_dunes",
    name: "Cashmere & Apricot",
    subtitle: "Warm desert clay & muted gold",
    isDark: false,
    bgGradient:
      "linear-gradient(180deg, #ded3ca 0%, #d1c0b2 55%, #c0a997 100%)",
    accentHex: "#92543e",
    cardBg: "rgba(230, 220, 212, 0.58)",
    modalBg: "rgba(228, 218, 209, 0.93)",
    textColor: "#291e19",
    mutedColor: "#5e4940",
    horizonColors: ["#cbb5a4", "#ba9e88", "#a6856c"],
    celestialColor: "#ede4dc",
  },
  {
    id: "sunset_marigold",
    name: "Golden Hour Glow",
    subtitle: "Warm marigold haze & terracotta",
    isDark: false,
    bgGradient:
      "linear-gradient(180deg, #ded0c4 0%, #d1bca9 52%, #c0a28c 100%)",
    accentHex: "#9a4e2e",
    cardBg: "rgba(230, 218, 208, 0.6)",
    modalBg: "rgba(228, 215, 204, 0.93)",
    textColor: "#291b14",
    mutedColor: "#61463a",
    horizonColors: ["#ccb09b", "#bc998c", "#a87e70"],
    celestialColor: "#ede2d8",
  },
  {
    id: "nordic_fjord",
    name: "Nordic Fjord Dawn",
    subtitle: "Overcast slate blue & misty pines",
    isDark: false,
    bgGradient:
      "linear-gradient(180deg, #cfd8df 0%, #becbd6 55%, #a8bac9 100%)",
    accentHex: "#3d5c73",
    cardBg: "rgba(218, 226, 233, 0.58)",
    modalBg: "rgba(215, 224, 231, 0.93)",
    textColor: "#1a242c",
    mutedColor: "#455765",
    horizonColors: ["#b3c4d1", "#9bb1c2", "#819cb0"],
    celestialColor: "#e3eaef",
  },
  {
    id: "coastal_periwinkle",
    name: "Periwinkle Sea Glass",
    subtitle: "Muted hydrangea blue & calm tide",
    isDark: false,
    bgGradient:
      "linear-gradient(180deg, #d1d7e2 0%, #c0c9db 55%, #aab7cf 100%)",
    accentHex: "#435780",
    cardBg: "rgba(220, 225, 235, 0.6)",
    modalBg: "rgba(217, 222, 233, 0.93)",
    textColor: "#19202e",
    mutedColor: "#48546b",
    horizonColors: ["#b5c1d6", "#9faec9", "#8698b8"],
    celestialColor: "#e4e9f2",
  },
  {
    id: "sakura_cloud",
    name: "Sakura Cloud Blossom",
    subtitle: "Soft dusty blush sky & petals",
    isDark: false,
    bgGradient:
      "linear-gradient(180deg, #e0d3d6 0%, #d4c1c6 55%, #c4aab0 100%)",
    accentHex: "#995362",
    cardBg: "rgba(232, 221, 224, 0.6)",
    modalBg: "rgba(229, 218, 221, 0.93)",
    textColor: "#281c1f",
    mutedColor: "#61494f",
    horizonColors: ["#cfb6bc", "#bf9fa7", "#ac848e"],
    celestialColor: "#efe4e6",
  },
  {
    id: "velvet_mulberry",
    name: "Velvet Mulberry Night",
    subtitle: "Warm plum night & cameo rose moon",
    isDark: true,
    bgGradient:
      "linear-gradient(180deg, #1b1418 0%, #261b21 55%, #32222b 100%)",
    accentHex: "#dfa0b5",
    cardBg: "rgba(44, 32, 39, 0.46)",
    modalBg: "rgba(33, 24, 29, 0.88)",
    textColor: "#f8f2f5",
    mutedColor: "#c5b0ba",
    horizonColors: ["#2d1f27", "#382630", "#462f3b"],
    celestialColor: "#f7d4e0",
  },
  {
    id: "bordeaux_cherry",
    name: "Bordeaux Black Cherry",
    subtitle: "Deep merlot wine & rose-gold moon",
    isDark: true,
    bgGradient:
      "linear-gradient(180deg, #1c1115 0%, #29171d 55%, #381f28 100%)",
    accentHex: "#e598ad",
    cardBg: "rgba(48, 27, 35, 0.48)",
    modalBg: "rgba(36, 20, 26, 0.88)",
    textColor: "#fbf2f5",
    mutedColor: "#ccaab4",
    horizonColors: ["#301a22", "#3d212b", "#4d2936"],
    celestialColor: "#ffe0e9",
  },
  {
    id: "espresso_amber",
    name: "Espresso & Amber",
    subtitle: "Roasted cocoa & candlelight gold",
    isDark: true,
    bgGradient:
      "linear-gradient(180deg, #181412 0%, #241d19 55%, #302620 100%)",
    accentHex: "#d99f6c",
    cardBg: "rgba(42, 34, 29, 0.48)",
    modalBg: "rgba(32, 26, 22, 0.88)",
    textColor: "#f7f0ea",
    mutedColor: "#c2b0a2",
    horizonColors: ["#29211c", "#342923", "#42342c"],
    celestialColor: "#fce3c8",
  },
  {
    id: "midnight_forest",
    name: "Emerald Pine Nocturne",
    subtitle: "Deep forest twilight & soft moss",
    isDark: true,
    bgGradient:
      "linear-gradient(180deg, #111a16 0%, #18251f 55%, #20322a 100%)",
    accentHex: "#88c4a6",
    cardBg: "rgba(28, 43, 36, 0.46)",
    modalBg: "rgba(21, 33, 28, 0.88)",
    textColor: "#f1f8f4",
    mutedColor: "#a7c2b4",
    horizonColors: ["#1b2a23", "#23362d", "#2c4439"],
    celestialColor: "#d4f2e2",
  },
  {
    id: "abyssal_teal",
    name: "Midnight Ocean Cove",
    subtitle: "Deep sapphire sea & soft aqua glow",
    isDark: true,
    bgGradient:
      "linear-gradient(180deg, #0f171e 0%, #15222c 55%, #1c2f3c 100%)",
    accentHex: "#78c2c4",
    cardBg: "rgba(24, 39, 50, 0.48)",
    modalBg: "rgba(18, 30, 39, 0.88)",
    textColor: "#f1f8fa",
    mutedColor: "#a2bec6",
    horizonColors: ["#182732", "#203340", "#294152"],
    celestialColor: "#d2f4f5",
  },
  {
    id: "kyoto_twilight",
    name: "Kyoto Dusk Violet",
    subtitle: "Velvet amethyst sky & wisteria mist",
    isDark: true,
    bgGradient:
      "linear-gradient(180deg, #171321 0%, #221c30 55%, #2e2540 100%)",
    accentHex: "#bfa2e8",
    cardBg: "rgba(39, 32, 55, 0.48)",
    modalBg: "rgba(30, 24, 43, 0.88)",
    textColor: "#f5f1fc",
    mutedColor: "#bab0d1",
    horizonColors: ["#261f36", "#312845", "#3f3357"],
    celestialColor: "#eadfff",
  },
  {
    id: "cosmic_indigo",
    name: "Starlight Astral Velvet",
    subtitle: "Deep midnight indigo & lunar halo",
    isDark: true,
    bgGradient:
      "linear-gradient(180deg, #12131f 0%, #1a1c2e 55%, #252740 100%)",
    accentHex: "#a6a9e8",
    cardBg: "rgba(30, 32, 53, 0.46)",
    modalBg: "rgba(23, 25, 42, 0.88)",
    textColor: "#f2f3fc",
    mutedColor: "#aeb1d4",
    horizonColors: ["#1e2036", "#272a45", "#323657"],
    celestialColor: "#e2e4ff",
  },
];

const WORKFLOW_PRESETS = [
  {
    id: "classic",
    name: "Classic Pomodoro",
    desc: "Balanced focus & short recovery",
    focus: 25,
    short: 5,
    long: 15,
  },
  {
    id: "deep",
    name: "Deep Architecture",
    desc: "Extended coding, writing & study",
    focus: 50,
    short: 10,
    long: 25,
  },
  {
    id: "ultradian",
    name: "90m Ultradian Flow",
    desc: "Full biological deep-work wave",
    focus: 90,
    short: 20,
    long: 30,
  },
  {
    id: "luteal",
    name: "Gentle Luteal Pace",
    desc: "Low-cortisol pre-moonday rhythm",
    focus: 20,
    short: 8,
    long: 20,
  },
  {
    id: "micro",
    name: "Micro-Step Starter",
    desc: "Overcome low-motivation inertia",
    focus: 15,
    short: 3,
    long: 10,
  },
  {
    id: "sprint",
    name: "Exam & Pitch Prep",
    desc: "High-retention structured blocks",
    focus: 45,
    short: 15,
    long: 25,
  },
];

const SOFT_SOUND_LIBRARY: Array<{
  id: AcousticTone;
  name: string;
  desc: string;
}> = [
  { id: "velvet_harp", name: "Velvet Harp", desc: "Warm 4-note harp arpeggio" },
  {
    id: "singing_bowl",
    name: "432Hz Singing Bowl",
    desc: "Deep sanctuary resonance",
  },
  {
    id: "kalimba_drop",
    name: "Rosewood Kalimba",
    desc: "Gentle thumb-piano duo",
  },
  {
    id: "raindrop_chime",
    name: "Morning Raindrop",
    desc: "Soft water-droplet interval",
  },
  {
    id: "music_box",
    name: "Celesta Music Box",
    desc: "Delicate 3-note lullaby",
  },
  {
    id: "solfeggio528",
    name: "528Hz Soft Bloom",
    desc: "Breath-like harmonic swell",
  },
  {
    id: "whisper_bell",
    name: "Silk Whisper Bell",
    desc: "Ultra-quiet single chime",
  },
  {
    id: "custom_upload",
    name: "Uploaded Audio",
    desc: "Your custom sound file",
  },
  { id: "silent", name: "Silent Visual", desc: "Visual notification only" },
];

// ============================================================================
// SINGLETON WEB AUDIO ENGINE 
// ============================================================================

let sharedAudioCtx: AudioContext | null = null;
let activeChimeAudio: HTMLAudioElement | null = null;

function getAudioContextConstructor(): typeof AudioContext | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as Window &
    typeof globalThis & { webkitAudioContext?: typeof AudioContext };
  return w.AudioContext || w.webkitAudioContext;
}
function getSharedAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx = getAudioContextConstructor();
  if (!AudioCtx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function stopActiveChimeAudio() {
  if (activeChimeAudio) {
    activeChimeAudio.pause();
    activeChimeAudio.currentTime = 0;
    activeChimeAudio = null;
  }
}

function playSoftChime(
  tone: AcousticTone,
  volumePct = 70,
  customAudioUrl?: string | null,
) {
  if (typeof window === "undefined" || tone === "silent") return;

  stopActiveChimeAudio();

  if (tone === "custom_upload" && customAudioUrl) {
    try {
      activeChimeAudio = new Audio(customAudioUrl);
      activeChimeAudio.volume = Math.max(0.05, Math.min(1, volumePct / 100));
      activeChimeAudio.play().catch(() => {});
      return;
    } catch {}
  }

  try {
    const ctx = getSharedAudioContext();
    if (!ctx) return;

    const masterGain = ctx.createGain();
    const safeVol = Math.max(0.02, Math.min(1, volumePct / 100)) * 0.24;
    masterGain.gain.setValueAtTime(safeVol, ctx.currentTime);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(2200, ctx.currentTime);
    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    const playNote = (
      freq: number,
      startOffset: number,
      duration: number,
      wave: OscillatorType = "sine",
      noteGain = 1,
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffset);
      gain.gain.linearRampToValueAtTime(
        noteGain,
        ctx.currentTime + startOffset + 0.045,
      );
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        ctx.currentTime + startOffset + duration,
      );
      osc.connect(gain);
      gain.connect(filter);
      osc.start(ctx.currentTime + startOffset);
      osc.stop(ctx.currentTime + startOffset + duration + 0.05);
    };

    if (tone === "velvet_harp" || tone === "custom_upload") {
      playNote(523.25, 0.0, 1.4, "triangle", 0.7);
      playNote(659.25, 0.14, 1.4, "sine", 0.8);
      playNote(783.99, 0.28, 1.5, "sine", 0.85);
      playNote(987.77, 0.42, 1.8, "sine", 0.65);
    } else if (tone === "singing_bowl") {
      playNote(432, 0.0, 2.4, "sine", 1.0);
      playNote(648, 0.02, 2.1, "sine", 0.45);
      playNote(864, 0.04, 1.6, "sine", 0.2);
    } else if (tone === "kalimba_drop") {
      playNote(528, 0.0, 0.9, "sine", 0.9);
      playNote(792, 0.16, 1.2, "triangle", 0.75);
    } else if (tone === "raindrop_chime") {
      playNote(698.46, 0.0, 0.7, "sine", 0.8);
      playNote(1046.5, 0.12, 1.1, "sine", 0.7);
    } else if (tone === "music_box") {
      playNote(659.25, 0.0, 0.9, "sine", 0.75);
      playNote(783.99, 0.22, 0.9, "sine", 0.75);
      playNote(1046.5, 0.44, 1.5, "sine", 0.85);
    } else if (tone === "solfeggio528") {
      playNote(264, 0.0, 2.0, "sine", 0.5);
      playNote(528, 0.05, 2.2, "sine", 0.9);
    } else if (tone === "whisper_bell") {
      playNote(493.88, 0.0, 1.5, "sine", 0.55);
    }
  } catch {}
}

function playSoftMechanicalTick() {
  const ctx = getSharedAudioContext();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(140, ctx.currentTime);
    gain.gain.setValueAtTime(0.015, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.03);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.035);
  } catch {}
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function ensureWebPushSubscription() {
  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window) ||
    Notification.permission !== "granted"
  ) {
    return;
  }
  try {
    const reg = await navigator.serviceWorker.register("/moonday-sw.js");
    await navigator.serviceWorker.ready;

    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const res = await fetch("/api/push");
      if (res.ok) {
        const { publicKey } = await res.json();
        if (publicKey) {
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(
              publicKey,
            ) as unknown as BufferSource,
          });
        }
      }
    }

    if (sub) {
      await fetch("/api/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "subscribe",
          subscription: sub.toJSON(),
        }),
      }).catch(() => {});
    }
  } catch {}
}

// ============================================================================
// MEMOIZED SUB-COMPONENTS 
// ============================================================================

const LiveClockBadge = memo(function LiveClockBadge({
  use24HourClock,
  showClockSeconds,
  showClockDate,
  timerFontFamily,
  accentHex,
  mutedColor,
  isGlass,
  isDark,
  surfaceStyle,
  onMidnightRollover,
}: {
  use24HourClock: boolean;
  showClockSeconds: boolean;
  showClockDate: boolean;
  timerFontFamily: string;
  accentHex: string;
  mutedColor: string;
  isGlass: boolean;
  isDark: boolean;
  surfaceStyle: React.CSSProperties;
  onMidnightRollover: (newDay: string) => void;
}) {
  const [nowDate, setNowDate] = useState<Date | null>(null);
  const dayRef = useRef<string>(format(new Date(), "yyyy-MM-dd"));

  useEffect(() => {
    const updateClock = () => {
      const current = new Date();
      setNowDate(current);
      const dayStr = format(current, "yyyy-MM-dd");
      if (dayStr !== dayRef.current) {
        dayRef.current = dayStr;
        onMidnightRollover(dayStr);
      }
    };
    const initId = window.setTimeout(updateClock, 0);
    const id = window.setInterval(updateClock, 1000);
    return () => {
      window.clearTimeout(initId);
      window.clearInterval(id);
    };
  }, [onMidnightRollover]);

  const timeText = useMemo(() => {
    if (!nowDate) return "--:--";
    const pattern = use24HourClock
      ? showClockSeconds
        ? "HH:mm:ss"
        : "HH:mm"
      : showClockSeconds
        ? "h:mm:ss a"
        : "h:mm a";
    return format(nowDate, pattern);
  }, [nowDate, use24HourClock, showClockSeconds]);

  const dateText = useMemo(() => {
    if (!nowDate) return "";
    return format(nowDate, "EEEE • MMMM d");
  }, [nowDate]);

  return (
    <div
      style={surfaceStyle}
      className={`relative overflow-hidden px-5 py-3 rounded-[26px] text-right ${isGlass ? "pomo-liquid-pill" : ""}`}
    >
      <div className="relative z-10 flex items-center justify-end gap-2">
        <span
          className="w-1.5 h-1.5 rounded-full animate-pulse"
          style={{
            backgroundColor: accentHex,
            boxShadow: isDark ? `0 0 8px ${accentHex}` : undefined,
          }}
        />
        <div
          style={{
            fontFamily: timerFontFamily,
            textShadow:
              isGlass && isDark ? "0 1px 12px rgba(0,0,0,0.35)" : undefined,
          }}
          className="text-[22px] sm:text-[26px] font-normal tracking-tight leading-none tabular-nums"
        >
          {timeText}
        </div>
      </div>
      {showClockDate && (
        <div
          style={{ color: mutedColor }}
          className="relative z-10 text-[10px] font-bold uppercase tracking-[0.18em] mt-1.5"
        >
          {dateText}
        </div>
      )}
    </div>
  );
});

const IllustratedBackdrop = memo(function IllustratedBackdrop({
  theme,
}: {
  theme: IllustratedTheme;
}) {
  return (
    <svg
      viewBox="0 0 1440 900"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full object-cover transition-all duration-700"
    >
      <circle
        cx="1140"
        cy="195"
        r="145"
        fill={theme.celestialColor}
        fillOpacity={theme.isDark ? "0.22" : "0.14"}
      />
      <circle
        cx="1140"
        cy="195"
        r="95"
        fill={theme.celestialColor}
        fillOpacity={theme.isDark ? "0.42" : "0.26"}
      />
      <circle
        cx="1140"
        cy="195"
        r="56"
        fill={theme.celestialColor}
        fillOpacity={theme.isDark ? "0.8" : "0.52"}
      />

      <path
        d="M-100 420 C240 360, 520 450, 860 390 C1150 340, 1340 410, 1560 370 L1560 900 L-100 900 Z"
        fill={theme.horizonColors[0]}
        fillOpacity="0.58"
      />
      <path
        d="M-80 560 C220 470, 560 610, 920 510 C1180 440, 1360 530, 1540 490 L1540 900 L-80 900 Z"
        fill={theme.horizonColors[1]}
        fillOpacity="0.76"
      />
      <path
        d="M-60 690 C310 610, 680 730, 1080 640 C1280 595, 1410 660, 1520 645 L1520 900 L-60 900 Z"
        fill={theme.horizonColors[2]}
        fillOpacity="0.92"
      />

      <g opacity="0.18" fill={theme.accentHex}>
        <path d="M0 900 C40 770, 130 690, 220 650 C150 740, 95 820, 75 900 Z" />
        <path d="M40 900 C95 790, 185 735, 275 710 C200 785, 140 845, 115 900 Z" />
        <path d="M1440 900 C1390 775, 1310 695, 1220 655 C1290 745, 1345 820, 1365 900 Z" />
      </g>
    </svg>
  );
});

interface TaskSurfaceTheme {
  isGlass: boolean;
  isDark: boolean;
  accentHex: string;
  textColor: string;
  mutedColor: string;
  cardStyle: React.CSSProperties;
  inputBoxBg: string;
  inputBoxBorder: string;
  subtleBg: string;
  subtleBorder: string;
}
const TodoRow = memo(function TodoRow({
  todo,
  isPinned,
  showEstPomodoros,
  accentHex,
  subtleBg,
  subtleBorder,
  onToggle,
  onPin,
  onDelete,
}: {
  todo: TodoItem;
  isPinned: boolean;
  showEstPomodoros: boolean;
  accentHex: string;
  subtleBg: string;
  subtleBorder: string;
  onToggle: (id: string) => void;
  onPin: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div
      style={{
        contentVisibility: "auto",
        containIntrinsicSize: "auto 48px",
        ...(isPinned && !todo.completed
          ? {
              backgroundColor: subtleBg,
              borderColor: subtleBorder,
            }
          : undefined),
      }}
      className={`px-3.5 py-2.5 rounded-2xl border transition-colors duration-150 flex items-start justify-between gap-2.5 group ${
        isPinned && !todo.completed
          ? ""
          : "border-transparent hover:bg-current/[0.06]"
      }`}
    >
      <button
        type="button"
        onClick={() => onToggle(todo.id)}
        className="flex items-start gap-3 text-left flex-1 min-w-0 cursor-pointer"
      >
        <span
          style={
            todo.completed
              ? {
                  backgroundColor: accentHex,
                  borderColor: accentHex,
                  color: "#ffffff",
                }
              : undefined
          }
          className="w-4 h-4 mt-[3px] rounded-full border border-current/45 flex items-center justify-center shrink-0 transition-colors duration-150"
        >
          {todo.completed && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
        </span>
        <span
          className={`text-[13.5px] font-medium leading-[1.45] whitespace-pre-wrap break-words [overflow-wrap:anywhere] transition-opacity duration-150 ${
            todo.completed ? "line-through opacity-45" : ""
          }`}
        >
          {todo.text}
        </span>
      </button>
      <div className="flex items-center gap-1.5 shrink-0 mt-[1px]">
        {showEstPomodoros && (
          <button
            type="button"
            onClick={() => onPin(todo.id)}
            title="Pin as active focus task"
            style={
              isPinned && !todo.completed
                ? {
                    color: accentHex,
                    backgroundColor: subtleBg,
                  }
                : { backgroundColor: subtleBg }
            }
            className="px-2 py-0.5 rounded-md text-[10.5px] font-bold tabular-nums opacity-85 hover:opacity-100 cursor-pointer flex items-center gap-1"
          >
            <Target className="w-2.5 h-2.5" />
            <span>
              {todo.completedPomodoros}/{todo.estPomodoros}
            </span>
          </button>
        )}
        <button
          type="button"
          onClick={() => onDelete(todo.id)}
          aria-label="Delete task"
          className="opacity-65 sm:opacity-0 sm:group-hover:opacity-80 hover:!opacity-100 cursor-pointer p-1 transition-opacity"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
});
const FocusTasksCard = memo(function FocusTasksCard({
  todos,
  activeTaskId,
  taskSyncState,
  showEstPomodoros,
  surface,
  onAddTodo,
  onToggleTodo,
  onPinTodo,
  onDeleteTodo,
  onClearCompleted,
  onImportClick,
}: {
  todos: TodoItem[];
  activeTaskId: string | null;
  taskSyncState: TaskSyncState;
  showEstPomodoros: boolean;
  surface: TaskSurfaceTheme;
  onAddTodo: (text: string) => void;
  onToggleTodo: (id: string) => void;
  onPinTodo: (id: string) => void;
  onDeleteTodo: (id: string) => void;
  onClearCompleted: () => void;
  onImportClick: () => void;
}) {
  const [newTodoText, setNewTodoText] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [taskSearch, setTaskSearch] = useState("");
  const [visibleCount, setVisibleCount] = useState(TODO_BATCH_SIZE);
  const scrollListRef = useRef<HTMLDivElement | null>(null);
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);
  const completedCount = useMemo(() => {
    let count = 0;
    for (let i = 0; i < todos.length; i++) {
      if (todos[i].completed) count++;
    }
    return count;
  }, [todos]);
  const filteredTodos = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    if (!q) return todos;
    return todos.filter((t) => t.text.toLowerCase().includes(q));
  }, [todos, taskSearch]);
  const clampedVisibleCount = Math.min(filteredTodos.length, visibleCount);
  const visibleTodos = useMemo(
    () => filteredTodos.slice(0, clampedVisibleCount),
    [filteredTodos, clampedVisibleCount],
  );
  const hasMoreTodos = clampedVisibleCount < filteredTodos.length;
  useEffect(() => {
    const sentinel = loadMoreSentinelRef.current;
    const root = scrollListRef.current;
    if (!sentinel || !root || !hasMoreTodos) return;
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => prev + TODO_BATCH_SIZE);
        }
      },
      { root, rootMargin: "120px 0px", threshold: 0 },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMoreTodos]);
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTodoText.trim();
    if (!clean) return;
    onAddTodo(clean);
    setNewTodoText("");
  };
  return (
    <div
      style={surface.cardStyle}
      className={`w-full shrink-0 rounded-[32px] p-5 sm:p-6 space-y-3.5 relative overflow-hidden ${surface.isGlass ? "pomo-liquid-card" : ""}`}
    >
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-extrabold uppercase tracking-[0.18em] whitespace-nowrap">
            Focus Tasks
          </span>
          <span
            style={{ color: surface.mutedColor }}
            className="text-[11px] font-semibold tabular-nums whitespace-nowrap"
          >
            {completedCount} of {todos.length}
          </span>
          <span
            title={
              taskSyncState === "synced"
                ? "Tasks synced to server"
                : taskSyncState === "saving"
                  ? "Syncing tasks to server..."
                  : taskSyncState === "loading"
                    ? "Loading saved tasks..."
                    : "Saved locally (sign in or run SQL for server sync)"
            }
            style={{ color: surface.mutedColor }}
            className="inline-flex items-center gap-1 text-[10px] font-semibold opacity-80 whitespace-nowrap"
          >
            {taskSyncState === "local" ? (
              <CloudOff className="w-3 h-3 shrink-0" />
            ) : (
              <Cloud className="w-3 h-3 shrink-0" />
            )}
            <span className="hidden sm:inline">
              {taskSyncState === "synced"
                ? "Synced"
                : taskSyncState === "saving"
                  ? "Saving..."
                  : taskSyncState === "loading"
                    ? "Syncing..."
                    : "Local"}
            </span>
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {todos.length > 12 && (
            <button
              type="button"
              onClick={() => {
                setShowSearch((prev) => {
                  if (prev) {
                    setTaskSearch("");
                    setVisibleCount(TODO_BATCH_SIZE);
                  }
                  return !prev;
                });
              }}
              title="Search focus tasks"
              style={
                showSearch
                  ? {
                      backgroundColor: surface.accentHex,
                      borderColor: surface.accentHex,
                      color: "#ffffff",
                    }
                  : {
                      backgroundColor: surface.subtleBg,
                      borderColor: surface.subtleBorder,
                    }
              }
              className="w-7 h-7 rounded-full border flex items-center justify-center opacity-90 hover:opacity-100 cursor-pointer transition-colors shrink-0"
            >
              <Search className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            onClick={onImportClick}
            title="Upload a .txt file (one task per line)"
            style={{
              backgroundColor: surface.subtleBg,
              borderColor: surface.subtleBorder,
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full hover:brightness-110 border text-[11px] font-bold opacity-90 hover:opacity-100 cursor-pointer transition-[filter,opacity] whitespace-nowrap shrink-0"
          >
            <Upload className="w-3 h-3 shrink-0" />
            <span>Import .txt</span>
          </button>
          {completedCount > 0 && (
            <button
              type="button"
              onClick={onClearCompleted}
              className="text-[11px] font-semibold opacity-75 hover:opacity-100 cursor-pointer whitespace-nowrap shrink-0"
            >
              Clear Done
            </button>
          )}
        </div>
      </div>
      <form
        onSubmit={handleSubmit}
        style={{
          backgroundColor: surface.inputBoxBg,
          borderColor: surface.inputBoxBorder,
        }}
        className="relative z-10 flex items-center gap-2 p-1.5 pl-4 rounded-2xl border transition-colors"
      >
        <input
          type="text"
          autoComplete="off"
          spellCheck={false}
          value={newTodoText}
          onChange={(e) => setNewTodoText(e.target.value)}
          placeholder="Write a focus task and press Enter..."
          className="pomo-task-input flex-1 min-w-0 py-1.5 text-[13px] outline-none"
        />
        <button
          type="submit"
          style={{
            backgroundColor: surface.accentHex,
            color: "#ffffff",
          }}
          className="px-3.5 py-2 rounded-xl text-[11.5px] font-bold cursor-pointer shrink-0 flex items-center gap-1 shadow-xs hover:brightness-105 transition-[filter,transform] active:scale-[0.98] whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add</span>
        </button>
      </form>
      {showSearch && todos.length > 12 && (
        <div
          style={{
            backgroundColor: surface.subtleBg,
            borderColor: surface.subtleBorder,
          }}
          className="relative z-10 flex items-center gap-2 px-3 py-1.5 rounded-xl border"
        >
          <Search
            className="w-3.5 h-3.5 shrink-0 opacity-70"
            style={{ color: surface.mutedColor }}
          />
          <input
            type="text"
            autoFocus
            value={taskSearch}
            onChange={(e) => {
              setTaskSearch(e.target.value);
              setVisibleCount(TODO_BATCH_SIZE);
            }}
            placeholder={`Filter ${todos.length} tasks...`}
            className="pomo-task-input flex-1 min-w-0 text-[12px] outline-none"
          />
          {taskSearch && (
            <button
              type="button"
              onClick={() => {
                setTaskSearch("");
                setVisibleCount(TODO_BATCH_SIZE);
              }}
              aria-label="Clear task search"
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
      <div
        ref={scrollListRef}
        className="relative z-10 space-y-1.5 max-h-[280px] overflow-y-auto pr-1.5 pomo-scroll"
      >
        {filteredTodos.length === 0 ? (
          <p
            style={{ color: surface.mutedColor }}
            className="text-[12px] text-center py-4"
          >
            {taskSearch ? (
              <>No tasks matching &ldquo;{taskSearch}&rdquo;.</>
            ) : (
              <>
                Your task queue is clear — type above or import a{" "}
                <strong>.txt</strong> file.
              </>
            )}
          </p>
        ) : (
          <>
            {visibleTodos.map((todo) => (
              <TodoRow
                key={todo.id}
                todo={todo}
                isPinned={activeTaskId === todo.id}
                showEstPomodoros={showEstPomodoros}
                accentHex={surface.accentHex}
                subtleBg={surface.subtleBg}
                subtleBorder={surface.subtleBorder}
                onToggle={onToggleTodo}
                onPin={onPinTodo}
                onDelete={onDeleteTodo}
              />
            ))}
            {hasMoreTodos && (
              <div
                ref={loadMoreSentinelRef}
                className="pt-1 pb-2 flex justify-center"
              >
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + TODO_BATCH_SIZE)}
                  style={{
                    backgroundColor: surface.subtleBg,
                    borderColor: surface.subtleBorder,
                    color: surface.mutedColor,
                  }}
                  className="px-3.5 py-1 rounded-full border text-[11px] font-bold hover:opacity-100 opacity-85 cursor-pointer"
                >
                  Load more ({filteredTodos.length - clampedVisibleCount} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
});
export default function PomodoroClient() {
  const supabase = useMemo(() => createClient(), []);
  const tabFirstName = useUserFirstName();
  const [userId, setUserId] = useState<string | null>(null);
  const [taskSyncState, setTaskSyncState] = useState<TaskSyncState>("loading");

  const [mode, setMode] = useState<TimerMode>("focus");
  const [focusMins, setFocusMins] = useState(25);
  const [shortBreakMins, setShortBreakMins] = useState(5);
  const [longBreakMins, setLongBreakMins] = useState(15);
  const [longBreakInterval, setLongBreakInterval] = useState(4);
  const [dailyGoal, setDailyGoal] = useState(6);
  const [autoStartBreaks, setAutoStartBreaks] = useState(false);
  const [autoStartFocus, setAutoStartFocus] = useState(false);
  const [activePresetId, setActivePresetId] = useState("classic");
  const [cyclePhaseSync, setCyclePhaseSync] = useState(false);

  const [themeId, setThemeId] = useState("rosewater_sanctuary");
  const [hostedWallpaperId, setHostedWallpaperId] =
    useState<HostedWallpaperId>("sanctuary_live");
  const [resolvedWallpaperAsset, setResolvedWallpaperAsset] = useState<{
    id: HostedWallpaperId;
    url: string;
  } | null>(null);
  const [loadedWallpaperUrl, setLoadedWallpaperUrl] = useState<string | null>(
    null,
  );
  const [customBgUrl, setCustomBgUrl] = useState<string | null>(null);
  const [customBgType, setCustomBgType] = useState<"image" | "video">("image");
  const [stillAdaptivePalette, setStillAdaptivePalette] =
    useState<AdaptivePalette | null>(null);
  const [bgDimPct, setBgDimPct] = useState(14);
  const [bgBlurPx, setBgBlurPx] = useState(0);
  const [pauseVideoWhenPaused, setPauseVideoWhenPaused] = useState(true);

  const [fontStyle, setFontStyle] = useState<FontStyleId>("serif");
  const [visualStyle, setVisualStyle] = useState<TimerVisualStyle>("ring");
  const [use24HourClock, setUse24HourClock] = useState(false);
  const [showClockSeconds, setShowClockSeconds] = useState(true);
  const [showClockDate, setShowClockDate] = useState(true);

  const [chimeTone, setChimeTone] = useState<AcousticTone>("velvet_harp");
  const [customChimeUrl, setCustomChimeUrl] = useState<string | null>(null);
  const [customChimeName, setCustomChimeName] = useState<string>("");
  const [chimeVolume, setChimeVolume] = useState(75);
  const [webPushEnabled, setWebPushEnabled] = useState(true);

  const [ambientSound, setAmbientSound] = useState<AmbientSoundId>("none");
  const [customAmbientUrl, setCustomAmbientUrl] = useState<string | null>(null);
  const [customAmbientName, setCustomAmbientName] = useState<string>("");
  const [ambientVolume, setAmbientVolume] = useState(45);
  const [pauseAmbientOnBreak, setPauseAmbientOnBreak] = useState(true);
  const [previewAmbient, setPreviewAmbient] = useState(false);
  const [ambientStreamStatus, setAmbientStreamStatus] = useState<
    "idle" | "buffering" | "playing" | "error"
  >("idle");
  const [tickSoundEnabled, setTickSoundEnabled] = useState(false);

  const [breathGuideOnBreak, setBreathGuideOnBreak] = useState(true);
  const [idleDisplayMode, setIdleDisplayMode] =
    useState<IdleDisplayMode>("off");
  const [hideTimerCompletely, setHideTimerCompletely] = useState(false);
  const [strictFocusLock, setStrictFocusLock] = useState(false);
  const [showEstPomodoros, setShowEstPomodoros] = useState(true);
  const [tabTitleCountdown, setTabTitleCountdown] = useState(true);

  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [extraSecondsAdded, setExtraSecondsAdded] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [sessionEpoch, setSessionEpoch] = useState(0);
  const [completedSessionsToday, setCompletedSessionsToday] = useState(0);
  const [totalFocusMinutesToday, setTotalFocusMinutesToday] = useState(0);

  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [activeTodoId, setActiveTodoId] = useState<string | null>(null);
  const [customTimerOpen, setCustomTimerOpen] = useState(false);
  const [customMinsInput, setCustomMinsInput] = useState("25");
  const [customSecsInput, setCustomSecsInput] = useState("0");

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSection, setSettingsSection] =
    useState<SettingsSectionId>("pacing");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isUserIdle, setIsUserIdle] = useState(false);
  const [liveToast, setLiveToast] = useState<{
    title: string;
    body: string;
  } | null>(null);

  const txtInputRef = useRef<HTMLInputElement | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const ambientInputRef = useRef<HTMLInputElement | null>(null);
  const chimeInputRef = useRef<HTMLInputElement | null>(null);
  const bgVideoRef = useRef<HTMLVideoElement | null>(null);
  const todosRef = useRef<TodoItem[]>([]);
  const activeTodoIdRef = useRef<string | null>(null);
  const lastWallpaperRetryRef = useRef<number>(0);

  const customAmbientAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioReqIdRef = useRef(0);
  const synthAmbientCtxRef = useRef<AudioContext | null>(null);
  const synthAmbientGainRef = useRef<GainNode | null>(null);
  const ambientVolumeRef = useRef(ambientVolume);
  const secondsLeftRef = useRef(secondsLeft);
  const handlePhaseCompleteRef = useRef<() => void>(() => {});

  const customBgUrlRef = useRef<string | null>(null);
  const customAmbientUrlRef = useRef<string | null>(null);
  const customChimeUrlRef = useRef<string | null>(null);

  const hasHydratedRef = useRef(false);
  const statsDateRef = useRef<string>(format(new Date(), "yyyy-MM-dd"));
  const endTimeRef = useRef<number | null>(null);
  const lastTickSecondRef = useRef<number>(25 * 60);
  const completedLockRef = useRef<boolean>(false);
  const tickSoundEnabledRef = useRef<boolean>(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    tickSoundEnabledRef.current = tickSoundEnabled;
  }, [tickSoundEnabled]);
  useEffect(() => {
    todosRef.current = todos;
  }, [todos]);
  useEffect(() => {
    activeTodoIdRef.current = activeTodoId;
  }, [activeTodoId]);

  const showToast = useCallback(
    (title: string, body: string, durationMs = 4500) => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setLiveToast({ title, body });
      toastTimerRef.current = setTimeout(() => {
        setLiveToast(null);
        toastTimerRef.current = null;
      }, durationMs);
    },
    [],
  );

  const activeTheme = useMemo(
    () =>
      ILLUSTRATED_THEMES.find((t) => t.id === themeId) || ILLUSTRATED_THEMES[0],
    [themeId],
  );

  const activeHostedWallpaper = useMemo(
    () => HOSTED_WALLPAPERS.find((w) => w.id === hostedWallpaperId) || null,
    [hostedWallpaperId],
  );
  const resolvedWallpaperUrl =
    !customBgUrl &&
    activeHostedWallpaper &&
    resolvedWallpaperAsset?.id === activeHostedWallpaper.id
      ? resolvedWallpaperAsset.url
      : null;
  const hostedBgReady = Boolean(
    resolvedWallpaperUrl && loadedWallpaperUrl === resolvedWallpaperUrl,
  );

  const isLiveWallpaperActive = Boolean(
    (customBgUrl && customBgType === "video") ||
    (!customBgUrl && activeHostedWallpaper?.type === "video"),
  );

  const isStillWallpaperActive = Boolean(
    (customBgUrl && customBgType === "image") ||
    (!customBgUrl && activeHostedWallpaper?.type === "image"),
  );

  const shouldPlayLiveVideo =
    isLiveWallpaperActive &&
    (!pauseVideoWhenPaused || isRunning || hideTimerCompletely);

  // Preconnect to GitHub's CDN domains on mount to reduce TLS/stream latency
  useEffect(() => {
    if (typeof document === "undefined") return;
    const origins = [
      "https://objects.githubusercontent.com",
      "https://release-assets.githubusercontent.com",
    ];
    const links: HTMLLinkElement[] = [];
    origins.forEach((href) => {
      if (!document.querySelector(`link[rel="preconnect"][href="${href}"]`)) {
        const link = document.createElement("link");
        link.rel = "preconnect";
        link.href = href;
        document.head.appendChild(link);
        links.push(link);
      }
    });
    return () => {
      links.forEach((l) => l.remove());
    };
  }, []);

  // Pre-resolve active hosted wallpaper directly to its signed CDN URL

  useEffect(() => {
    if (customBgUrl || !activeHostedWallpaper) {
      return;
    }
    let cancelled = false;
    lastWallpaperRetryRef.current = 0;
    resolveDirectMediaAsset(activeHostedWallpaper.mediaKey).then((asset) => {
      if (!cancelled) {
        setResolvedWallpaperAsset({
          id: activeHostedWallpaper.id,
          url: asset.url,
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [customBgUrl, activeHostedWallpaper]);

  // Clear extracted still palette when switching away from still wallpaper

  const activeStillAdaptivePalette = isStillWallpaperActive
    ? stillAdaptivePalette
    : null;

  // Attempt CORS color extraction for hosted still wallpaper (local uploads extract onLoad)

  useEffect(() => {
    if (
      customBgUrl ||
      activeHostedWallpaper?.type !== "image" ||
      !resolvedWallpaperUrl
    ) {
      return;
    }
    let cancelled = false;
    const probe = new Image();
    probe.crossOrigin = "anonymous";
    probe.onload = () => {
      if (cancelled) return;
      const palette = extractPaletteFromImageElement(probe);
      if (palette) setStillAdaptivePalette(palette);
    };
    probe.onerror = () => {};
    probe.src = resolvedWallpaperUrl;
    return () => {
      cancelled = true;
    };
  }, [customBgUrl, activeHostedWallpaper, resolvedWallpaperUrl]);

  // Battery-efficient live wallpaper control: pause on tab switch OR when timer is paused

  useEffect(() => {
    const syncVideoPlayback = () => {
      const vid = bgVideoRef.current;
      if (!vid) return;
      if (document.hidden || !shouldPlayLiveVideo) {
        if (!vid.paused) vid.pause();
      } else {
        vid.play().catch(() => {});
      }
    };

    syncVideoPlayback();
    document.addEventListener("visibilitychange", syncVideoPlayback);
    return () =>
      document.removeEventListener("visibilitychange", syncVideoPlayback);
  }, [shouldPlayLiveVideo, resolvedWallpaperUrl, customBgUrl]);

  // Pre-warm the selected hosted audio track's signed URL

  useEffect(() => {
    const curated = CURATED_AMBIENT_TRACKS.find((t) => t.id === ambientSound);
    if (curated) {
      resolveDirectMediaAsset(curated.mediaKey).catch(() => {});
    }
  }, [ambientSound]);

  // Stop ambient preview automatically when settings close or timer begins

  const isPreviewingAmbient = previewAmbient && settingsOpen && !isRunning;
  const closeSettings = useCallback(() => {
    setSettingsOpen(false);
    setPreviewAmbient(false);
  }, []);

  // Cleanup uploaded blob URLs, chime playback, and audio decoder on unmount

  useEffect(() => {
    return () => {
      stopActiveChimeAudio();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (customAmbientAudioRef.current) {
        customAmbientAudioRef.current.pause();
        customAmbientAudioRef.current.removeAttribute("src");
        customAmbientAudioRef.current.load();
        customAmbientAudioRef.current = null;
      }
      if (customBgUrlRef.current) URL.revokeObjectURL(customBgUrlRef.current);
      if (customAmbientUrlRef.current) {
        URL.revokeObjectURL(customAmbientUrlRef.current);
      }
      if (customChimeUrlRef.current) {
        URL.revokeObjectURL(customChimeUrlRef.current);
      }
    };
  }, []);

  // Fullscreen chrome hiding + bulletproof transparent task input override

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.body.classList.add("moonday-pomodoro-zen");

    const styleEl = document.createElement("style");
    styleEl.id = "moonday-pomodoro-zen-style";
    styleEl.innerHTML = `
      body.moonday-pomodoro-zen aside,
      body.moonday-pomodoro-zen header,
      body.moonday-pomodoro-zen nav {
        display: none !important;
      }
      body.moonday-pomodoro-zen main {
        padding: 0 !important;
        margin: 0 !important;
        max-width: 100vw !important;
      }
      html body.moonday-pomodoro-zen #moonday-pomo-root form input.pomo-task-input[type="text"],
      html body.moonday-pomodoro-zen #moonday-pomo-root form input.pomo-task-input[type="text"]:hover,
      html body.moonday-pomodoro-zen #moonday-pomo-root form input.pomo-task-input[type="text"]:focus,
      html body.moonday-pomodoro-zen #moonday-pomo-root form input.pomo-task-input[type="text"]:active,
      html body.moonday-pomodoro-zen #moonday-pomo-root form input.pomo-task-input[type="text"]:-webkit-autofill {
        appearance: none !important;
        -webkit-appearance: none !important;
        background: transparent !important;
        background-color: transparent !important;
        background-image: none !important;
        border: 0 none transparent !important;
        box-shadow: 0 0 0 1000px transparent inset !important;
        -webkit-box-shadow: 0 0 0 1000px transparent inset !important;
        outline: none !important;
        color: var(--pomo-text) !important;
        -webkit-text-fill-color: var(--pomo-text) !important;
        caret-color: var(--pomo-text) !important;
        transition: background-color 99999s ease-in-out 0s !important;
      }
      html body.moonday-pomodoro-zen #moonday-pomo-root input.pomo-task-input[type="text"],
      html body.moonday-pomodoro-zen #moonday-pomo-root input.pomo-task-input[type="text"]:hover,
      html body.moonday-pomodoro-zen #moonday-pomo-root input.pomo-task-input[type="text"]:focus,
      html body.moonday-pomodoro-zen #moonday-pomo-root input.pomo-task-input[type="text"]:active,
      html body.moonday-pomodoro-zen #moonday-pomo-root input.pomo-task-input[type="text"]:-webkit-autofill {
        appearance: none !important;
        -webkit-appearance: none !important;
        background: transparent !important;
        background-color: transparent !important;
        background-image: none !important;
        border: 0 none transparent !important;
        box-shadow: 0 0 0 1000px transparent inset !important;
        -webkit-box-shadow: 0 0 0 1000px transparent inset !important;
        outline: none !important;
        color: var(--pomo-text) !important;
        -webkit-text-fill-color: var(--pomo-text) !important;
        caret-color: var(--pomo-text) !important;
        transition: background-color 99999s ease-in-out 0s !important;
      }
      html body.moonday-pomodoro-zen #moonday-pomo-root input.pomo-task-input[type="text"]::placeholder {
        color: var(--pomo-muted) !important;
        opacity: 0.9 !important;
        -webkit-text-fill-color: var(--pomo-muted) !important;
      }
      .pomo-liquid-card,
      .pomo-liquid-pill {
        transform: translate3d(0, 0, 0);
        backface-visibility: hidden;
      }
      .pomo-scroll {
        scrollbar-width: thin;
        scrollbar-color: rgba(255, 255, 255, 0.22) transparent;
      }
      .pomo-scroll::-webkit-scrollbar {
        width: 5px;
      }
      .pomo-scroll::-webkit-scrollbar-track {
        background: transparent;
      }
      .pomo-scroll::-webkit-scrollbar-thumb {
        background: rgba(255, 255, 255, 0.22);
        border-radius: 9999px;
      }
      .pomo-scroll::-webkit-scrollbar-thumb:hover {
        background: rgba(255, 255, 255, 0.36);
      }
    `;
    document.head.appendChild(styleEl);

    return () => {
      document.body.classList.remove("moonday-pomodoro-zen");
      const existing = document.getElementById("moonday-pomodoro-zen-style");
      if (existing) existing.remove();
      document.title = appendUserFirstNameToTitle(DEFAULT_APP_TAB_TITLE);
    };
  }, []);

  // Sync browser fullscreen state when exiting via Esc

  useEffect(() => {
    if (typeof document === "undefined") return;
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", handleFsChange);
    return () =>
      document.removeEventListener("fullscreenchange", handleFsChange);
  }, []);

  const handleMidnightRollover = useCallback((newDay: string) => {
    statsDateRef.current = newDay;
    setCompletedSessionsToday(0);
    setTotalFocusMinutesToday(0);
  }, []);

  // Initial localStorage hydration + Supabase server tasks sync (safe one-time migration)

  useEffect(() => {
    let cancelled = false;
    async function hydrateAndLoadServerTasks() {
      await Promise.resolve();
      if (cancelled) return;
      const todayStr = format(new Date(), "yyyy-MM-dd");
      statsDateRef.current = todayStr;
      let cachedLocalTodos: TodoItem[] = [];
      let cachedActiveTodoId: string | null = null;
      try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && typeof saved === "object") {
        if (typeof saved.focusMins === "number") {
          setFocusMins(saved.focusMins);
          setSecondsLeft(saved.focusMins * 60);
          lastTickSecondRef.current = saved.focusMins * 60;
        }
        if (typeof saved.shortBreakMins === "number")
          setShortBreakMins(saved.shortBreakMins);
        if (typeof saved.longBreakMins === "number")
          setLongBreakMins(saved.longBreakMins);
        if (typeof saved.longBreakInterval === "number")
          setLongBreakInterval(saved.longBreakInterval);
        if (typeof saved.dailyGoal === "number") setDailyGoal(saved.dailyGoal);
        if (typeof saved.autoStartBreaks === "boolean")
          setAutoStartBreaks(saved.autoStartBreaks);
        if (typeof saved.autoStartFocus === "boolean")
          setAutoStartFocus(saved.autoStartFocus);
        if (typeof saved.activePresetId === "string")
          setActivePresetId(saved.activePresetId);
        if (typeof saved.cyclePhaseSync === "boolean")
          setCyclePhaseSync(saved.cyclePhaseSync);
        if (typeof saved.themeId === "string") setThemeId(saved.themeId);
        if (
          typeof saved.hostedWallpaperId === "string" &&
          VALID_HOSTED_WALLPAPER_IDS.includes(
            saved.hostedWallpaperId as HostedWallpaperId,
          )
        ) {
          setHostedWallpaperId(saved.hostedWallpaperId as HostedWallpaperId);
        }
        if (typeof saved.bgDimPct === "number") setBgDimPct(saved.bgDimPct);
        if (typeof saved.bgBlurPx === "number") setBgBlurPx(saved.bgBlurPx);
        if (typeof saved.pauseVideoWhenPaused === "boolean")
          setPauseVideoWhenPaused(saved.pauseVideoWhenPaused);
        if (saved.fontStyle) setFontStyle(saved.fontStyle);
        if (saved.visualStyle) setVisualStyle(saved.visualStyle);
        if (typeof saved.use24HourClock === "boolean")
          setUse24HourClock(saved.use24HourClock);
        if (typeof saved.showClockSeconds === "boolean")
          setShowClockSeconds(saved.showClockSeconds);
        if (typeof saved.showClockDate === "boolean")
          setShowClockDate(saved.showClockDate);
        if (saved.chimeTone && saved.chimeTone !== "custom_upload")
          setChimeTone(saved.chimeTone);
        if (typeof saved.chimeVolume === "number")
          setChimeVolume(saved.chimeVolume);
        if (typeof saved.webPushEnabled === "boolean")
          setWebPushEnabled(saved.webPushEnabled);
        if (
          typeof saved.ambientSound === "string" &&
          VALID_PERSISTABLE_AMBIENT_IDS.includes(
            saved.ambientSound as AmbientSoundId,
          )
        ) {
          setAmbientSound(saved.ambientSound as AmbientSoundId);
        }
        if (typeof saved.ambientVolume === "number")
          setAmbientVolume(saved.ambientVolume);
        if (typeof saved.pauseAmbientOnBreak === "boolean")
          setPauseAmbientOnBreak(saved.pauseAmbientOnBreak);
        if (typeof saved.tickSoundEnabled === "boolean")
          setTickSoundEnabled(saved.tickSoundEnabled);
        if (typeof saved.breathGuideOnBreak === "boolean")
          setBreathGuideOnBreak(saved.breathGuideOnBreak);
        if (
          saved.idleDisplayMode === "off" ||
          saved.idleDisplayMode === "fade" ||
          saved.idleDisplayMode === "hide"
        ) {
          setIdleDisplayMode(saved.idleDisplayMode);
        } else if (saved.autoHideUiIdle === true) {
          setIdleDisplayMode("fade");
        }
        if (typeof saved.strictFocusLock === "boolean")
          setStrictFocusLock(saved.strictFocusLock);
        if (typeof saved.showEstPomodoros === "boolean")
          setShowEstPomodoros(saved.showEstPomodoros);
        if (typeof saved.tabTitleCountdown === "boolean")
          setTabTitleCountdown(saved.tabTitleCountdown);
        if (Array.isArray(saved.todos)) {
          cachedLocalTodos = saved.todos;
          setTodos(saved.todos);
        }
        if (
          typeof saved.activeTodoId === "string" ||
          saved.activeTodoId === null
        ) {
          cachedActiveTodoId = saved.activeTodoId;
          setActiveTodoId(saved.activeTodoId);
        }

        if (saved.statsDate === todayStr) {
          if (typeof saved.completedSessionsToday === "number")
            setCompletedSessionsToday(saved.completedSessionsToday);
          if (typeof saved.totalFocusMinutesToday === "number")
            setTotalFocusMinutesToday(saved.totalFocusMinutesToday);
        }
      }
    } catch {}
      hasHydratedRef.current = true;
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (cancelled) return;
        if (!user) {
          setTaskSyncState("local");
          return;
        }
        setUserId(user.id);

        const migrationKey = `moonday_pomo_tasks_migrated_${user.id}`;
        let alreadyMigrated = false;
        try {
          alreadyMigrated = localStorage.getItem(migrationKey) === "1";
        } catch {}

        const { data, error } = await supabase
          .from("pomodoro_tasks")
          .select(
            "id, user_id, text, completed, est_pomodoros, completed_pomodoros, is_active, sort_order",
          )
          .eq("user_id", user.id)
          .order("sort_order", { ascending: true })
          .order("created_at", { ascending: true });

        if (cancelled) return;

        if (error) {
          setTaskSyncState("local");
          return;
        }

        const rows = (data || []) as DbPomodoroTask[];
        if (rows.length > 0) {
          const mapped: TodoItem[] = rows.map((r) => ({
            id: r.id,
            text: r.text,
            completed: r.completed,
            estPomodoros: r.est_pomodoros,
            completedPomodoros: r.completed_pomodoros,
          }));
          const pinned =
            rows.find((r) => r.is_active && !r.completed) ||
            rows.find((r) => !r.completed) ||
            null;
          setTodos(mapped);
          setActiveTodoId(pinned ? pinned.id : null);
          try {
            localStorage.setItem(migrationKey, "1");
          } catch {}
          setTaskSyncState("synced");
          return;
        }

        // Only migrate local tasks once per user (prevents resurrecting tasks deleted on another device)

        if (!alreadyMigrated && cachedLocalTodos.length > 0) {
          const migrated: TodoItem[] = [];
          const idMap = new Map<string, string>();
          cachedLocalTodos.forEach((t) => {
            const newId = isValidUuid(t.id) ? t.id : createTaskUuid();
            idMap.set(t.id, newId);
            migrated.push({ ...t, id: newId });
          });

          const nextActiveId =
            (cachedActiveTodoId && idMap.get(cachedActiveTodoId)) ||
            migrated.find((t) => !t.completed)?.id ||
            null;

          setTodos(migrated);
          setActiveTodoId(nextActiveId);

          const payload = migrated.map((t, idx) => ({
            id: t.id,
            user_id: user.id,
            text: t.text,
            completed: t.completed,
            est_pomodoros: t.estPomodoros,
            completed_pomodoros: t.completedPomodoros,
            is_active: t.id === nextActiveId,
            sort_order: idx,
          }));

          const { error: insertErr } = await supabase
            .from("pomodoro_tasks")
            .insert(payload);

          if (!cancelled) {
            if (!insertErr) {
              try {
                localStorage.setItem(migrationKey, "1");
              } catch {}
              setTaskSyncState("synced");
            } else {
              setTaskSyncState("local");
            }
          }
        } else {
          setTodos([]);
          setActiveTodoId(null);
          try {
            localStorage.setItem(migrationKey, "1");
          } catch {}
          setTaskSyncState("synced");
        }
      } catch {
        if (!cancelled) setTaskSyncState("local");
      }
    }

    void hydrateAndLoadServerTasks();
    return () => {
      cancelled = true;
    };
  }, [supabase]);

  // Persist all preferences & local fallback cache safely (debounced for 1000+ tasks)
  useEffect(() => {
    if (!hasHydratedRef.current || typeof window === "undefined") return;
    const writeCache = () => {
      try {
        localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          statsDate: statsDateRef.current,
          focusMins,
          shortBreakMins,
          longBreakMins,
          longBreakInterval,
          dailyGoal,
          autoStartBreaks,
          autoStartFocus,
          activePresetId,
          cyclePhaseSync,
          themeId,
          hostedWallpaperId,
          bgDimPct,
          bgBlurPx,
          pauseVideoWhenPaused,
          fontStyle,
          visualStyle,
          use24HourClock,
          showClockSeconds,
          showClockDate,
          chimeTone,
          chimeVolume,
          webPushEnabled,
          ambientSound,
          ambientVolume,
          pauseAmbientOnBreak,
          tickSoundEnabled,
          breathGuideOnBreak,
          idleDisplayMode,
          strictFocusLock,
          showEstPomodoros,
          tabTitleCountdown,
          todos,
          activeTodoId,
          completedSessionsToday,
          totalFocusMinutesToday,
        }),
      );
      } catch {}
    };
    const timer = window.setTimeout(writeCache, 350);
    window.addEventListener("beforeunload", writeCache);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("beforeunload", writeCache);
    };
  }, [
    focusMins,
    shortBreakMins,
    longBreakMins,
    longBreakInterval,
    dailyGoal,
    autoStartBreaks,
    autoStartFocus,
    activePresetId,
    cyclePhaseSync,
    themeId,
    hostedWallpaperId,
    bgDimPct,
    bgBlurPx,
    pauseVideoWhenPaused,
    fontStyle,
    visualStyle,
    use24HourClock,
    showClockSeconds,
    showClockDate,
    chimeTone,
    chimeVolume,
    webPushEnabled,
    ambientSound,
    ambientVolume,
    pauseAmbientOnBreak,
    tickSoundEnabled,
    breathGuideOnBreak,
    idleDisplayMode,
    strictFocusLock,
    showEstPomodoros,
    tabTitleCountdown,
    todos,
    activeTodoId,
    completedSessionsToday,
    totalFocusMinutesToday,
  ]);

  // Idle detection for Fade on Idle and Hide on Idle modes

  const isEffectivelyIdle =
    isUserIdle &&
    idleDisplayMode !== "off" &&
    !settingsOpen &&
    !customTimerOpen &&
    !hideTimerCompletely;
  useEffect(() => {
    if (
      idleDisplayMode === "off" ||
      settingsOpen ||
      customTimerOpen ||
      hideTimerCompletely
    ) {
      return;
    }
    let timeout: ReturnType<typeof setTimeout>;
    const initReset = window.setTimeout(() => setIsUserIdle(false), 0);
    const resetIdle = () => {
      setIsUserIdle(false);
      clearTimeout(timeout);
      timeout = setTimeout(() => setIsUserIdle(true), 4500);
    };
    timeout = setTimeout(() => setIsUserIdle(true), 4500);
    const events: Array<keyof WindowEventMap> = [
      "mousemove",
      "mousedown",
      "keydown",
      "touchstart",
      "wheel",
    ];
    events.forEach((evt) =>
      window.addEventListener(evt, resetIdle, { passive: true }),
    );
    return () => {
      window.clearTimeout(initReset);
      clearTimeout(timeout);
      events.forEach((evt) => window.removeEventListener(evt, resetIdle));
    };
  }, [idleDisplayMode, settingsOpen, customTimerOpen, hideTimerCompletely]);

  // 1. Glitch-free, low-latency ambient audio controller (proactive URL expiry refresh)
  
  const shouldPlayAmbient =
    ambientSound !== "none" &&
    (isPreviewingAmbient ||
      (isRunning && !(pauseAmbientOnBreak && mode !== "focus")));
  const effectiveAmbientStreamStatus = shouldPlayAmbient
    ? ambientStreamStatus
    : "idle";
  useEffect(() => {
    const reqId = ++audioReqIdRef.current;
    if (synthAmbientCtxRef.current) {
      synthAmbientCtxRef.current.close().catch(() => {});
      synthAmbientCtxRef.current = null;
      synthAmbientGainRef.current = null;
    }
    if (!shouldPlayAmbient) {
      if (customAmbientAudioRef.current) {
        customAmbientAudioRef.current.pause();
      }
      return;
    }

    const curatedTrack = CURATED_AMBIENT_TRACKS.find(
      (t) => t.id === ambientSound,
    );

    if (curatedTrack || ambientSound === "custom_audio") {
      if (ambientSound === "custom_audio" && !customAmbientUrl) {
        void Promise.resolve().then(() => {
          if (audioReqIdRef.current === reqId) {
            setAmbientStreamStatus("error");
            showToast(
              "Audio Track Not Ready",
              "Select or upload an audio file to play this track.",
              4500,
            );
          }
        });
        return;
      }

      const audio = customAmbientAudioRef.current || new Audio();
      customAmbientAudioRef.current = audio;

      let cleanupListeners: (() => void) | null = null;
      let retryCount = 0;

      const startStream = async (forceRefresh = false, resumeAt = 0) => {
        const trackKey = curatedTrack
          ? `curated:${curatedTrack.id}`
          : `custom:${customAmbientUrl}`;

        const currentExpiresAt = Number(audio.dataset.expiresAt || "0");
        const isExpired =
          Boolean(curatedTrack) &&
          currentExpiresAt > 0 &&
          Date.now() >= currentExpiresAt - 5_000;

        const isSameValidTrack =
          !forceRefresh &&
          !isExpired &&
          audio.dataset.trackKey === trackKey &&
          Boolean(audio.src);

        let seekPosition = resumeAt;
        if (!isSameValidTrack) {
          if (
            isExpired &&
            audio.dataset.trackKey === trackKey &&
            resumeAt === 0
          ) {
            seekPosition = audio.currentTime || 0;
          }

          const resolved = curatedTrack
            ? await resolveDirectMediaAsset(
                curatedTrack.mediaKey,
                forceRefresh || isExpired,
              )
            : { url: customAmbientUrl as string, expiresAt: 0 };

          if (audioReqIdRef.current !== reqId) return;

          audio.pause();
          audio.preload = "auto";
          audio.loop = true;
          audio.src = resolved.url;
          audio.dataset.trackKey = trackKey;
          audio.dataset.expiresAt = String(resolved.expiresAt);
          audio.load();
        }

        if (audioReqIdRef.current !== reqId) return;

        audio.volume = Math.max(0.02, Math.min(1, ambientVolumeRef.current / 100));

        const onWaiting = () => {
          if (audioReqIdRef.current === reqId) {
            setAmbientStreamStatus("buffering");
          }
        };
        const onPlaying = () => {
          if (audioReqIdRef.current === reqId) {
            retryCount = 0;
            setAmbientStreamStatus("playing");
          }
        };
        const onLoadedMetadata = () => {
          if (audioReqIdRef.current !== reqId) return;
          if (
            seekPosition > 0 &&
            Number.isFinite(audio.duration) &&
            seekPosition < audio.duration - 1
          ) {
            audio.currentTime = seekPosition;
            seekPosition = 0;
          }
        };
        const onError = () => {
          if (audioReqIdRef.current !== reqId) return;
          if (curatedTrack && retryCount < 2) {
            retryCount += 1;
            const savedPos = audio.currentTime || 0;
            cleanupListeners?.();
            startStream(true, savedPos);
            return;
          }
          setAmbientStreamStatus("error");
          showToast(
            "Audio Stream Interrupted",
            "Could not load the ambient track. Check your asset ID in .env.local or your connection.",
            4500,
          );
        };

        audio.addEventListener("waiting", onWaiting);
        audio.addEventListener("playing", onPlaying);
        audio.addEventListener("loadedmetadata", onLoadedMetadata);
        audio.addEventListener("error", onError);

        cleanupListeners = () => {
          audio.removeEventListener("waiting", onWaiting);
          audio.removeEventListener("playing", onPlaying);
          audio.removeEventListener("loadedmetadata", onLoadedMetadata);
          audio.removeEventListener("error", onError);
        };

        if (audio.paused) {
          setAmbientStreamStatus("buffering");
        }

        audio.play().catch((err: unknown) => {
          if (audioReqIdRef.current !== reqId) return;
          if (err instanceof DOMException && err.name === "AbortError") return;
          setAmbientStreamStatus("idle");
        });
      };

      startStream(false, 0);

      return () => {
        cleanupListeners?.();
        audio.pause();
      };
    }

    // Procedural Web Audio soundscapes

    if (customAmbientAudioRef.current) {
      customAmbientAudioRef.current.pause();
    }
    void Promise.resolve().then(() => {
      if (audioReqIdRef.current === reqId) setAmbientStreamStatus("playing");
    });

    try {
      const AudioCtx = getAudioContextConstructor();
      if (!AudioCtx) return;
      const ctx: AudioContext = new AudioCtx();
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      synthAmbientCtxRef.current = ctx;

      const masterGain = ctx.createGain();
      const vol = Math.max(0.01, Math.min(1, ambientVolumeRef.current / 100)) * 0.16;
      masterGain.gain.setValueAtTime(vol, ctx.currentTime);
      masterGain.connect(ctx.destination);
      synthAmbientGainRef.current = masterGain;

      if (ambientSound === "binaural_432" || ambientSound === "warm_drone") {
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        osc1.type = "sine";
        osc2.type = "sine";
        osc1.frequency.setValueAtTime(
          ambientSound === "binaural_432" ? 216 : 136.1,
          ctx.currentTime,
        );
        osc2.frequency.setValueAtTime(
          ambientSound === "binaural_432" ? 224 : 204.15,
          ctx.currentTime,
        );
        osc1.connect(masterGain);
        osc2.connect(masterGain);
        osc1.start();
        osc2.start();
      } else {
        const bufferSize = ctx.sampleRate * 3;
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        let b0 = 0,
          b1 = 0,
          b2 = 0,
          b3 = 0,
          b4 = 0,
          b5 = 0,
          b6 = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.969 * b2 + white * 0.153852;
          b3 = 0.8665 * b3 + white * 0.3104856;
          b4 = 0.55 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.016898;
          output[i] =
            (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
          b6 = white * 0.115926;
        }
        const whiteNoise = ctx.createBufferSource();
        whiteNoise.buffer = noiseBuffer;
        whiteNoise.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = ambientSound === "forest_wind" ? "bandpass" : "lowpass";
        filter.frequency.setValueAtTime(
          ambientSound === "soft_rain"
            ? 950
            : ambientSound === "forest_wind"
              ? 420
              : 650,
          ctx.currentTime,
        );

        whiteNoise.connect(filter);
        filter.connect(masterGain);
        whiteNoise.start();
      }
    } catch {}

    return () => {
      if (synthAmbientCtxRef.current) {
        synthAmbientCtxRef.current.close().catch(() => {});
        synthAmbientCtxRef.current = null;
        synthAmbientGainRef.current = null;
      }
    };
  }, [
    ambientSound,
    customAmbientUrl,
    shouldPlayAmbient,
    showToast,
  ]);

  // 2. Smooth live ambient volume adjustment

  useEffect(() => {
    ambientVolumeRef.current = ambientVolume;
    if (customAmbientAudioRef.current) {
      customAmbientAudioRef.current.volume = Math.max(
        0.02,
        Math.min(1, ambientVolume / 100),
      );
    }
    if (synthAmbientGainRef.current && synthAmbientCtxRef.current) {
      const target = Math.max(0.01, Math.min(1, ambientVolume / 100)) * 0.16;
      synthAmbientGainRef.current.gain.setTargetAtTime(
        target,
        synthAmbientCtxRef.current.currentTime,
        0.05,
      );
    }
  }, [ambientVolume]);

  const activeTaskObj = useMemo(
    () =>
      todos.find((t) => t.id === activeTodoId && !t.completed) ||
      todos.find((t) => !t.completed) ||
      null,
    [todos, activeTodoId],
  );

  const baseModeSeconds = useMemo(() => {
    if (mode === "focus") return focusMins * 60;
    if (mode === "shortBreak") return shortBreakMins * 60;
    return longBreakMins * 60;
  }, [mode, focusMins, shortBreakMins, longBreakMins]);

  const totalModeSeconds = Math.max(60, baseModeSeconds + extraSecondsAdded, secondsLeft);

  const switchMode = useCallback(
    (nextMode: TimerMode, autoRun = false) => {
      const nextSecs =
        nextMode === "focus"
          ? focusMins * 60
          : nextMode === "shortBreak"
            ? shortBreakMins * 60
            : longBreakMins * 60;

      setMode(nextMode);
      setExtraSecondsAdded(0);
      setSecondsLeft(nextSecs);
      completedLockRef.current = false;
      lastTickSecondRef.current = nextSecs;
      endTimeRef.current = autoRun ? Date.now() + nextSecs * 1000 : null;
      setIsRunning(autoRun);
      if (autoRun) {
        setSessionEpoch((e) => e + 1);
      }
    },
    [focusMins, shortBreakMins, longBreakMins],
  );

  const dispatchPhaseCompletionAlert = useCallback(
    async (completedMode: TimerMode) => {
      playSoftChime(chimeTone, chimeVolume, customChimeUrl);

      const title =
        completedMode === "focus"
          ? "Focus Session Complete!"
          : "Break Time Finished";
      const body =
        completedMode === "focus"
          ? activeTaskObj
            ? `Completed focus block on "${activeTaskObj.text}". Time to breathe and recharge.`
            : `You completed a ${Math.round((focusMins * 60 + extraSecondsAdded) / 60)}-minute focus block. Time for a restorative break.`
          : "Your break is complete. Ready to begin your next focus session.";

      showToast(title, body, 6500);

      if (
        webPushEnabled &&
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        try {
          const res = await fetch("/api/push", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "send_test",
              title,
              body,
            }),
          });
          if (!res.ok) {
            new Notification(title, { body });
          }
        } catch {
          try {
            new Notification(title, { body });
          } catch {}
        }
      }
    },
    [
      chimeTone,
      chimeVolume,
      customChimeUrl,
      activeTaskObj,
      focusMins,
      extraSecondsAdded,
      webPushEnabled,
      showToast,
    ],
  );

  // Keep secondsLeftRef synced for countdown initialization
  useEffect(() => {
    secondsLeftRef.current = secondsLeft;
  }, [secondsLeft]);
  // Phase completion handler invoked from countdown timer callback
  const handlePhaseComplete = useCallback(() => {
    dispatchPhaseCompletionAlert(mode);
    if (mode === "focus") {
      const earnedMins = Math.max(
        1,
        Math.round((focusMins * 60 + extraSecondsAdded) / 60),
      );
      const nextCount = completedSessionsToday + 1;
      setCompletedSessionsToday(nextCount);
      setTotalFocusMinutesToday((m) => m + earnedMins);
      if (activeTaskObj?.id) {
        const targetId = activeTaskObj.id;
        const nextCompletedPoms = activeTaskObj.completedPomodoros + 1;
        setTodos((list) =>
          list.map((t) =>
            t.id === targetId
              ? { ...t, completedPomodoros: nextCompletedPoms }
              : t,
          ),
        );
        if (userId && isValidUuid(targetId)) {
          setTaskSyncState("saving");
          supabase
            .from("pomodoro_tasks")
            .update({ completed_pomodoros: nextCompletedPoms })
            .eq("id", targetId)
            .eq("user_id", userId)
            .then(({ error }) => {
              setTaskSyncState(error ? "local" : "synced");
            });
        }
      }
      const isLong = nextCount % Math.max(1, longBreakInterval) === 0;
      const nextBreakMode: TimerMode = isLong ? "longBreak" : "shortBreak";
      switchMode(nextBreakMode, autoStartBreaks);
    } else {
      switchMode("focus", autoStartFocus);
    }
  }, [
    mode,
    focusMins,
    extraSecondsAdded,
    completedSessionsToday,
    activeTaskObj,
    longBreakInterval,
    autoStartBreaks,
    autoStartFocus,
    dispatchPhaseCompletionAlert,
    switchMode,
    userId,
    supabase,
  ]);
  useEffect(() => {
    handlePhaseCompleteRef.current = handlePhaseComplete;
  }, [handlePhaseComplete]);
  // Wall-clock drift-free countdown loop
  useEffect(() => {
    if (!isRunning) {
      endTimeRef.current = null;
      return;
    }
    if (!endTimeRef.current) {
      const startSecs = secondsLeftRef.current;
      endTimeRef.current = Date.now() + startSecs * 1000;
      lastTickSecondRef.current = startSecs;
    }
    const timer = setInterval(() => {
      if (!endTimeRef.current) return;
      const remaining = Math.max(
        0,
        Math.ceil((endTimeRef.current - Date.now()) / 1000),
      );
      if (remaining !== lastTickSecondRef.current) {
        lastTickSecondRef.current = remaining;
        if (tickSoundEnabledRef.current && remaining > 0) {
          playSoftMechanicalTick();
        }
        setSecondsLeft(remaining);
      }
      if (remaining === 0 && !completedLockRef.current) {
        completedLockRef.current = true;
        endTimeRef.current = null;
        handlePhaseCompleteRef.current();
      }
    }, 250);
    return () => clearInterval(timer);
  }, [isRunning, sessionEpoch]);
  // Tab title live countdown

  useEffect(() => {
    if (typeof document === "undefined") return;
    if (!tabTitleCountdown) {
      document.title = appendUserFirstNameToTitle(
        "Focus Sanctuary • MoonDay",
        tabFirstName,
      );
      return;
    }
    const timeFormatted = formatTimerDigits(secondsLeft);
    const modeLabel =
      mode === "focus"
        ? "Focus"
        : mode === "shortBreak"
          ? "Short Break"
          : "Long Break";
    document.title = appendUserFirstNameToTitle(
      `${timeFormatted} • ${modeLabel} | MoonDay`,
      tabFirstName,
    );
  }, [secondsLeft, mode, tabTitleCountdown, tabFirstName]);

  const showStrictLockToast = useCallback(() => {
    showToast(
      "Strict Focus Lock Active",
      "Disable Strict Focus Lock in Settings if you need to pause, reset, or switch phases mid-session.",
      3500,
    );
  }, [showToast]);

  const handleToggleStart = useCallback(async () => {
    getSharedAudioContext();

    if (isRunning && strictFocusLock && mode === "focus") {
      showStrictLockToast();
      return;
    }

    if (!isRunning) {
      const startSecs = secondsLeft > 0 ? secondsLeft : baseModeSeconds;
      if (secondsLeft <= 0) {
        setSecondsLeft(startSecs);
      }
      completedLockRef.current = false;
      lastTickSecondRef.current = startSecs;
      endTimeRef.current = Date.now() + startSecs * 1000;
      setPreviewAmbient(false);
      setIsRunning(true);
      setSessionEpoch((e) => e + 1);

      if (webPushEnabled && typeof window !== "undefined") {
        if ("Notification" in window && Notification.permission === "default") {
          try {
            await Notification.requestPermission();
          } catch {}
        }
        ensureWebPushSubscription();
      }
    } else {
      if (endTimeRef.current) {
        const exactRemaining = Math.max(
          0,
          Math.ceil((endTimeRef.current - Date.now()) / 1000),
        );
        setSecondsLeft(exactRemaining);
        lastTickSecondRef.current = exactRemaining;
      }
      endTimeRef.current = null;
      setIsRunning(false);
    }
  }, [
    isRunning,
    strictFocusLock,
    mode,
    secondsLeft,
    baseModeSeconds,
    webPushEnabled,
    showStrictLockToast,
  ]);

  const handleResetTimer = useCallback(() => {
    if (isRunning && strictFocusLock && mode === "focus") {
      showStrictLockToast();
      return;
    }
    endTimeRef.current = null;
    completedLockRef.current = false;
    setIsRunning(false);
    setExtraSecondsAdded(0);
    setSecondsLeft(baseModeSeconds);
    lastTickSecondRef.current = baseModeSeconds;
  }, [isRunning, strictFocusLock, mode, baseModeSeconds, showStrictLockToast]);

  const handleSkipPhase = useCallback(() => {
    if (isRunning && strictFocusLock && mode === "focus") {
      showStrictLockToast();
      return;
    }
    if (mode === "focus") {
      switchMode("shortBreak", false);
    } else {
      switchMode("focus", false);
    }
  }, [isRunning, strictFocusLock, mode, switchMode, showStrictLockToast]);

  const handleAdjustMinutes = useCallback(
    (deltaMins: number) => {
      if (deltaMins < 0 && isRunning && strictFocusLock && mode === "focus") {
        showStrictLockToast();
        return;
      }
      const currentLeft = endTimeRef.current
        ? Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000))
        : secondsLeftRef.current;
      const nextLeft = Math.max(
        60,
        Math.min(360 * 60, currentLeft + deltaMins * 60),
      );
      const appliedDelta = nextLeft - currentLeft;
      if (appliedDelta === 0) return;
      secondsLeftRef.current = nextLeft;
      lastTickSecondRef.current = nextLeft;
      setSecondsLeft(nextLeft);
      setExtraSecondsAdded((prev) => prev + appliedDelta);
      if (endTimeRef.current) {
        endTimeRef.current = Date.now() + nextLeft * 1000;
      }
    },
    [isRunning, strictFocusLock, mode, showStrictLockToast],
  );
  const openCustomTimerModal = useCallback(() => {
    if (isRunning && strictFocusLock && mode === "focus") {
      showStrictLockToast();
      return;
    }
    const currentSecs = endTimeRef.current
      ? Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000))
      : secondsLeftRef.current;
    setCustomMinsInput(String(Math.floor(currentSecs / 60)));
    setCustomSecsInput(String(currentSecs % 60));
    setCustomTimerOpen(true);
  }, [isRunning, strictFocusLock, mode, showStrictLockToast]);
  const applyCustomTimerDuration = useCallback(
    (minsRaw: number, secsRaw: number, startImmediately = false) => {
      if (isRunning && strictFocusLock && mode === "focus") {
        showStrictLockToast();
        return;
      }
      const safeMins = Math.max(
        0,
        Math.min(360, Number.isFinite(minsRaw) ? Math.floor(minsRaw) : 0),
      );
      const safeSecs = Math.max(
        0,
        Math.min(59, Number.isFinite(secsRaw) ? Math.floor(secsRaw) : 0),
      );
      const totalSecs = Math.max(
        10,
        Math.min(360 * 60, safeMins * 60 + safeSecs),
      );
      setActivePresetId("custom");
      setCyclePhaseSync(false);
      if (safeSecs === 0 && safeMins >= 1) {
        if (mode === "focus") setFocusMins(safeMins);
        else if (mode === "shortBreak") setShortBreakMins(safeMins);
        else setLongBreakMins(safeMins);
        setExtraSecondsAdded(0);
      } else {
        setExtraSecondsAdded(totalSecs - baseModeSeconds);
      }
      completedLockRef.current = false;
      secondsLeftRef.current = totalSecs;
      lastTickSecondRef.current = totalSecs;
      setSecondsLeft(totalSecs);
      setCustomTimerOpen(false);
      if (startImmediately) {
        getSharedAudioContext();
        endTimeRef.current = Date.now() + totalSecs * 1000;
        setPreviewAmbient(false);
        setIsRunning(true);
        setSessionEpoch((e) => e + 1);
      } else {
        endTimeRef.current = null;
        setIsRunning(false);
      }
    },
    [isRunning, strictFocusLock, mode, baseModeSeconds, showStrictLockToast],
  );
  const toggleFullscreen = useCallback(() => {
    if (typeof document === "undefined") return;
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  // Stable global keyboard handler

  const shortcutHandlersRef = useRef({
    settingsOpen,
    customTimerOpen,
    hideTimerCompletely,
    handleToggleStart,
    handleResetTimer,
    toggleFullscreen,
  });
  useEffect(() => {
    shortcutHandlersRef.current = {
      settingsOpen,
      customTimerOpen,
      hideTimerCompletely,
      handleToggleStart,
      handleResetTimer,
      toggleFullscreen,
    };
  }, [
    settingsOpen,
    customTimerOpen,
    hideTimerCompletely,
    handleToggleStart,
    handleResetTimer,
    toggleFullscreen,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const {
        settingsOpen: modalOpen,
        customTimerOpen: customOpen,
        hideTimerCompletely: wallpaperOnly,
        handleToggleStart: toggleStart,
        handleResetTimer: resetTimer,
        toggleFullscreen: toggleFs,
      } = shortcutHandlersRef.current;
      if (e.key === "Escape") {
        if (customOpen) {
          e.preventDefault();
          setCustomTimerOpen(false);
          return;
        }
        if (modalOpen) {
          e.preventDefault();
          closeSettings();
          return;
        }
        if (wallpaperOnly) {
          e.preventDefault();
          setHideTimerCompletely(false);
          return;
        }
      }

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target?.isContentEditable
      ) {
        return;
      }

      if (modalOpen || customOpen) return;

      if (e.code === "Space") {
        e.preventDefault();
        toggleStart();
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        resetTimer();
      } else if (e.key === "s" || e.key === "S") {
        e.preventDefault();
        setSettingsOpen(true);
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        toggleFs();
      } else if (e.key === "h" || e.key === "H") {
        e.preventDefault();
        setHideTimerCompletely((v) => !v);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeSettings]);

  // ============================================================================
  // SERVER-SYNCED FOCUS TASKS CRUD (REF-STABILIZED FOR ZERO RE-RENDER LAG)
  // ============================================================================
  const handleAddTodo = useCallback(
    async (clean: string) => {
      if (!clean) return;
      const currentList = todosRef.current;
      const hasOpenActive = currentList.some(
        (t) => t.id === activeTodoIdRef.current && !t.completed,
      );
      const shouldPin = !hasOpenActive && !currentList.some((t) => !t.completed);
      const item: TodoItem = {
        id: createTaskUuid(),
        text: clean,
        completed: false,
        estPomodoros: 1,
        completedPomodoros: 0,
      };
      const nextOrder = currentList.length;
      setTodos((prev) => [...prev, item]);
      if (shouldPin) setActiveTodoId(item.id);
      if (userId) {
        setTaskSyncState("saving");
        const { error } = await supabase.from("pomodoro_tasks").insert({
          id: item.id,
          user_id: userId,
          text: item.text,
          completed: false,
          est_pomodoros: item.estPomodoros,
          completed_pomodoros: 0,
          is_active: shouldPin,
          sort_order: nextOrder,
        });
        setTaskSyncState(error ? "local" : "synced");
      }
    },
    [userId, supabase],
  );
  const toggleTodoCompleted = useCallback(
    async (id: string) => {
      const existing = todosRef.current.find((t) => t.id === id);
      if (!existing) return;
      const nextCompleted = !existing.completed;
      setTodos((prev) =>
        prev.map((t) => (t.id === id ? { ...t, completed: nextCompleted } : t)),
      );
      if (userId && isValidUuid(id)) {
        setTaskSyncState("saving");
        const { error } = await supabase
          .from("pomodoro_tasks")
          .update({ completed: nextCompleted })
          .eq("id", id)
          .eq("user_id", userId);
        setTaskSyncState(error ? "local" : "synced");
      }
    },
    [userId, supabase],
  );
  const handlePinTodo = useCallback(
    async (id: string) => {
      setActiveTodoId(id);
      if (userId && isValidUuid(id)) {
        setTaskSyncState("saving");
        await supabase
          .from("pomodoro_tasks")
          .update({ is_active: false })
          .eq("user_id", userId)
          .eq("is_active", true)
          .neq("id", id);
        const { error } = await supabase
          .from("pomodoro_tasks")
          .update({ is_active: true })
          .eq("id", id)
          .eq("user_id", userId);
        setTaskSyncState(error ? "local" : "synced");
      }
    },
    [userId, supabase],
  );
  const deleteTodo = useCallback(
    async (id: string) => {
      const remaining = todosRef.current.filter((t) => t.id !== id);
      const wasActive = activeTodoIdRef.current === id;
      const nextOpen = wasActive
        ? remaining.find((t) => !t.completed) || null
        : null;
      setTodos(remaining);
      if (wasActive) {
        setActiveTodoId(nextOpen ? nextOpen.id : null);
      }
      if (userId && isValidUuid(id)) {
        setTaskSyncState("saving");
        const { error } = await supabase
          .from("pomodoro_tasks")
          .delete()
          .eq("id", id)
          .eq("user_id", userId);
        if (!error && nextOpen && isValidUuid(nextOpen.id)) {
          await supabase
            .from("pomodoro_tasks")
            .update({ is_active: true })
            .eq("id", nextOpen.id)
            .eq("user_id", userId);
        }
        setTaskSyncState(error ? "local" : "synced");
      }
    },
    [userId, supabase],
  );
  const handleClearCompletedTodos = useCallback(async () => {
    setTodos((prev) => prev.filter((t) => !t.completed));
    if (userId) {
      setTaskSyncState("saving");
      const { error } = await supabase
        .from("pomodoro_tasks")
        .delete()
        .eq("user_id", userId)
        .eq("completed", true);
      setTaskSyncState(error ? "local" : "synced");
    }
  }, [userId, supabase]);
  const handleOpenTxtImport = useCallback(() => {
    txtInputRef.current?.click();
  }, []);
  const handleTxtTodoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const content = String(ev.target?.result || "");
      const lines = content
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
      if (lines.length === 0) return;
      const imported: TodoItem[] = lines.map((rawLine) => {
        const isDone =
          rawLine.startsWith("[x]") ||
          rawLine.startsWith("[X]") ||
          rawLine.startsWith("✓");
        const cleanText = rawLine
          .replace(/^(\[x\]|\[X\]|\[\s?\]|[-*•✓]|\d+\.)\s*/i, "")
          .trim();
        return {
          id: createTaskUuid(),
          text: cleanText || rawLine,
          completed: isDone,
          estPomodoros: 1,
          completedPomodoros: 0,
        };
      });
      const currentList = todosRef.current;
      const baseOrder = currentList.length;
      const hasOpenExisting = currentList.some((t) => !t.completed);
      const firstOpen = !hasOpenExisting
        ? imported.find((t) => !t.completed) || null
        : null;
      setTodos((prev) => [...prev, ...imported]);
      if (firstOpen) setActiveTodoId(firstOpen.id);
      if (userId) {
        setTaskSyncState("saving");
        const payload = imported.map((t, idx) => ({
          id: t.id,
          user_id: userId,
          text: t.text,
          completed: t.completed,
          est_pomodoros: t.estPomodoros,
          completed_pomodoros: t.completedPomodoros,
          is_active: firstOpen ? t.id === firstOpen.id : false,
          sort_order: baseOrder + idx,
        }));
        let hadError = false;
        const CHUNK = 200;
        for (let i = 0; i < payload.length; i += CHUNK) {
          const slice = payload.slice(i, i + CHUNK);
          const { error } = await supabase.from("pomodoro_tasks").insert(slice);
          if (error) {
            hadError = true;
            break;
          }
        }
        setTaskSyncState(hadError ? "local" : "synced");
      }
      showToast(
        "To-Do List Imported",
        `Added ${imported.length} tasks from ${file.name}.`,
        4000,
      );
    };
    reader.readAsText(file);
    e.target.value = "";
  };
  const handleExportTodosTxt = () => {
    const lines = todosRef.current.map(
      (t) =>
        `${t.completed ? "[x]" : "[ ]"} ${t.text} (${t.completedPomodoros}/${t.estPomodoros} pomodoros)`,
    );
    const blob = new Blob([lines.join("\n")], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `moonday-tasks-${format(new Date(), "yyyy-MM-dd")}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const handleBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customBgUrlRef.current) {
      URL.revokeObjectURL(customBgUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    customBgUrlRef.current = url;
    setCustomBgType(file.type.startsWith("video/") ? "video" : "image");
    setCustomBgUrl(url);
    e.target.value = "";
  };

  const handleClearCustomBg = () => {
    if (customBgUrlRef.current) {
      URL.revokeObjectURL(customBgUrlRef.current);
      customBgUrlRef.current = null;
    }
    setCustomBgUrl(null);
    setStillAdaptivePalette(null);
  };

  const handleAmbientAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customAmbientUrlRef.current) {
      URL.revokeObjectURL(customAmbientUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    customAmbientUrlRef.current = url;
    setCustomAmbientUrl(url);
    setCustomAmbientName(file.name);
    setAmbientSound("custom_audio");
    if (!isRunning) {
      setPreviewAmbient(true);
    }
    e.target.value = "";
  };

  const handleChimeAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customChimeUrlRef.current) {
      URL.revokeObjectURL(customChimeUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    customChimeUrlRef.current = url;
    setCustomChimeUrl(url);
    setCustomChimeName(file.name);
    setChimeTone("custom_upload");
    playSoftChime("custom_upload", chimeVolume, url);
    e.target.value = "";
  };

  // ============================================================================
  // NATURAL APPLE LIQUID GLASS SURFACE SYSTEM (SMOOTH VELVET REFRACTION)
  // ============================================================================
  const activeSurface = useMemo(() => {
    // 1. Live Wallpaper -> Natural Frosted Optical Liquid Glass
    if (isLiveWallpaperActive) {
      const glassAccent = activeTheme.isDark
        ? activeTheme.accentHex
        : "#e8a5bc";
      return {
        isGlass: true,
        isDark: true,
        accentHex: glassAccent,
        textColor: "#ffffff",
        mutedColor: "rgba(255, 255, 255, 0.78)",
        modalBg: "rgba(18, 18, 24, 0.78)",
        cardStyle: {
          background:
            "linear-gradient(165deg, rgba(255, 255, 255, 0.09) 0%, rgba(255, 255, 255, 0.03) 42%, rgba(12, 12, 18, 0.18) 100%)",
          backdropFilter: "blur(20px) saturate(185%) brightness(1.03)",
          WebkitBackdropFilter: "blur(20px) saturate(185%) brightness(1.03)",
          border: "1px solid rgba(255, 255, 255, 0.16)",
          boxShadow:
            "0 24px 60px -16px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.26), inset 0 -1px 0 rgba(0, 0, 0, 0.22)",
          isolation: "isolate",
        } as React.CSSProperties,
        pillStyle: {
          background:
            "linear-gradient(165deg, rgba(255, 255, 255, 0.12) 0%, rgba(18, 18, 24, 0.18) 100%)",
          backdropFilter: "blur(18px) saturate(180%) brightness(1.03)",
          WebkitBackdropFilter: "blur(18px) saturate(180%) brightness(1.03)",
          border: "1px solid rgba(255, 255, 255, 0.17)",
          boxShadow:
            "0 10px 28px -8px rgba(0, 0, 0, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.25)",
          color: "#ffffff",
          isolation: "isolate",
        } as React.CSSProperties,
        inputBoxBg: "rgba(255, 255, 255, 0.065)",
        inputBoxBorder: "rgba(255, 255, 255, 0.17)",
        subtleBg: "rgba(255, 255, 255, 0.07)",
        subtleBorder: "rgba(255, 255, 255, 0.15)",
        rootBackground: "#09080b",
      };
    }
    // 2. Still Wallpaper -> Natural Adaptive Liquid Glass
    if (isStillWallpaperActive && activeStillAdaptivePalette) {
      const [tr, tg, tb] = activeStillAdaptivePalette.tintRgb;
      const isDarkGlass = activeStillAdaptivePalette.isDark;
      const alphaTop = isDarkGlass ? 0.3 : 0.52;
      const alphaMid = isDarkGlass ? 0.18 : 0.38;
      const filterStr = isDarkGlass
        ? "blur(20px) saturate(175%)"
        : "blur(20px) saturate(145%)";
      const pillFilterStr = isDarkGlass
        ? "blur(18px) saturate(170%)"
        : "blur(18px) saturate(140%)";
      return {
        isGlass: true,
        isDark: isDarkGlass,
        accentHex: activeStillAdaptivePalette.accentHex,
        textColor: activeStillAdaptivePalette.textColor,
        mutedColor: activeStillAdaptivePalette.mutedColor,
        modalBg: activeStillAdaptivePalette.modalBg,
        cardStyle: {
          background: `linear-gradient(160deg, rgba(${tr}, ${tg}, ${tb}, ${alphaTop}) 0%, rgba(${tr}, ${tg}, ${tb}, ${alphaMid}) 100%)`,
          backdropFilter: filterStr,
          WebkitBackdropFilter: filterStr,
          border: isDarkGlass
            ? "1px solid rgba(255, 255, 255, 0.15)"
            : "1px solid rgba(255, 255, 255, 0.42)",
          boxShadow: isDarkGlass
            ? "0 24px 60px -16px rgba(0, 0, 0, 0.44), inset 0 1px 0 rgba(255, 255, 255, 0.22), inset 0 -1px 0 rgba(0, 0, 0, 0.2)"
            : "0 18px 46px -14px rgba(25, 20, 22, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.55), inset 0 -1px 0 rgba(25, 20, 22, 0.06)",
          isolation: "isolate",
        } as React.CSSProperties,
        pillStyle: {
          background: `linear-gradient(160deg, rgba(${tr}, ${tg}, ${tb}, ${alphaTop + 0.04}) 0%, rgba(${tr}, ${tg}, ${tb}, ${alphaMid}) 100%)`,
          backdropFilter: pillFilterStr,
          WebkitBackdropFilter: pillFilterStr,
          border: isDarkGlass
            ? "1px solid rgba(255, 255, 255, 0.16)"
            : "1px solid rgba(255, 255, 255, 0.44)",
          boxShadow: isDarkGlass
            ? "0 10px 26px -6px rgba(0, 0, 0, 0.32), inset 0 1px 0 rgba(255, 255, 255, 0.22)"
            : "0 10px 26px -8px rgba(25, 20, 22, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.5)",
          color: activeStillAdaptivePalette.textColor,
          isolation: "isolate",
        } as React.CSSProperties,
        inputBoxBg: isDarkGlass
          ? "rgba(255, 255, 255, 0.07)"
          : "rgba(33, 27, 30, 0.06)",
        inputBoxBorder: activeStillAdaptivePalette.borderColor,
        subtleBg: isDarkGlass
          ? "rgba(255, 255, 255, 0.07)"
          : "rgba(33, 27, 30, 0.055)",
        subtleBorder: activeStillAdaptivePalette.borderColor,
        rootBackground: activeStillAdaptivePalette.baseHex,
      };
    }
    // 3. Illustrated Sanctuary Theme -> Smooth Frosted Porcelain / Velvet Glass
    const borderCol = activeTheme.isDark
      ? "rgba(255, 255, 255, 0.14)"
      : "rgba(38, 28, 32, 0.12)";
    const cardFilter = activeTheme.isDark
      ? "blur(20px) saturate(175%)"
      : "blur(20px) saturate(135%)";
    const pillFilter = activeTheme.isDark
      ? "blur(18px) saturate(170%)"
      : "blur(18px) saturate(130%)";
    return {
      isGlass: true,
      isDark: activeTheme.isDark,
      accentHex: activeTheme.accentHex,
      textColor: activeTheme.textColor,
      mutedColor: activeTheme.mutedColor,
      modalBg: activeTheme.modalBg,
      cardStyle: {
        background: activeTheme.cardBg,
        backdropFilter: cardFilter,
        WebkitBackdropFilter: cardFilter,
        border: `1px solid ${borderCol}`,
        boxShadow: activeTheme.isDark
          ? "0 24px 60px -16px rgba(0, 0, 0, 0.44), inset 0 1px 0 rgba(255, 255, 255, 0.2), inset 0 -1px 0 rgba(0, 0, 0, 0.22)"
          : "0 18px 46px -14px rgba(38, 28, 32, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.55), inset 0 -1px 0 rgba(38, 28, 32, 0.06)",
        isolation: "isolate",
      } as React.CSSProperties,
      pillStyle: {
        background: activeTheme.cardBg,
        backdropFilter: pillFilter,
        WebkitBackdropFilter: pillFilter,
        border: `1px solid ${borderCol}`,
        boxShadow: activeTheme.isDark
          ? "0 10px 26px -6px rgba(0, 0, 0, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.2)"
          : "0 10px 26px -8px rgba(38, 28, 32, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.5)",
        color: activeTheme.textColor,
        isolation: "isolate",
      } as React.CSSProperties,
      inputBoxBg: activeTheme.isDark
        ? "rgba(255, 255, 255, 0.07)"
        : "rgba(38, 28, 32, 0.06)",
      inputBoxBorder: activeTheme.isDark
        ? "rgba(255, 255, 255, 0.15)"
        : "rgba(38, 28, 32, 0.13)",
      subtleBg: activeTheme.isDark
        ? "rgba(255, 255, 255, 0.07)"
        : "rgba(38, 28, 32, 0.055)",
      subtleBorder: activeTheme.isDark
        ? "rgba(255, 255, 255, 0.13)"
        : "rgba(38, 28, 32, 0.11)",
      rootBackground: isStillWallpaperActive
        ? "#0b090c"
        : activeTheme.bgGradient,
    };
  }, [
    isLiveWallpaperActive,
    isStillWallpaperActive,
    activeStillAdaptivePalette,
    activeTheme,
  ]);
  const taskSurface = useMemo<TaskSurfaceTheme>(
    () => ({
      isGlass: activeSurface.isGlass,
      isDark: activeSurface.isDark,
      accentHex: activeSurface.accentHex,
      textColor: activeSurface.textColor,
      mutedColor: activeSurface.mutedColor,
      cardStyle: activeSurface.cardStyle,
      inputBoxBg: activeSurface.inputBoxBg,
      inputBoxBorder: activeSurface.inputBoxBorder,
      subtleBg: activeSurface.subtleBg,
      subtleBorder: activeSurface.subtleBorder,
    }),
    [activeSurface],
  );
  const progressRatio = useMemo(() => {
    const total = Math.max(1, totalModeSeconds);
    return Math.min(1, Math.max(0, (total - secondsLeft) / total));
  }, [totalModeSeconds, secondsLeft]);

  const formattedTimerDisplay = formatTimerDigits(secondsLeft);
  const isLongTimerDisplay = formattedTimerDisplay.length > 5;

  const timerFontFamily =
    fontStyle === "serif"
      ? "'Georgia', 'Cambria', 'Times New Roman', serif"
      : fontStyle === "mono"
        ? "'JetBrains Mono', 'Fira Code', monospace"
        : "'Inter', system-ui, sans-serif";

  const radius = 148;
  const center = 170;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - progressRatio * circumference;

  const blurOverscanPx = bgBlurPx > 0 ? bgBlurPx * 2 + 12 : 0;


  const uiVisibilityClass = hideTimerCompletely
    ? "opacity-0 pointer-events-none"
    : isEffectivelyIdle && idleDisplayMode === "hide"
      ? "opacity-0 pointer-events-none"
      : isEffectivelyIdle && idleDisplayMode === "fade"
        ? "opacity-20 hover:opacity-100"
        : "opacity-100";

  const renderToggle = (
    checked: boolean,
    onToggle: () => void,
    label: string,
  ) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      style={
        checked
          ? { backgroundColor: activeSurface.accentHex }
          : {
              backgroundColor: activeSurface.isDark
                ? "rgba(255,255,255,0.16)"
                : "rgba(38,28,32,0.18)",
            }
      }
      className="w-11 h-6 rounded-full relative transition-colors duration-200 cursor-pointer shrink-0"
    >
      <span
        className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow-xs transition-all duration-200 ${
          checked ? "left-6" : "left-1"
        }`}
      />
    </button>
  );

  return (
    <div
      id="moonday-pomo-root"
      style={
        {
          background: activeSurface.rootBackground,
          color: activeSurface.textColor,
          "--pomo-text": activeSurface.textColor,
          "--pomo-muted": activeSurface.mutedColor,
        } as React.CSSProperties
      }
      className="fixed inset-0 z-[60] w-screen h-screen overflow-y-auto overflow-x-hidden select-none transition-colors duration-700 flex flex-col justify-between pomo-scroll"
    >
      {/* BACKGROUND LAYER: OVERSCANNED BLUR WRAPPER PREVENTS EDGE VIGNETTE BLEED */}

      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div
          style={{
            position: "absolute",
            top: -blurOverscanPx,
            right: -blurOverscanPx,
            bottom: -blurOverscanPx,
            left: -blurOverscanPx,
            filter: bgBlurPx > 0 ? `blur(${bgBlurPx}px)` : undefined,
            willChange: bgBlurPx > 0 ? "filter" : undefined,
          }}
        >
          {customBgUrl ? (
            customBgType === "video" ? (
              <video
                ref={bgVideoRef}
                src={customBgUrl}
                autoPlay={shouldPlayLiveVideo}
                loop
                muted
                playsInline
                preload="auto"
                onLoadedData={(e) => {
                  const vid = e.currentTarget;
                  if (shouldPlayLiveVideo && !document.hidden) {
                    vid.play().catch(() => {});
                  } else {
                    vid.pause();
                  }
                }}
                className="w-full h-full object-cover"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={customBgUrl}
                alt="Custom sanctuary background"
                onLoad={(e) => {
                  const palette = extractPaletteFromImageElement(
                    e.currentTarget,
                  );
                  if (palette) setStillAdaptivePalette(palette);
                }}
                className="w-full h-full object-cover"
              />
            )
          ) : (
            <>
              <IllustratedBackdrop theme={activeTheme} />

              {activeHostedWallpaper &&
                resolvedWallpaperUrl &&
                (activeHostedWallpaper.type === "video" ? (
                  <video
                    key={activeHostedWallpaper.id}
                    ref={bgVideoRef}
                    src={resolvedWallpaperUrl}
                    autoPlay={shouldPlayLiveVideo}
                    loop
                    muted
                    playsInline
                    preload="auto"
                    onLoadedData={(e) => {
                      setLoadedWallpaperUrl(resolvedWallpaperUrl);
                      const vid = e.currentTarget;
                      if (shouldPlayLiveVideo && !document.hidden) {
                        vid.play().catch(() => {});
                      } else {
                        vid.pause();
                      }
                    }}
                    onError={() => {
                      const now = Date.now();
                      // Allow refreshing expired signed URLs during long sessions (max once per 15s)
                      if (now - lastWallpaperRetryRef.current > 15_000) {
                        lastWallpaperRetryRef.current = now;
                        resolveDirectMediaAsset(
                          activeHostedWallpaper.mediaKey,
                          true,
                        ).then((fresh) => {
                          setResolvedWallpaperAsset({ id: activeHostedWallpaper.id, url: fresh.url });
                        });
                      } else {
                        setLoadedWallpaperUrl(null);
                      }
                    }}
                    className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ${
                      hostedBgReady ? "opacity-100" : "opacity-0"
                    }`}
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={activeHostedWallpaper.id}
                    src={resolvedWallpaperUrl}
                    alt={activeHostedWallpaper.label}
                    onLoad={() => setLoadedWallpaperUrl(resolvedWallpaperUrl)}
                    onError={() => {
                      const now = Date.now();
                      if (now - lastWallpaperRetryRef.current > 15_000) {
                        lastWallpaperRetryRef.current = now;
                        resolveDirectMediaAsset(
                          activeHostedWallpaper.mediaKey,
                          true,
                        ).then((fresh) => {
                          setResolvedWallpaperAsset({ id: activeHostedWallpaper.id, url: fresh.url });
                        });
                      } else {
                        setLoadedWallpaperUrl(null);
                      }
                    }}
                    className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ${
                      hostedBgReady ? "opacity-100" : "opacity-0"
                    }`}
                  />
                ))}
            </>
          )}
        </div>

        <div
          className="absolute inset-0 transition-opacity duration-300"
          style={{
            backgroundColor: activeSurface.isDark ? "#090708" : "#1c1618",
            opacity: bgDimPct / 100,
          }}
        />
      </div>

      <input
        ref={txtInputRef}
        type="file"
        accept=".txt,text/plain"
        onChange={handleTxtTodoUpload}
        className="hidden"
      />
      <input
        ref={bgInputRef}
        type="file"
        accept="image/*,video/*"
        onChange={handleBgUpload}
        className="hidden"
      />
      <input
        ref={ambientInputRef}
        type="file"
        accept="audio/*"
        onChange={handleAmbientAudioUpload}
        className="hidden"
      />
      <input
        ref={chimeInputRef}
        type="file"
        accept="audio/*"
        onChange={handleChimeAudioUpload}
        className="hidden"
      />

      {liveToast && (
        <div
          style={{
            ...activeSurface.cardStyle,
            border: `1.5px solid ${activeSurface.accentHex}`,
          }}
          className="fixed top-20 left-1/2 -translate-x-1/2 z-[75] w-full max-w-[400px] rounded-3xl p-4 animate-in slide-in-from-top-5 duration-300"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Bell
                className="w-4 h-4 shrink-0"
                style={{ color: activeSurface.accentHex }}
              />
              <div>
                <h4 className="text-[13.5px] font-bold leading-snug">
                  {liveToast.title}
                </h4>
                <p
                  className="text-[12px] mt-0.5 leading-relaxed"
                  style={{ color: activeSurface.mutedColor }}
                >
                  {liveToast.body}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveToast(null)}
              aria-label="Dismiss notification"
              className="opacity-60 hover:opacity-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* TOP BAR */}
      
      <div
        className={`relative z-20 shrink-0 w-full px-6 sm:px-10 pt-6 flex items-start justify-between transition-opacity duration-500 ${uiVisibilityClass}`}
      >
        <Link
          href="/"
          style={activeSurface.pillStyle}
          className="pomo-liquid-pill relative overflow-hidden inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-[12px] font-semibold opacity-90 hover:opacity-100 transition-[opacity,transform] active:scale-[0.98]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Sanctuary</span>
        </Link>

        <LiveClockBadge
          use24HourClock={use24HourClock}
          showClockSeconds={showClockSeconds}
          showClockDate={showClockDate}
          timerFontFamily={timerFontFamily}
          accentHex={activeSurface.accentHex}
          mutedColor={activeSurface.mutedColor}
          isGlass={activeSurface.isGlass}
          isDark={activeSurface.isDark}
          surfaceStyle={activeSurface.pillStyle}
          onMidnightRollover={handleMidnightRollover}
        />
      </div>

      {/* CENTER TIMER & TASKS */}
      <div
        className={`relative z-20 flex-1 flex flex-col items-center justify-center px-4 py-4 pb-24 max-w-[520px] w-full mx-auto space-y-6 transition-opacity duration-500 ${uiVisibilityClass}`}
      >
        <div
          style={activeSurface.cardStyle}
          className={`w-full shrink-0 rounded-[44px] px-6 py-8 sm:px-10 sm:py-9 flex flex-col items-center text-center relative overflow-hidden ${activeSurface.isGlass ? "pomo-liquid-card" : ""}`}
        >
          {/* Mode Selector Pill */}
          <div
            style={{
              backgroundColor: activeSurface.subtleBg,
              borderColor: activeSurface.subtleBorder,
            }}
            className="relative z-10 inline-flex items-center p-1 rounded-full border mb-5"
          >
            {(
              [
                { id: "focus", label: "Focus" },
                { id: "shortBreak", label: "Short Break" },
                { id: "longBreak", label: "Long Break" },
              ] as const
            ).map((tab) => {
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    if (isRunning && strictFocusLock && mode === "focus") {
                      showStrictLockToast();
                      return;
                    }
                    switchMode(tab.id, false);
                  }}
                  style={
                    active
                      ? {
                          backgroundColor: activeSurface.accentHex,
                          color: "#ffffff",
                          boxShadow: "0 4px 14px rgba(0, 0, 0, 0.22)",
                        }
                      : { color: activeSurface.mutedColor }
                  }
                  className="px-4 py-1.5 rounded-full text-[11.5px] font-bold tracking-wide whitespace-nowrap transition-[background-color,color] duration-200 cursor-pointer"
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          {/* Active Focus Task — Full Non-Cropping Typography */}
          {activeTaskObj && (
            <div
              style={{
                color: activeSurface.textColor,
                backgroundColor: activeSurface.subtleBg,
                borderColor: activeSurface.subtleBorder,
              }}
              className="relative z-10 inline-flex items-start gap-2 px-4 py-2 rounded-[20px] border text-[12.5px] sm:text-[13px] font-medium leading-[1.48] tracking-[-0.005em] w-fit max-w-full sm:max-w-[420px] max-h-[108px] overflow-y-auto mb-2.5 text-left pomo-scroll"
            >
              <Target
                className="w-3.5 h-3.5 shrink-0 mt-[3px]"
                style={{ color: activeSurface.accentHex }}
              />
              <span className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] opacity-95">
                {activeTaskObj.text}
              </span>
            </div>
          )}
          {visualStyle === "ring" ? (
            <div className="relative z-10 w-[280px] h-[280px] sm:w-[310px] sm:h-[310px] flex items-center justify-center my-1">
              <svg className="w-full h-full" viewBox="0 0 340 340">
                <circle
                  cx={center}
                  cy={center}
                  r={radius + 14}
                  stroke="currentColor"
                  strokeOpacity={activeSurface.isDark ? "0.14" : "0.12"}
                  strokeWidth="1"
                  strokeDasharray="3 6"
                  fill="none"
                />
                <circle
                  cx={center}
                  cy={center}
                  r={radius}
                  stroke="currentColor"
                  strokeOpacity={activeSurface.isDark ? "0.18" : "0.14"}
                  strokeWidth="5"
                  fill="none"
                />
                <circle
                  cx={center}
                  cy={center}
                  r={radius}
                  stroke={activeSurface.accentHex}
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  transform={`rotate(-90 ${center} ${center})`}
                  className={
                    progressRatio > 0
                      ? "transition-[stroke-dashoffset] duration-500 ease-linear"
                      : ""
                  }
                />
                <g
                  style={{
                    transform: `rotate(${progressRatio * 360}deg)`,
                    transformOrigin: `${center}px ${center}px`,
                    willChange: "transform",
                  }}
                  className={
                    progressRatio > 0
                      ? "transition-transform duration-500 ease-linear"
                      : ""
                  }
                >
                  <circle
                    cx={center}
                    cy={center - radius}
                    r="6.5"
                    fill={activeSurface.accentHex}
                  />
                  <circle
                    cx={center}
                    cy={center - radius}
                    r="3"
                    fill="#ffffff"
                  />
                </g>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center px-6">
                <span
                  style={{ color: activeSurface.accentHex }}
                  className="text-[10px] font-extrabold uppercase tracking-[0.22em] mb-1.5"
                >
                  {mode === "focus"
                    ? isRunning
                      ? "Deep Focus Flow"
                      : "Ready to Begin"
                    : breathGuideOnBreak
                      ? "Inhale 4s • Exhale 6s"
                      : "Rest & Recharge"}
                </span>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={openCustomTimerModal}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openCustomTimerModal();
                    }
                  }}
                  title="Click to set custom timer"
                  aria-label={`Timer ${formattedTimerDisplay}. Click to set custom duration.`}
                  style={{
                    fontFamily: timerFontFamily,
                    fontSize: isLongTimerDisplay
                      ? "clamp(44px, 5vw, 54px)"
                      : "clamp(64px, 6.5vw, 74px)",
                    lineHeight: 1,
                    letterSpacing: "-0.02em",
                    color: activeSurface.textColor,
                    textShadow: activeSurface.isDark
                      ? "0 2px 18px rgba(0, 0, 0, 0.38)"
                      : undefined,
                  }}
                  className="font-normal tabular-nums cursor-pointer hover:opacity-85 transition-opacity"
                >
                  {formattedTimerDisplay}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-1.5 mt-4 max-w-[190px]">
                  {Array.from({ length: Math.min(16, dailyGoal) }).map(
                    (_, i) => {
                      const done = i < completedSessionsToday;
                      return (
                        <span
                          key={i}
                          style={
                            done
                              ? { backgroundColor: activeSurface.accentHex }
                              : undefined
                          }
                          className={`w-2 h-2 rounded-full transition-transform ${
                            done ? "scale-110 shadow-xs" : "bg-current/20"
                          }`}
                        />
                      );
                    },
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="relative z-10 py-6 w-full space-y-4">
              <span
                style={{ color: activeSurface.accentHex }}
                className="text-[10px] font-extrabold uppercase tracking-[0.22em] block"
              >
                {mode === "focus"
                  ? `Session ${completedSessionsToday + 1} of ${dailyGoal}`
                  : breathGuideOnBreak
                    ? "Breathe Slowly • Inhale 4s, Exhale 6s"
                    : "Restorative Break"}
              </span>
              <div
                  role="button"
                  tabIndex={0}
                  onClick={openCustomTimerModal}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openCustomTimerModal();
                    }
                  }}
                  title="Click to set custom timer"
                  aria-label={`Timer ${formattedTimerDisplay}. Click to set custom duration.`}
                  style={{
                    fontFamily: timerFontFamily,
                  fontSize: isLongTimerDisplay
                    ? "clamp(58px, 6.5vw, 74px)"
                    : "clamp(78px, 8vw, 92px)",
                  lineHeight: 1,
                  letterSpacing: "-0.02em",
                  color: activeSurface.textColor,
                  textShadow: activeSurface.isDark
                    ? "0 2px 18px rgba(0, 0, 0, 0.38)"
                    : undefined,
                }}
                  className="font-normal tabular-nums cursor-pointer hover:opacity-85 transition-opacity"
                >
                  {formattedTimerDisplay}
                </div>
              {visualStyle === "bar" && (
                <div className="w-full max-w-[300px] mx-auto h-1.5 rounded-full bg-current/15 overflow-hidden">
                  <div
                    className="h-full transition-[width] duration-500 rounded-full"
                    style={{
                      width: `${progressRatio * 100}%`,
                      backgroundColor: activeSurface.accentHex,
                    }}
                  />
                </div>
              )}
            </div>
          )}
          {/* Control Dock with -5m and +5m */}
          <div
            style={{
              backgroundColor: activeSurface.subtleBg,
              borderColor: activeSurface.subtleBorder,
            }}
            className="relative z-10 inline-flex items-center gap-1.5 sm:gap-2 p-1.5 rounded-full border mt-3"
          >
            <button
              type="button"
              onClick={handleResetTimer}
              title="Reset Timer (R)"
              className="w-10 h-10 rounded-full hover:bg-current/10 flex items-center justify-center opacity-85 hover:opacity-100 cursor-pointer transition-[background-color,opacity]"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={secondsLeft <= 60}
              onClick={() => handleAdjustMinutes(-5)}
              title="Subtract 5 Minutes"
              className="px-2.5 h-10 rounded-full hover:bg-current/10 text-[11px] font-bold opacity-85 hover:opacity-100 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer disabled:cursor-not-allowed transition-[background-color,opacity] tabular-nums"
            >
              -5m
            </button>
            <button
              type="button"
              onClick={handleToggleStart}
              style={{
                backgroundColor: activeSurface.accentHex,
                color: "#ffffff",
                boxShadow: "0 6px 18px -4px rgba(0, 0, 0, 0.3)",
              }}
              className="px-7 py-3 rounded-full text-[13.5px] font-bold tracking-wide flex items-center gap-2 hover:brightness-105 active:scale-[0.98] cursor-pointer transition-[filter,transform] whitespace-nowrap"
            >
              {isRunning ? (
                <>
                  <Pause className="w-4 h-4" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>
                    {mode === "focus" ? "Start Focus" : "Start Break"}
                  </span>
                </>
              )}
            </button>
            <button
              type="button"
              disabled={secondsLeft >= 360 * 60}
              onClick={() => handleAdjustMinutes(5)}
              title="Add 5 Minutes"
              className="px-2.5 h-10 rounded-full hover:bg-current/10 text-[11px] font-bold opacity-85 hover:opacity-100 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer disabled:cursor-not-allowed transition-[background-color,opacity] tabular-nums"
            >
              +5m
            </button>
            <button
              type="button"
              onClick={handleSkipPhase}
              title="Skip to Next Phase"
              className="w-10 h-10 rounded-full hover:bg-current/10 flex items-center justify-center opacity-85 hover:opacity-100 cursor-pointer transition-[background-color,opacity]"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>
        </div>
        {/* MEMOIZED HIGH-SPEED FOCUS TASKS CARD */}
        <FocusTasksCard
          todos={todos}
          activeTaskId={activeTaskObj?.id ?? null}
          taskSyncState={taskSyncState}
          showEstPomodoros={showEstPomodoros}
          surface={taskSurface}
          onAddTodo={handleAddTodo}
          onToggleTodo={toggleTodoCompleted}
          onPinTodo={handlePinTodo}
          onDeleteTodo={deleteTodo}
          onClearCompleted={handleClearCompletedTodos}
          onImportClick={handleOpenTxtImport}
        />
      </div>
      {/* LOWER-RIGHT FLOATING VISIBILITY & SETTINGS DOCK */}

      <div
        className={`fixed bottom-5 right-5 z-40 flex items-center gap-2 transition-opacity duration-500 ${
          hideTimerCompletely
            ? "opacity-50 hover:opacity-100"
            : isEffectivelyIdle
              ? "opacity-25 hover:opacity-100"
              : "opacity-100"
        }`}
      >
        {hideTimerCompletely ? (
          <button
            type="button"
            onClick={() => setHideTimerCompletely(false)}
            style={activeSurface.pillStyle}
            title="Show Timer & Tasks (H / Esc)"
            className="pomo-liquid-pill relative overflow-hidden h-11 px-4 rounded-2xl flex items-center gap-2 text-[12px] font-bold hover:brightness-110 cursor-pointer transition-[filter,transform] active:scale-[0.98]"
          >
            <Eye className="w-4 h-4" />
            <span>Show Timer</span>
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() =>
                setIdleDisplayMode((m) => (m === "fade" ? "off" : "fade"))
              }
              style={
                idleDisplayMode === "fade"
                  ? {
                      ...activeSurface.pillStyle,
                      background: activeSurface.accentHex,
                      color: "#ffffff",
                      border: `1px solid ${activeSurface.accentHex}`,
                    }
                  : activeSurface.pillStyle
              }
              title={
                idleDisplayMode === "fade"
                  ? "Fade Timer on Idle: ON"
                  : "Fade Timer When Page Is Idle"
              }
              aria-pressed={idleDisplayMode === "fade"}
              className="pomo-liquid-pill relative overflow-hidden h-11 px-3 rounded-2xl flex items-center gap-1.5 text-[11.5px] font-bold hover:brightness-110 cursor-pointer transition-[filter,transform] active:scale-[0.98]"
            >
              <Sun className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Fade Idle</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setIdleDisplayMode((m) => (m === "hide" ? "off" : "hide"))
              }
              style={
                idleDisplayMode === "hide"
                  ? {
                      ...activeSurface.pillStyle,
                      background: activeSurface.accentHex,
                      color: "#ffffff",
                      border: `1px solid ${activeSurface.accentHex}`,
                    }
                  : activeSurface.pillStyle
              }
              title={
                idleDisplayMode === "hide"
                  ? "Hide Timer on Idle: ON (reappears on activity)"
                  : "Hide Timer When Idle & Reappear When Active"
              }
              aria-pressed={idleDisplayMode === "hide"}
              className="pomo-liquid-pill relative overflow-hidden h-11 px-3 rounded-2xl flex items-center gap-1.5 text-[11.5px] font-bold hover:brightness-110 cursor-pointer transition-[filter,transform] active:scale-[0.98]"
            >
              <EyeOff className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Hide Idle</span>
            </button>

            <button
              type="button"
              onClick={() => setHideTimerCompletely(true)}
              style={activeSurface.pillStyle}
              title="Hide Timer Completely — Show Wallpaper Only (H)"
              className="pomo-liquid-pill relative overflow-hidden h-11 px-3 rounded-2xl flex items-center gap-1.5 text-[11.5px] font-bold hover:brightness-110 cursor-pointer transition-[filter,transform] active:scale-[0.98]"
            >
              <Monitor className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Wallpaper</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          style={activeSurface.pillStyle}
          title="Open Sanctuary Settings (S)"
          className="pomo-liquid-pill relative overflow-hidden w-11 h-11 rounded-2xl flex items-center justify-center hover:brightness-110 cursor-pointer transition-[filter,transform] active:scale-[0.98]"
        >
          <Settings className="w-5 h-5" />
        </button>
      </div>

      {/* CUSTOM TIMER MODAL (CLICK TIMER DIGITS TO OPEN) */}
      {customTimerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Custom Timer Duration"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCustomTimerOpen(false);
          }}
          className="fixed inset-0 z-[70] bg-black/45 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div
            style={{
              backgroundColor: activeSurface.modalBg,
              color: activeSurface.textColor,
              backdropFilter: "blur(28px) saturate(165%)",
              WebkitBackdropFilter: "blur(28px) saturate(165%)",
              border: activeSurface.isDark
                ? "1px solid rgba(255, 255, 255, 0.18)"
                : "1px solid rgba(38, 28, 32, 0.15)",
              boxShadow:
                "0 26px 70px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.22)",
            }}
            className="w-full max-w-[350px] rounded-[30px] p-5 space-y-4 animate-in zoom-in-95 duration-150"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span
                  style={{ color: activeSurface.accentHex }}
                  className="text-[10px] font-extrabold uppercase tracking-[0.2em] block"
                >
                  Custom Timer
                </span>
                <h3 className="text-[16px] font-bold mt-0.5">
                  Set{" "}
                  {mode === "focus"
                    ? "Focus"
                    : mode === "shortBreak"
                      ? "Short Break"
                      : "Long Break"}{" "}
                  Duration
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCustomTimerOpen(false)}
                aria-label="Close custom timer"
                className="w-8 h-8 rounded-full bg-current/5 hover:bg-current/10 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {QUICK_CUSTOM_MINUTES.map((mins) => {
                const isSelected =
                  Number(customMinsInput) === mins &&
                  Number(customSecsInput) === 0;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => applyCustomTimerDuration(mins, 0, false)}
                    style={
                      isSelected
                        ? {
                            backgroundColor: activeSurface.accentHex,
                            borderColor: activeSurface.accentHex,
                            color: "#ffffff",
                          }
                        : {
                            backgroundColor: activeSurface.subtleBg,
                            borderColor: activeSurface.subtleBorder,
                          }
                    }
                    className="py-1.5 rounded-xl border text-[12px] font-bold tabular-nums hover:brightness-110 cursor-pointer transition-[background-color,filter]"
                  >
                    {mins}m
                  </button>
                );
              })}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                applyCustomTimerDuration(
                  Number(customMinsInput),
                  Number(customSecsInput),
                  false,
                );
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-2 gap-2.5">
                <label
                  style={{
                    backgroundColor: activeSurface.inputBoxBg,
                    borderColor: activeSurface.inputBoxBorder,
                  }}
                  className="flex flex-col px-3.5 py-2 rounded-2xl border"
                >
                  <span
                    style={{ color: activeSurface.mutedColor }}
                    className="text-[10px] font-bold uppercase tracking-wider"
                  >
                    Minutes (0–360)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={360}
                    autoFocus
                    inputMode="numeric"
                    value={customMinsInput}
                    onChange={(e) => setCustomMinsInput(e.target.value)}
                    className="bg-transparent border-0 outline-none text-[20px] font-bold tabular-nums mt-0.5 w-full"
                    style={{ color: activeSurface.textColor }}
                  />
                </label>
                <label
                  style={{
                    backgroundColor: activeSurface.inputBoxBg,
                    borderColor: activeSurface.inputBoxBorder,
                  }}
                  className="flex flex-col px-3.5 py-2 rounded-2xl border"
                >
                  <span
                    style={{ color: activeSurface.mutedColor }}
                    className="text-[10px] font-bold uppercase tracking-wider"
                  >
                    Seconds (0–59)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={59}
                    inputMode="numeric"
                    value={customSecsInput}
                    onChange={(e) => setCustomSecsInput(e.target.value)}
                    className="bg-transparent border-0 outline-none text-[20px] font-bold tabular-nums mt-0.5 w-full"
                    style={{ color: activeSurface.textColor }}
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <button
                  type="submit"
                  style={{
                    backgroundColor: activeSurface.subtleBg,
                    borderColor: activeSurface.subtleBorder,
                  }}
                  className="py-2.5 rounded-xl border text-[12.5px] font-bold hover:brightness-110 cursor-pointer transition-[filter]"
                >
                  Set Timer
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyCustomTimerDuration(
                      Number(customMinsInput),
                      Number(customSecsInput),
                      true,
                    )
                  }
                  style={{
                    backgroundColor: activeSurface.accentHex,
                    color: "#ffffff",
                  }}
                  className="py-2.5 rounded-xl text-[12.5px] font-bold flex items-center justify-center gap-1.5 shadow-sm hover:brightness-105 cursor-pointer transition-[filter]"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Set &amp; Start</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* SETTINGS MODAL */}

      {settingsOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) closeSettings();
          }}
          className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200"
        >
          <div
            style={{
              backgroundColor: activeSurface.modalBg,
              color: activeSurface.textColor,
              backdropFilter: "blur(32px) saturate(160%)",
              WebkitBackdropFilter: "blur(32px) saturate(160%)",
              border: activeSurface.isDark
                ? "1px solid rgba(255, 255, 255, 0.2)"
                : "1px solid rgba(38, 28, 32, 0.16)",
              boxShadow:
                "0 28px 80px rgba(0, 0, 0, 0.4), inset 0 1px 1px rgba(255, 255, 255, 0.22)",
            }}
            className="w-full max-w-[880px] h-[600px] max-h-[88vh] rounded-[36px] flex flex-col md:flex-row overflow-hidden"
          >
            {/* SIDEBAR */}

            <div className="w-full md:w-[240px] border-b md:border-b-0 md:border-r border-current/10 p-5 flex flex-col justify-between bg-current/[0.02] shrink-0">
              <div className="space-y-5">
                <div className="px-2">
                  <span
                    style={{ color: activeSurface.accentHex }}
                    className="text-[10px] font-extrabold uppercase tracking-[0.2em] block"
                  >
                    Sanctuary Studio
                  </span>
                  <h3
                    style={{ fontFamily: timerFontFamily }}
                    className="text-[20px] font-normal tracking-tight mt-0.5"
                  >
                    Preferences
                  </h3>
                </div>

                <div className="flex md:flex-col gap-1 overflow-x-auto md:overflow-visible pb-1 md:pb-0">
                  {(
                    [
                      { id: "pacing", label: "Focus & Pacing", icon: Sliders },
                      {
                        id: "scenes",
                        label: "Scenes & Wallpaper",
                        icon: Palette,
                      },
                      { id: "dial", label: "Dial & Clock Style", icon: Clock },
                      {
                        id: "ambient",
                        label: "Ambient Soundscapes",
                        icon: Headphones,
                      },
                      { id: "chimes", label: "Chimes & Web Push", icon: Bell },
                      {
                        id: "zen",
                        label: "Tasks, Zen & Stats",
                        icon: Sparkles,
                      },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = settingsSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSettingsSection(item.id)}
                        style={
                          active
                            ? {
                                backgroundColor: activeSurface.accentHex,
                                color: "#ffffff",
                              }
                            : undefined
                        }
                        className={`px-3.5 py-2.5 rounded-2xl text-[12.5px] font-bold flex items-center gap-3 text-left transition-all cursor-pointer shrink-0 ${
                          active
                            ? "shadow-xs"
                            : "opacity-75 hover:opacity-100 hover:bg-current/5"
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="hidden md:flex items-center justify-between px-2 pt-4 border-t border-current/10 text-[11px] opacity-65">
                <span>Studio Controls</span>
                <span>Auto-Saved</span>
              </div>
            </div>

            {/* CONTENT */}
            
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
              <div className="px-7 py-5 border-b border-current/10 flex items-center justify-between shrink-0">
                <div>
                  <h4 className="text-[16px] font-bold">
                    {settingsSection === "pacing" &&
                      "Focus Durations & Workflow Presets"}
                    {settingsSection === "scenes" &&
                      "Live Wallpapers, Still Scenes & Themes"}
                    {settingsSection === "dial" &&
                      "Timer Dial, Typography & Top-Right Clock"}
                    {settingsSection === "ambient" &&
                      "Studio Ambient Tracks & Soundscapes"}
                    {settingsSection === "chimes" &&
                      "Soft Notification Chimes & Background Push"}
                    {settingsSection === "zen" &&
                      "Task Queue (.txt), Zen Rules & Daily Stats"}
                  </h4>
                  <p
                    style={{ color: activeSurface.mutedColor }}
                    className="text-[12px]"
                  >
                    {settingsSection === "pacing" &&
                      "Customize your intervals or choose a 1-click workflow rhythm."}
                    {settingsSection === "scenes" &&
                      "Live wallpapers use Apple Liquid Glass; light themes use low-glare matte tones."}
                    {settingsSection === "dial" &&
                      "Tailor the center timer dial and top-right live clock."}
                    {settingsSection === "ambient" &&
                      "Stream your 4 private studio tracks, procedural audio, or upload your own."}
                    {settingsSection === "chimes" &&
                      "Configure gentle completion chimes and completion push alerts."}
                    {settingsSection === "zen" &&
                      "Control idle fade/hide, server-synced tasks, focus lock, and daily stats."}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeSettings}
                  aria-label="Close settings"
                  className="w-8 h-8 rounded-full bg-current/5 hover:bg-current/10 flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-7 py-6 space-y-6 text-[13px]">
                {settingsSection === "pacing" && (
                  <div className="space-y-6">
                    <div>
                      <span className="text-[11px] font-extrabold uppercase tracking-wider opacity-65 block mb-3">
                        Workflow Presets
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {WORKFLOW_PRESETS.map((p) => {
                          const selected = activePresetId === p.id;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                if (
                                  isRunning &&
                                  strictFocusLock &&
                                  mode === "focus"
                                ) {
                                  showStrictLockToast();
                                  return;
                                }
                                setActivePresetId(p.id);
                                setCyclePhaseSync(false);
                                setFocusMins(p.focus);
                                setShortBreakMins(p.short);
                                setLongBreakMins(p.long);
                                setExtraSecondsAdded(0);
                                setSecondsLeft(p.focus * 60);
                                lastTickSecondRef.current = p.focus * 60;
                                endTimeRef.current = null;
                                setMode("focus");
                                setIsRunning(false);
                              }}
                              style={
                                selected
                                  ? {
                                      borderColor: activeSurface.accentHex,
                                      backgroundColor: `${activeSurface.accentHex}18`,
                                    }
                                  : undefined
                              }
                              className="p-3.5 rounded-2xl border border-current/10 text-left flex items-center justify-between cursor-pointer hover:bg-current/[0.03] transition-all"
                            >
                              <div>
                                <div className="font-bold text-[13px]">
                                  {p.name}
                                </div>
                                <div className="text-[11px] opacity-65">
                                  {p.desc}
                                </div>
                              </div>
                              <span
                                style={{ color: activeSurface.accentHex }}
                                className="text-[11.5px] font-extrabold tabular-nums shrink-0 ml-2"
                              >
                                {p.focus}/{p.short}/{p.long}m
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="divide-y divide-current/10 border-t border-b border-current/10">
                      {[
                        {
                          label: "Focus Session Duration",
                          desc: "Minutes per primary Pomodoro focus block",
                          val: focusMins,
                          min: 1,
                          max: 360,
                          step: 5,
                          onChange: (v: number) => {
                            setActivePresetId("custom");
                            setFocusMins(v);
                            if (mode === "focus" && !isRunning) {
                              setExtraSecondsAdded(0);
                              setSecondsLeft(v * 60);
                            }
                          },
                        },
                        {
                          label: "Short Break Duration",
                          desc: "Breathing & recovery pause between blocks",
                          val: shortBreakMins,
                          min: 1,
                          max: 60,
                          step: 1,
                          onChange: (v: number) => {
                            setActivePresetId("custom");
                            setShortBreakMins(v);
                            if (mode === "shortBreak" && !isRunning) {
                              setExtraSecondsAdded(0);
                              setSecondsLeft(v * 60);
                            }
                          },
                        },
                        {
                          label: "Long Break Duration",
                          desc: "Extended recharge after completing a cycle",
                          val: longBreakMins,
                          min: 1,
                          max: 120,
                          step: 5,
                          onChange: (v: number) => {
                            setActivePresetId("custom");
                            setLongBreakMins(v);
                            if (mode === "longBreak" && !isRunning) {
                              setExtraSecondsAdded(0);
                              setSecondsLeft(v * 60);
                            }
                          },
                        },
                        {
                          label: "Long Break Interval",
                          desc: "Number of focus blocks before a long break",
                          val: longBreakInterval,
                          min: 2,
                          max: 10,
                          step: 1,
                          onChange: (v: number) => setLongBreakInterval(v),
                        },
                        {
                          label: "Daily Focus Goal",
                          desc: "Target sessions displayed as pearls on the dial",
                          val: dailyGoal,
                          min: 1,
                          max: 16,
                          step: 1,
                          onChange: (v: number) => setDailyGoal(v),
                        },
                      ].map((row) => (
                        <div
                          key={row.label}
                          className="py-3.5 flex items-center justify-between gap-4"
                        >
                          <div>
                            <div className="font-bold">{row.label}</div>
                            <div className="text-[11.5px] opacity-65">
                              {row.desc}
                            </div>
                          </div>

                          <div className="inline-flex items-center gap-2 p-1 rounded-xl bg-current/[0.05] border border-current/10">
                            <button
                              type="button"
                              onClick={() =>
                                row.onChange(
                                  Math.max(row.min, row.val - row.step),
                                )
                              }
                              aria-label={`Decrease ${row.label}`}
                              className="w-7 h-7 rounded-lg hover:bg-current/10 flex items-center justify-center cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <input
                              type="number"
                              min={row.min}
                              max={row.max}
                              aria-label={row.label}
                              value={row.val}
                              onChange={(e) => {
                                const parsed = Number(e.target.value);
                                if (Number.isFinite(parsed) && parsed >= row.min) {
                                  row.onChange(
                                    Math.min(row.max, Math.floor(parsed)),
                                  );
                                }
                              }}
                              className="w-12 bg-transparent border-0 outline-none text-center font-bold tabular-nums"
                              style={{ color: activeSurface.textColor }}
                            />
                            <button
                              type="button"
                              onClick={() =>
                                row.onChange(
                                  Math.min(row.max, row.val + row.step),
                                )
                              }
                              aria-label={`Increase ${row.label}`}
                              className="w-7 h-7 rounded-lg hover:bg-current/10 flex items-center justify-center cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="font-bold">
                            Auto-Start Recovery Breaks
                          </div>
                          <div className="text-[11.5px] opacity-65">
                            Begin break countdown automatically when focus ends
                          </div>
                        </div>
                        {renderToggle(
                          autoStartBreaks,
                          () => setAutoStartBreaks((v) => !v),
                          "Auto-start breaks",
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="font-bold">
                            Auto-Start Next Focus Block
                          </div>
                          <div className="text-[11.5px] opacity-65">
                            Flow continuously into the next focus block after a
                            break
                          </div>
                        </div>
                        {renderToggle(
                          autoStartFocus,
                          () => setAutoStartFocus((v) => !v),
                          "Auto-start focus",
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="font-bold">
                            Cycle-Phase Smart Pacing (20m / 7m)
                          </div>
                          <div className="text-[11.5px] opacity-65">
                            Adapts intervals for low-energy menstrual &amp; late
                            luteal days
                          </div>
                        </div>
                        {renderToggle(
                          cyclePhaseSync,
                          () => {
                            const next = !cyclePhaseSync;
                            setCyclePhaseSync(next);
                            if (next) {
                              setActivePresetId("custom");
                              setFocusMins(20);
                              setShortBreakMins(7);
                              if (!isRunning) {
                                if (mode === "focus") {
                                  setExtraSecondsAdded(0);
                                  setSecondsLeft(20 * 60);
                                } else if (mode === "shortBreak") {
                                  setExtraSecondsAdded(0);
                                  setSecondsLeft(7 * 60);
                                }
                              }
                            }
                          },
                          "Cycle-phase smart pacing",
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {settingsSection === "scenes" && (
                  <div className="space-y-6">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider opacity-65">
                          Studio Live &amp; Still Wallpapers (3)
                        </span>
                        {hostedWallpaperId !== "none" && !customBgUrl && (
                          <button
                            type="button"
                            onClick={() => setHostedWallpaperId("none")}
                            className="text-[11px] font-bold underline opacity-75 hover:opacity-100 cursor-pointer"
                          >
                            Use Illustrated Scene Only
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {HOSTED_WALLPAPERS.map((wp) => {
                          const selected =
                            hostedWallpaperId === wp.id && !customBgUrl;
                          return (
                            <button
                              key={wp.id}
                              type="button"
                              onClick={() => {
                                handleClearCustomBg();
                                setHostedWallpaperId(selected ? "none" : wp.id);
                              }}
                              style={
                                selected
                                  ? {
                                      borderColor: activeSurface.accentHex,
                                      backgroundColor: `${activeSurface.accentHex}18`,
                                    }
                                  : undefined
                              }
                              className={`p-3.5 rounded-2xl border text-left cursor-pointer transition-all flex flex-col justify-between gap-2 ${
                                selected
                                  ? "border-2 shadow-sm"
                                  : "border-current/10 hover:bg-current/[0.03]"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  style={{ color: activeSurface.accentHex }}
                                  className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-current/[0.08]"
                                >
                                  {wp.type === "video" ? (
                                    <Film className="w-3 h-3" />
                                  ) : (
                                    <ImageIcon className="w-3 h-3" />
                                  )}
                                  <span>{wp.badge}</span>
                                </span>
                                {selected && (
                                  <Check
                                    className="w-3.5 h-3.5 shrink-0"
                                    style={{ color: activeSurface.accentHex }}
                                  />
                                )}
                              </div>
                              <div>
                                <div className="font-bold text-[12.5px]">
                                  {wp.label}
                                </div>
                                <div className="text-[10.5px] opacity-65 mt-0.5">
                                  {wp.sub}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-current/[0.04] border border-current/10 flex items-center justify-between gap-4">
                      <div>
                        <div className="font-bold">
                          Battery-Saving Live Wallpaper Pause
                        </div>
                        <div className="text-[11.5px] opacity-65">
                          Automatically pauses live video when timer is paused
                          or tab is hidden
                        </div>
                      </div>
                      {renderToggle(
                        pauseVideoWhenPaused,
                        () => setPauseVideoWhenPaused((v) => !v),
                        "Pause live wallpaper when timer is paused",
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider opacity-65">
                          Eye-Comfort Matte Light Scenes (11)
                        </span>
                        <span className="text-[10.5px] font-semibold opacity-60">
                          Low-glare warm &amp; botanical palettes
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {ILLUSTRATED_THEMES.filter((t) => !t.isDark).map(
                          (thm) => {
                            const selected =
                              themeId === thm.id &&
                              !customBgUrl &&
                              hostedWallpaperId === "none";
                            return (
                              <button
                                key={thm.id}
                                type="button"
                                onClick={() => {
                                  setThemeId(thm.id);
                                  setHostedWallpaperId("none");
                                  handleClearCustomBg();
                                }}
                                style={
                                  selected
                                    ? { borderColor: activeSurface.accentHex }
                                    : undefined
                                }
                                className={`p-3 rounded-2xl border text-left cursor-pointer transition-all ${
                                  selected
                                    ? "border-2 shadow-sm bg-current/[0.05]"
                                    : "border-current/10 hover:bg-current/[0.02]"
                                }`}
                              >
                                <div
                                  className="w-full h-11 rounded-xl mb-2 border border-black/10 relative overflow-hidden"
                                  style={{ background: thm.bgGradient }}
                                >
                                  <span
                                    className="w-3.5 h-3.5 rounded-full absolute top-2 right-2"
                                    style={{
                                      backgroundColor: thm.celestialColor,
                                    }}
                                  />
                                  <div
                                    className="w-full h-3.5 absolute bottom-0"
                                    style={{
                                      backgroundColor: thm.horizonColors[2],
                                    }}
                                  />
                                </div>
                                <div className="font-bold text-[12px] truncate">
                                  {thm.name}
                                </div>
                                <div className="text-[10.5px] opacity-65 truncate">
                                  {thm.subtitle}
                                </div>
                              </button>
                            );
                          },
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider opacity-65">
                          Velvet Nocturne Dark Scenes (7)
                        </span>
                        <span className="text-[10.5px] font-semibold opacity-60">
                          Low-luminance night sanctuaries
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {ILLUSTRATED_THEMES.filter((t) => t.isDark).map(
                          (thm) => {
                            const selected =
                              themeId === thm.id &&
                              !customBgUrl &&
                              hostedWallpaperId === "none";
                            return (
                              <button
                                key={thm.id}
                                type="button"
                                onClick={() => {
                                  setThemeId(thm.id);
                                  setHostedWallpaperId("none");
                                  handleClearCustomBg();
                                }}
                                style={
                                  selected
                                    ? { borderColor: activeSurface.accentHex }
                                    : undefined
                                }
                                className={`p-3 rounded-2xl border text-left cursor-pointer transition-all ${
                                  selected
                                    ? "border-2 shadow-sm bg-current/[0.05]"
                                    : "border-current/10 hover:bg-current/[0.02]"
                                }`}
                              >
                                <div
                                  className="w-full h-11 rounded-xl mb-2 border border-white/10 relative overflow-hidden"
                                  style={{ background: thm.bgGradient }}
                                >
                                  <span
                                    className="w-3.5 h-3.5 rounded-full absolute top-2 right-2"
                                    style={{
                                      backgroundColor: thm.celestialColor,
                                    }}
                                  />
                                  <div
                                    className="w-full h-3.5 absolute bottom-0"
                                    style={{
                                      backgroundColor: thm.horizonColors[2],
                                    }}
                                  />
                                </div>
                                <div className="font-bold text-[12px] truncate">
                                  {thm.name}
                                </div>
                                <div className="text-[10.5px] opacity-65 truncate">
                                  {thm.subtitle}
                                </div>
                              </button>
                            );
                          },
                        )}
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-current/[0.04] border border-current/10 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="font-bold">
                          Custom Image or Video Wallpaper
                        </div>
                        <div className="text-[11.5px] opacity-65">
                          Images auto-match timer colors; videos enable Apple
                          Liquid Glass
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => bgInputRef.current?.click()}
                          style={{
                            backgroundColor: activeSurface.accentHex,
                            color: "#ffffff",
                          }}
                          className="px-4 py-2 rounded-xl text-[12px] font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>Upload Wallpaper</span>
                        </button>
                        {customBgUrl && (
                          <button
                            type="button"
                            onClick={handleClearCustomBg}
                            className="px-3 py-2 rounded-xl border border-current/15 text-[11.5px] font-semibold cursor-pointer"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-4 pt-2">
                      <div>
                        <div className="flex justify-between font-bold mb-1.5">
                          <span>Background Dimming Veil</span>
                          <span className="tabular-nums">{bgDimPct}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={75}
                          value={bgDimPct}
                          onChange={(e) => setBgDimPct(Number(e.target.value))}
                          style={{ accentColor: activeSurface.accentHex }}
                          className="w-full cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between font-bold mb-1.5">
                          <span>Soft Depth-of-Field Blur</span>
                          <span className="tabular-nums">{bgBlurPx} px</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={20}
                          value={bgBlurPx}
                          onChange={(e) => setBgBlurPx(Number(e.target.value))}
                          style={{ accentColor: activeSurface.accentHex }}
                          className="w-full cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {settingsSection === "dial" && (
                  <div className="space-y-6 divide-y divide-current/10">
                    <div className="pb-5">
                      <div className="font-bold mb-1">
                        Center Timer Dial Architecture
                      </div>
                      <div className="text-[11.5px] opacity-65 mb-3">
                        Choose how progress is visualized around the countdown
                      </div>
                      <div className="grid grid-cols-3 gap-2.5">
                        {(
                          [
                            { id: "ring", label: "Orbital Pearl Ring" },
                            { id: "minimal", label: "Pure Typography" },
                            { id: "bar", label: "Horizon Line" },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setVisualStyle(opt.id)}
                            style={
                              visualStyle === opt.id
                                ? {
                                    backgroundColor: activeSurface.accentHex,
                                    color: "#ffffff",
                                  }
                                : undefined
                            }
                            className="py-2.5 px-3 rounded-xl border border-current/15 font-bold text-[12px] cursor-pointer transition-all"
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="py-5">
                      <div className="font-bold mb-1">
                        Numeral Typography Suite
                      </div>
                      <div className="text-[11.5px] opacity-65 mb-3">
                        Applies to both the center timer and top-right clock
                      </div>
                      <div className="grid grid-cols-3 gap-2.5">
                        {(
                          [
                            { id: "serif", label: "Editorial Serif" },
                            { id: "sans", label: "Modern Sans" },
                            { id: "mono", label: "Tabular Mono" },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setFontStyle(opt.id)}
                            style={
                              fontStyle === opt.id
                                ? {
                                    backgroundColor: activeSurface.accentHex,
                                    color: "#ffffff",
                                  }
                                : undefined
                            }
                            className="py-2.5 px-3 rounded-xl border border-current/15 font-bold text-[12px] cursor-pointer transition-all"
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="pt-5 space-y-4">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="font-bold">
                            24-Hour Military Clock Format
                          </div>
                          <div className="text-[11.5px] opacity-65">
                            Display top-right clock as 14:30 instead of 2:30 PM
                          </div>
                        </div>
                        {renderToggle(
                          use24HourClock,
                          () => setUse24HourClock((v) => !v),
                          "24-hour clock",
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="font-bold">
                            Show Live Seconds on Clock
                          </div>
                          <div className="text-[11.5px] opacity-65">
                            Include real-time seconds counter in the top-right
                            clock
                          </div>
                        </div>
                        {renderToggle(
                          showClockSeconds,
                          () => setShowClockSeconds((v) => !v),
                          "Show clock seconds",
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="font-bold">
                            Show Day &amp; Date Subtitle
                          </div>
                          <div className="text-[11.5px] opacity-65">
                            Display current weekday and date beneath the clock
                          </div>
                        </div>
                        {renderToggle(
                          showClockDate,
                          () => setShowClockDate((v) => !v),
                          "Show clock date",
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {settingsSection === "ambient" && (
                  <div className="space-y-6">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider opacity-65">
                            Top Ambient Studio Tracks (4)
                          </span>
                          {effectiveAmbientStreamStatus === "buffering" && (
                            <span
                              style={{ color: activeSurface.accentHex }}
                              className="text-[10.5px] font-bold animate-pulse"
                            >
                              Buffering stream...
                            </span>
                          )}
                        </div>
                        {ambientSound !== "none" && !isRunning && (
                          <button
                            type="button"
                            onClick={() => setPreviewAmbient((p) => !p)}
                            style={
                              previewAmbient
                                ? {
                                    backgroundColor: activeSurface.accentHex,
                                    color: "#ffffff",
                                  }
                                : undefined
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-current/15 text-[11px] font-bold cursor-pointer transition-all"
                          >
                            {isPreviewingAmbient ? (
                              <>
                                <VolumeX className="w-3 h-3" />
                                <span>Stop Preview</span>
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-3 h-3" />
                                <span>Preview Sound</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {CURATED_AMBIENT_TRACKS.map((track) => {
                          const selected = ambientSound === track.id;
                          return (
                            <button
                              key={track.id}
                              type="button"
                              onClick={() => {
                                setAmbientSound(track.id);
                                if (!isRunning) setPreviewAmbient(true);
                              }}
                              style={
                                selected
                                  ? {
                                      borderColor: activeSurface.accentHex,
                                      backgroundColor: `${activeSurface.accentHex}18`,
                                    }
                                  : undefined
                              }
                              className={`p-3.5 rounded-2xl border text-left cursor-pointer transition-all flex flex-col justify-between gap-1.5 ${
                                selected
                                  ? "border-2 shadow-sm"
                                  : "border-current/10 hover:bg-current/[0.03]"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-[12.5px] leading-snug">
                                  {track.label}
                                </span>
                                <span
                                  style={{ color: activeSurface.accentHex }}
                                  className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-current/[0.07] shrink-0 tabular-nums"
                                >
                                  {track.badge}
                                </span>
                              </div>
                              <div className="text-[11px] opacity-65">
                                {track.sub}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <span className="text-[11px] font-extrabold uppercase tracking-wider opacity-65 block mb-3">
                        Procedural Focus Soundscapes
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {(
                          [
                            {
                              id: "none",
                              label: "Quiet Sanctuary",
                              sub: "No background audio",
                            },
                            {
                              id: "soft_rain",
                              label: "Soft Rain",
                              sub: "Gentle rainfall veil",
                            },
                            {
                              id: "pink_noise",
                              label: "Warm Pink Noise",
                              sub: "Masks room distractions",
                            },
                            {
                              id: "forest_wind",
                              label: "Forest Wind",
                              sub: "Airy canopy breeze",
                            },
                            {
                              id: "binaural_432",
                              label: "432Hz Alpha Drone",
                              sub: "Deep flow frequency",
                            },
                            {
                              id: "warm_drone",
                              label: "Tibetan Bowl Hum",
                              sub: "Grounding harmonic",
                            },
                          ] as const
                        ).map((amb) => {
                          const selected = ambientSound === amb.id;
                          return (
                            <button
                              key={amb.id}
                              type="button"
                              onClick={() => {
                                setAmbientSound(amb.id);
                                if (amb.id === "none") {
                                  setPreviewAmbient(false);
                                }
                              }}
                              style={
                                selected
                                  ? {
                                      borderColor: activeSurface.accentHex,
                                      backgroundColor: `${activeSurface.accentHex}18`,
                                    }
                                  : undefined
                              }
                              className="p-3.5 rounded-2xl border border-current/10 text-left cursor-pointer transition-all"
                            >
                              <div className="font-bold text-[12.5px]">
                                {amb.label}
                              </div>
                              <div className="text-[11px] opacity-65">
                                {amb.sub}
                              </div>
                            </button>
                          );
                        })}

                        {customAmbientUrl && (
                          <button
                            type="button"
                            onClick={() => setAmbientSound("custom_audio")}
                            style={
                              ambientSound === "custom_audio"
                                ? {
                                    borderColor: activeSurface.accentHex,
                                    backgroundColor: `${activeSurface.accentHex}18`,
                                  }
                                : undefined
                            }
                            className="p-3.5 rounded-2xl border border-current/10 text-left cursor-pointer transition-all"
                          >
                            <div className="font-bold text-[12.5px] truncate">
                              Uploaded Track
                            </div>
                            <div className="text-[11px] opacity-65 truncate">
                              {customAmbientName || "Custom audio file"}
                            </div>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-current/[0.04] border border-current/10 flex flex-wrap items-center justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="font-bold">
                          Custom Lo-Fi / Ambient Track Uploader
                        </div>
                        <div className="text-[11.5px] opacity-65 truncate">
                          {customAmbientName
                            ? `Loaded file: ${customAmbientName}`
                            : "Upload any MP3, M4A, WAV, or OGG track to loop during focus"}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => ambientInputRef.current?.click()}
                        style={{
                          backgroundColor: activeSurface.accentHex,
                          color: "#ffffff",
                        }}
                        className="px-4 py-2 rounded-xl text-[12px] font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Music className="w-3.5 h-3.5" />
                        <span>
                          {customAmbientUrl ? "Change Audio" : "Upload Audio"}
                        </span>
                      </button>
                    </div>

                    <div className="space-y-4 pt-2">
                      <div>
                        <div className="flex justify-between font-bold mb-1.5">
                          <span>Ambient Soundscape Volume</span>
                          <span className="tabular-nums">{ambientVolume}%</span>
                        </div>
                        <input
                          type="range"
                          min={5}
                          max={100}
                          value={ambientVolume}
                          onChange={(e) =>
                            setAmbientVolume(Number(e.target.value))
                          }
                          style={{ accentColor: activeSurface.accentHex }}
                          className="w-full cursor-pointer"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-4 pt-2">
                        <div>
                          <div className="font-bold">
                            Auto-Silence Ambient Audio During Breaks
                          </div>
                          <div className="text-[11.5px] opacity-65">
                            Pauses background soundscape when a break begins
                          </div>
                        </div>
                        {renderToggle(
                          pauseAmbientOnBreak,
                          () => setPauseAmbientOnBreak((v) => !v),
                          "Pause ambient on break",
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {settingsSection === "chimes" && (
                  <div className="space-y-6">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider opacity-65">
                          Soft Acoustic Completion Chimes
                        </span>
                        <button
                          type="button"
                          onClick={() => chimeInputRef.current?.click()}
                          className="text-[11.5px] font-bold underline cursor-pointer flex items-center gap-1"
                        >
                          <Upload className="w-3 h-3" />
                          <span>
                            {customChimeName
                              ? `Change (${customChimeName})`
                              : "Upload Custom Alarm Sound"}
                          </span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {SOFT_SOUND_LIBRARY.map((snd) => {
                          const selected = chimeTone === snd.id;
                          return (
                            <button
                              key={snd.id}
                              type="button"
                              onClick={() => {
                                if (
                                  snd.id === "custom_upload" &&
                                  !customChimeUrl
                                ) {
                                  chimeInputRef.current?.click();
                                  return;
                                }
                                setChimeTone(snd.id);
                                playSoftChime(
                                  snd.id,
                                  chimeVolume,
                                  customChimeUrl,
                                );
                              }}
                              style={
                                selected
                                  ? {
                                      borderColor: activeSurface.accentHex,
                                      backgroundColor: `${activeSurface.accentHex}18`,
                                    }
                                  : undefined
                              }
                              className="p-3 rounded-2xl border border-current/10 text-left flex items-center justify-between cursor-pointer transition-all"
                            >
                              <div className="min-w-0">
                                <div className="font-bold text-[12.5px] truncate">
                                  {snd.name}
                                </div>
                                <div className="text-[10.5px] opacity-65 truncate">
                                  {snd.id === "custom_upload" && customChimeName
                                    ? customChimeName
                                    : snd.desc}
                                </div>
                              </div>
                              <Volume2 className="w-3.5 h-3.5 shrink-0 opacity-60 ml-2" />
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between font-bold mb-1.5">
                        <span>Chime Softness &amp; Volume</span>
                        <span className="tabular-nums">{chimeVolume}%</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        value={chimeVolume}
                        onChange={(e) => setChimeVolume(Number(e.target.value))}
                        onPointerUp={() =>
                          playSoftChime(chimeTone, chimeVolume, customChimeUrl)
                        }
                        style={{ accentColor: activeSurface.accentHex }}
                        className="w-full cursor-pointer"
                      />
                    </div>

                    <div className="space-y-4 pt-3 border-t border-current/10">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="font-bold">
                            Completion Web Push &amp; Desktop Alerts
                          </div>
                          <div className="text-[11.5px] opacity-65">
                            Sends an OS notification via /api/push (with local
                            fallback) when a session completes
                          </div>
                        </div>
                        {renderToggle(
                          webPushEnabled,
                          () => setWebPushEnabled((v) => !v),
                          "Web push alerts",
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="font-bold">
                            Soft Mechanical Second Tick
                          </div>
                          <div className="text-[11.5px] opacity-65">
                            Play a subtle acoustic pulse every second while
                            running
                          </div>
                        </div>
                        {renderToggle(
                          tickSoundEnabled,
                          () => setTickSoundEnabled((v) => !v),
                          "Mechanical tick sound",
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {settingsSection === "zen" && (
                  <div className="space-y-6">
                    <div className="p-4 rounded-2xl bg-current/[0.04] border border-current/10 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="font-bold">
                          Plain-Text (.txt) Task Queue Sync
                        </div>
                        <div className="text-[11.5px] opacity-65">
                          Upload any .txt file (one task per line) or export
                          completed items
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => txtInputRef.current?.click()}
                          style={{
                            backgroundColor: activeSurface.accentHex,
                            color: "#ffffff",
                          }}
                          className="px-3.5 py-2 rounded-xl text-[12px] font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Import .txt</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleExportTodosTxt}
                          className="px-3.5 py-2 rounded-xl border border-current/15 text-[12px] font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Export .txt</span>
                        </button>
                      </div>
                    </div>

                    <div>
                      <div className="font-bold mb-1">
                        Idle Timer Visibility Behavior
                      </div>
                      <div className="text-[11.5px] opacity-65 mb-3">
                        Choose how the timer behaves after 4.5 seconds of
                        inactivity
                      </div>
                      <div className="grid grid-cols-3 gap-2.5">
                        {(
                          [
                            { id: "off", label: "Always Visible" },
                            { id: "fade", label: "Fade When Idle" },
                            { id: "hide", label: "Hide Until Active" },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setIdleDisplayMode(opt.id)}
                            style={
                              idleDisplayMode === opt.id
                                ? {
                                    backgroundColor: activeSurface.accentHex,
                                    color: "#ffffff",
                                  }
                                : undefined
                            }
                            className="py-2.5 px-3 rounded-xl border border-current/15 font-bold text-[12px] cursor-pointer transition-all"
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="font-bold">
                            Vagal Breathing Guide on Breaks
                          </div>
                          <div className="text-[11.5px] opacity-65">
                            Displays 4s inhale / 6s exhale prompt during break
                            timers
                          </div>
                        </div>
                        {renderToggle(
                          breathGuideOnBreak,
                          () => setBreathGuideOnBreak((v) => !v),
                          "Breathing guide on break",
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="font-bold">
                            Strict Focus Lock Mode
                          </div>
                          <div className="text-[11.5px] opacity-65">
                            Prevents pausing or skipping while a focus block is
                            active
                          </div>
                        </div>
                        {renderToggle(
                          strictFocusLock,
                          () => setStrictFocusLock((v) => !v),
                          "Strict focus lock",
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="font-bold">
                            Task Pomodoro Target Counters
                          </div>
                          <div className="text-[11.5px] opacity-65">
                            Show completed/estimated sessions next to each task
                          </div>
                        </div>
                        {renderToggle(
                          showEstPomodoros,
                          () => setShowEstPomodoros((v) => !v),
                          "Show task counters",
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="font-bold">
                            Live Countdown in Browser Tab Title
                          </div>
                          <div className="text-[11.5px] opacity-65">
                            Shows remaining MM:SS in the browser tab while
                            working elsewhere
                          </div>
                        </div>
                        {renderToggle(
                          tabTitleCountdown,
                          () => setTabTitleCountdown((v) => !v),
                          "Tab title countdown",
                        )}
                      </div>
                    </div>

                    <div className="pt-4 border-t border-current/10 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider opacity-65">
                          Today&apos;s Focus Telemetry
                        </span>
                        <button
                          type="button"
                          onClick={toggleFullscreen}
                          className="text-[11.5px] font-bold underline cursor-pointer flex items-center gap-1"
                        >
                          {isFullscreen ? (
                            <Minimize2 className="w-3.5 h-3.5" />
                          ) : (
                            <Maximize2 className="w-3.5 h-3.5" />
                          )}
                          <span>Toggle Fullscreen (F)</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-3 text-center">
                        <div className="p-3 rounded-2xl bg-current/[0.04] border border-current/10">
                          <div className="text-[18px] font-bold tabular-nums">
                            {completedSessionsToday} / {dailyGoal}
                          </div>
                          <div className="text-[10.5px] opacity-65">
                            Sessions
                          </div>
                        </div>
                        <div className="p-3 rounded-2xl bg-current/[0.04] border border-current/10">
                          <div className="text-[18px] font-bold tabular-nums">
                            {totalFocusMinutesToday}m
                          </div>
                          <div className="text-[10.5px] opacity-65">
                            Focused Today
                          </div>
                        </div>
                        <div className="p-3 rounded-2xl bg-current/[0.04] border border-current/10">
                          <div className="text-[18px] font-bold tabular-nums">
                            {todos.filter((t) => t.completed).length}
                          </div>
                          <div className="text-[10.5px] opacity-65">
                            Tasks Done
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
