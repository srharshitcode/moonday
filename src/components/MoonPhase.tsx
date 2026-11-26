"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";

export type LunarGeometry =
  | "Full Moon"
  | "Gibbous Moon"
  | "Quarter Moon"
  | "Crescent Moon"
  | "New Moon";

export interface PoeticMoonPhase {
  id: string;
  geometry: LunarGeometry;
  poeticName: string;
  subtitle: string;
  illumination: number;
  stageIndex: number; 
  dayOfCycle: number;
  cycleLength: number;
}

export interface MoonPhaseProps {
  currentCycleDay: number;
  cycleLength?: number;
  periodLength?: number;
  lutealLength?: number;
  theme?: "auto" | "light" | "dark";
  size?: "sm" | "md" | "lg";
  showPhaseMeta?: boolean;
  className?: string;
}

function lerp(start: number, end: number, t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return start + (end - start) * clamped;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

const DAILY_MOON_CATALOG: Record<LunarGeometry, readonly string[]> = {
  "Full Moon": [
    "Velvet Zenith|Deep Stillness",
    "Rosewater Halo|Soft Renewal",
    "Crimson Pearl|Sacred Rest",
    "Alabaster Tide|Quiet Release",
    "Garnet Corona|Warm Sanctuary",
    "Porcelain Bloom|Gentle Reset",
    "Silk Meridian|Inner Winter",
    "Camellia Orb|Tender Peace",
    "Ivory Solace|Unrushed Breath",
    "Moonstone Crown|Deep Restoration",
    "Petal Eclipse|Soft Surrender",
    "Opaline Still|Calm Baseline",
    "Blush Aureole|Quiet Grace",
    "Linen Radiance|Resting Light",
    "Nectar Sphere|Warm Stillness",
    "Pearl Nocturne|Gentle Shelter",
    "Cashmere Disc|Protected Rest",
    "Rosewood Glow|Quiet Strength",
    "Chalk Crown|Soft Horizon",
    "Satin Plinth|Deep Calm",
    "Clover Halo|Restful Tide",
    "Biscuit Orb|Gentle Pause",
    "Vellum Moon|Pure Baseline",
    "Aurelia Full|Quiet Bloom",
  ],
  "Gibbous Moon": [
    "Pearled Gibbous|Rising Clarity",
    "Chiffon Drift|First Spark",
    "Nacreous Dawn|Fresh Momentum",
    "Luminous Veil|Gentle Awakening",
    "Dewdrop Arc|Curiosity Rising",
    "Silvered Mist|Clear Horizon",
    "Quartz Shimmer|Lighter Step",
    "Gossamer Swell|Blooming Focus",
    "Opal Drift|Creative Pulse",
    "Cloudberry Glow|Spring Energy",
    "Celeste Ridge|Bright Resolve",
    "Mistral Pearl|Steady Climb",
    "Whispering Dome|Open Mind",
    "Satin Horizon|Fresh Vitality",
    "Frostlight Curve|Crisp Thought",
    "Verbena Moon|Renewed Drive",
    "Aurelia Swell|Golden Shift",
    "Chalkstone Gleam|Clear Intention",
    "Larkspur Arc|Lifted Spirit",
    "Mica Radiance|Nimble Clarity",
    "Gilded Bulge|Growing Poise",
    "Zephyr Crest|Bright Curiosity",
  ],
  "Quarter Moon": [
    "Silver Equilibrium|Blooming Poise",
    "Halcyon Split|Balanced Power",
    "Meridian Grace|Sharp Focus",
    "Chiaroscuro|Poised Contrast",
    "Glass Equinox|Centered Strength",
    "Solstice Seam|Vibrant Energy",
    "Prism Half|Radiant Clarity",
    "Sovereign Line|Confident Stride",
    "Vesper Balance|Magnetic Calm",
    "Duet of Light|Harmonic Peak",
    "Alabaster Edge|Crisp Momentum",
    "Sterling Chord|Expressive Flow",
    "Lucent Bisect|Clear Voice",
    "Seraphic Half|Rising Warmth",
    "Crystalline Axis|Bold Precision",
    "Aurora Seam|Threshold of Bloom",
    "Beryl Divide|Poised Vitality",
    "Lyric Meridian|Bright Composure",
    "Ivory Fulcrum|Graceful Power",
    "Mirror Split|Pure Alignment",
  ],
  "Crescent Moon": [
    "Gilded Crescent|Peak Radiance",
    "Honeyed Sickle|Inner Summer",
    "Champagne Horn|Luminous Warmth",
    "Saffron Ribbon|Expressive Glow",
    "Amber Sliver|Inner Autumn",
    "Cinnamon Arc|Grounded Rhythm",
    "Dusk Filigree|Gentle Turning",
    "Copper Whisper|Steady Nesting",
    "Velvet Scythe|Protective Calm",
    "Marigold Thread|Warm Intuition",
    "Ochre Lullaby|Measured Pace",
    "Sandalwood Curve|Soft Boundaries",
    "Topaz Glimmer|Quiet Depth",
    "Briar Crescent|Reflective Mood",
    "Cinder Silk|Slowing Tide",
    "Hearthlight Bow|Cozy Grounding",
    "Spun Gold Rim|Inward Focus",
    "Nutmeg Trace|Tender Patience",
    "Damson Arc|Evening Stillness",
    "Twilight Eyelash|Approaching Rest",
    "Clove Sliver|Warm Solitude",
    "Sienna Hairline|Quiet Protection",
    "Figwood Curve|Gentle Detachment",
    "Auburn Whisper|Soft Descent",
    "Russet Ribbon|Deep Nesting",
    "Bronze Finial|Calm Intuition",
  ],
  "New Moon": [
    "Midnight Veil|Quiet Threshold",
    "Obsidian Silk|Deep Inwardness",
    "Nocturne Seed|Sacred Pause",
    "Starlight Hollow|Soft Cocoon",
    "Velvet Umbra|Gentle Hush",
    "Shadowed Pearl|Pre-Dawn Calm",
    "Ink & Silver|Quiet Turning",
    "Ebon Sanctuary|Inner Stillness",
    "Sable Horizon|Resting Shadow",
    "Eclipse Cradle|Cycle Reset",
    "Stardust Void|Silent Renewal",
    "Dusk Sovereign|New Beginning",
  ],
};

function pickDailyMoonEntry(
  geometry: LunarGeometry,
  dayOffsetInPhase: number,
  absoluteDay: number,
): { poeticName: string; mood: string; id: string } {
  const pool = DAILY_MOON_CATALOG[geometry];
  const raw = pool[dayOffsetInPhase % pool.length];
  const [poeticName, mood] = raw.split("|");
  const slug = poeticName.toLowerCase().replace(/[^a-z0-9]+/g, "_");
  return {
    poeticName,
    mood,
    id: `${slug}_d${absoluteDay}`,
  };
}

export function computeCycleMoonPhase(
  rawDay: number,
  rawCycleLength = 28,
  rawPeriodLength = 5,
  rawLutealLength = 14,
): PoeticMoonPhase {
  const cycleLen = Math.max(18, Math.min(59, Math.round(rawCycleLength || 28)));
  const periodLen = Math.max(
    2,
    Math.min(Math.floor(cycleLen * 0.4), Math.round(rawPeriodLength || 5)),
  );
  const lutealLen = Math.max(
    8,
    Math.min(cycleLen - periodLen - 2, Math.round(rawLutealLength || 14)),
  );
  const day = Math.max(1, Math.min(cycleLen, Math.round(rawDay || 1)));

  const ovulationDay = Math.max(periodLen + 3, cycleLen - lutealLen + 1);

  const folStart = periodLen + 1;
  const folSpan = Math.max(1, ovulationDay - periodLen);
  const gibbousEnd = Math.min(
    ovulationDay - 2,
    folStart + Math.max(0, Math.floor(folSpan * 0.42) - 1),
  );
  const quarterEnd = Math.min(
    ovulationDay - 1,
    Math.max(gibbousEnd + 1, folStart + Math.floor(folSpan * 0.74) - 1),
  );
  const ovulCrescentStart = quarterEnd + 1;

  const lutStart = ovulationDay + 1;
  const lutSpan = Math.max(1, cycleLen - ovulationDay);
  const newMoonDays = Math.max(3, Math.min(6, Math.round(lutSpan * 0.34)));
  const newMoonStart = Math.max(lutStart + 1, cycleLen - newMoonDays + 1);


  if (day <= periodLen) {
    const splitDay = Math.ceil(periodLen / 2);
    const t = periodLen > 1 ? (day - 1) / (periodLen - 1) : 0;
    const entry = pickDailyMoonEntry("Full Moon", day - 1, day);
    return {
      id: entry.id,
      geometry: "Full Moon",
      poeticName: entry.poeticName,
      subtitle: `Full Moon • ${entry.mood}`,
      illumination: lerp(1.0, 0.975, t),
      stageIndex: day <= splitDay ? 1 : 2,
      dayOfCycle: day,
      cycleLength: cycleLen,
    };
  }

  if (day <= gibbousEnd) {
    const span = Math.max(1, gibbousEnd - folStart);
    const t = (day - folStart) / span;
    const entry = pickDailyMoonEntry("Gibbous Moon", day - folStart, day);
    return {
      id: entry.id,
      geometry: "Gibbous Moon",
      poeticName: entry.poeticName,
      subtitle: `Gibbous Moon • ${entry.mood}`,
      illumination: lerp(0.9, 0.65, t),
      stageIndex: 3,
      dayOfCycle: day,
      cycleLength: cycleLen,
    };
  }

  if (day <= quarterEnd) {
    const qStart = gibbousEnd + 1;
    const span = Math.max(1, quarterEnd - qStart);
    const t = (day - qStart) / span;
    const entry = pickDailyMoonEntry("Quarter Moon", day - qStart, day);
    return {
      id: entry.id,
      geometry: "Quarter Moon",
      poeticName: entry.poeticName,
      subtitle: `Quarter Moon • ${entry.mood}`,
      illumination: lerp(0.58, 0.44, t),
      stageIndex: 4,
      dayOfCycle: day,
      cycleLength: cycleLen,
    };
  }


  if (day < newMoonStart) {
    const isOvulatory = day <= ovulationDay;
    const crescentOffset = day - ovulCrescentStart;
    const entry = pickDailyMoonEntry("Crescent Moon", crescentOffset, day);

    let illumination: number;
    if (isOvulatory) {
      const span = Math.max(1, ovulationDay - ovulCrescentStart);
      illumination = lerp(0.38, 0.27, (day - ovulCrescentStart) / span);
    } else {
      const midLutEnd = Math.max(lutStart, newMoonStart - 1);
      const span = Math.max(1, midLutEnd - lutStart);
      illumination = lerp(0.23, 0.085, (day - lutStart) / span);
    }

    return {
      id: entry.id,
      geometry: "Crescent Moon",
      poeticName: entry.poeticName,
      subtitle: `Crescent Moon • ${entry.mood}`,
      illumination,
      stageIndex: isOvulatory ? 5 : 6,
      dayOfCycle: day,
      cycleLength: cycleLen,
    };
  }


  const span = Math.max(1, cycleLen - newMoonStart);
  const t = (day - newMoonStart) / span;
  const entry = pickDailyMoonEntry("New Moon", day - newMoonStart, day);
  return {
    id: entry.id,
    geometry: "New Moon",
    poeticName: entry.poeticName,
    subtitle: `New Moon • ${entry.mood}`,
    illumination: lerp(0.038, 0, t),
    stageIndex: 7,
    dayOfCycle: day,
    cycleLength: cycleLen,
  };
}


function hash3(ix: number, iy: number, iz: number): number {
  let n =
    Math.imul(ix, 374761393) +
    Math.imul(iy, 668265263) +
    Math.imul(iz, 2147483647);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function noise3D(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);

  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;

  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const w = fz * fz * (3 - 2 * fz);

  const n000 = hash3(ix, iy, iz);
  const n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz);
  const n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1);
  const n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1);
  const n111 = hash3(ix + 1, iy + 1, iz + 1);

  const nx00 = n000 + (n100 - n000) * u;
  const nx10 = n010 + (n110 - n010) * u;
  const nx01 = n001 + (n101 - n001) * u;
  const nx11 = n011 + (n111 - n011) * u;

  const nxy0 = nx00 + (nx10 - nx00) * v;
  const nxy1 = nx01 + (nx11 - nx01) * v;

  return nxy0 + (nxy1 - nxy0) * w;
}

function fbm3D(x: number, y: number, z: number, octaves: number): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * noise3D(x * freq, y * freq, z * freq);
    norm += amp;
    freq *= 2.09;
    amp *= 0.49;
  }
  return value / norm;
}

function ridged3D(x: number, y: number, z: number, octaves: number): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(noise3D(x * freq, y * freq, z * freq) * 2 - 1);
    value += amp * n * n;
    norm += amp;
    freq *= 2.16;
    amp *= 0.5;
  }
  return value / norm;
}

interface LunarMare {
  x: number;
  y: number;
  rx: number;
  ry: number;
  rot: number;
  depth: number;
  mineralCool: number;
}

const LUNAR_MARIA: LunarMare[] = [
  {
    x: -0.47,
    y: -0.02,
    rx: 0.34,
    ry: 0.48,
    rot: -0.22,
    depth: 0.46,
    mineralCool: 0.32,
  }, 
  {
    x: -0.22,
    y: -0.35,
    rx: 0.28,
    ry: 0.25,
    rot: 0.14,
    depth: 0.52,
    mineralCool: 0.44,
  }, 
  {
    x: 0.21,
    y: -0.34,
    rx: 0.19,
    ry: 0.18,
    rot: -0.1,
    depth: 0.51,
    mineralCool: 0.2,
  }, 
  {
    x: 0.39,
    y: -0.05,
    rx: 0.24,
    ry: 0.21,
    rot: 0.24,
    depth: 0.58,
    mineralCool: 0.85,
  }, 
  {
    x: 0.72,
    y: -0.21,
    rx: 0.115,
    ry: 0.135,
    rot: 0.08,
    depth: 0.62,
    mineralCool: 0.45,
  }, 
  {
    x: 0.59,
    y: 0.16,
    rx: 0.17,
    ry: 0.21,
    rot: -0.18,
    depth: 0.48,
    mineralCool: 0.5,
  },
  {
    x: 0.36,
    y: 0.26,
    rx: 0.13,
    ry: 0.13,
    rot: 0.05,
    depth: 0.48,
    mineralCool: 0.38,
  }, 
  {
    x: -0.22,
    y: 0.32,
    rx: 0.24,
    ry: 0.17,
    rot: 0.12,
    depth: 0.45,
    mineralCool: 0.3,
  }, 
  {
    x: -0.53,
    y: 0.36,
    rx: 0.135,
    ry: 0.125,
    rot: -0.14,
    depth: 0.54,
    mineralCool: 0.55,
  }, 
  {
    x: -0.02,
    y: -0.66,
    rx: 0.46,
    ry: 0.075,
    rot: 0.04,
    depth: 0.42,
    mineralCool: 0.28,
  }, 
  {
    x: 0.02,
    y: -0.05,
    rx: 0.12,
    ry: 0.1,
    rot: -0.15,
    depth: 0.4,
    mineralCool: 0.46,
  }, 
  {
    x: -0.5,
    y: -0.52,
    rx: 0.11,
    ry: 0.08,
    rot: -0.35,
    depth: 0.46,
    mineralCool: 0.35,
  }, 
];

interface LunarCrater {
  x: number;
  y: number;
  z: number;
  r: number;
  depth: number;
  rim: number;
  brightFloor: number;
  rayStrength: number;
  rayCount: number;
  rayPhase: number;
  hasCentralPeak: boolean;
}

function makeCrater(
  x: number,
  y: number,
  r: number,
  depth: number,
  rim: number,
  brightFloor = 0,
  rayStrength = 0,
  rayCount = 0,
  rayPhase = 0,
  hasCentralPeak = false,
): LunarCrater {
  const r2 = x * x + y * y;
  const clampedR2 = Math.min(0.98, r2);
  const scale = r2 > 0.98 ? Math.sqrt(0.98 / r2) : 1;
  const cx = x * scale;
  const cy = y * scale;
  const cz = Math.sqrt(1 - clampedR2);
  return {
    x: cx,
    y: cy,
    z: cz,
    r,
    depth,
    rim,
    brightFloor,
    rayStrength,
    rayCount,
    rayPhase,
    hasCentralPeak,
  };
}

function estimateMareWeight(sx: number, sy: number): number {
  let maxW = 0;
  for (let m = 0; m < LUNAR_MARIA.length; m++) {
    const mare = LUNAR_MARIA[m];
    const mx = sx - mare.x;
    const my = sy - mare.y;
    const cosR = Math.cos(mare.rot);
    const sinR = Math.sin(mare.rot);
    const rx = (mx * cosR + my * sinR) / mare.rx;
    const ry = (-mx * sinR + my * cosR) / mare.ry;
    const d2 = rx * rx + ry * ry;
    if (d2 < 1.0) {
      maxW = Math.max(maxW, (1 - Math.sqrt(d2)) * mare.depth);
    }
  }
  return maxW;
}

const LUNAR_CRATERS: LunarCrater[] = (() => {
  const list: LunarCrater[] = [
    makeCrater(-0.11, 0.66, 0.056, 0.46, 0.32, 0.25, 0.34, 13, 0.35, true), 
    makeCrater(-0.32, -0.14, 0.06, 0.48, 0.33, 0.24, 0.26, 9, 1.25, true), 
    makeCrater(-0.56, -0.11, 0.035, 0.34, 0.22, 0.24, 0.18, 7, 2.1, false), 
    makeCrater(-0.62, -0.35, 0.027, 0.3, 0.21, 0.4, 0.17, 5, 0.75, false), 
    makeCrater(-0.14, -0.68, 0.05, 0.28, 0.2, -0.34, 0, 0, 0, false), 
    makeCrater(-0.15, 0.81, 0.102, 0.38, 0.25, 0.04, 0, 0, 0, false), 
    makeCrater(-0.84, 0.11, 0.054, 0.26, 0.16, -0.34, 0, 0, 0, false), 
    makeCrater(0.79, 0.14, 0.054, 0.36, 0.24, 0.12, 0, 0, 0, true), 
    makeCrater(0.72, 0.39, 0.064, 0.38, 0.25, 0.09, 0, 0, 0, true), 
    makeCrater(0.41, 0.2, 0.048, 0.38, 0.26, 0.14, 0, 0, 0, true), 
    makeCrater(0.37, 0.32, 0.045, 0.3, 0.19, 0.07, 0, 0, 0, false), 
    makeCrater(0.42, 0.27, 0.042, 0.3, 0.2, 0.08, 0, 0, 0, true), 
    makeCrater(-0.07, -0.45, 0.042, 0.28, 0.19, -0.08, 0, 0, 0, false), 
    makeCrater(-0.19, -0.23, 0.036, 0.36, 0.24, 0.1, 0, 0, 0, true), 
    makeCrater(-0.03, 0.18, 0.074, 0.28, 0.19, 0.03, 0, 0, 0, false), 
    makeCrater(-0.04, 0.29, 0.056, 0.3, 0.2, 0.05, 0, 0, 0, true), 
    makeCrater(-0.05, 0.39, 0.048, 0.32, 0.21, 0.06, 0, 0, 0, true), 
    makeCrater(0.55, -0.51, 0.046, 0.3, 0.2, 0.08, 0, 0, 0, false), 
  ];

  let seed = 847291043;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  let added = 0;
  let guard = 0;
  while (added < 95 && guard < 1400) {
    guard++;
    const angle = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * 0.96;
    const x = Math.cos(angle) * rad;
    const y = Math.sin(angle) * rad;
    const mareW = estimateMareWeight(x, y);
    if (mareW > 0.16 && rand() < 0.78) continue; 

    const r = 0.016 + Math.pow(rand(), 2.3) * 0.056;
    const depth = 0.2 + rand() * 0.22;
    const rim = depth * (0.58 + rand() * 0.18);
    const brightFloor = (rand() - 0.4) * 0.14;
    list.push(makeCrater(x, y, r, depth, rim, brightFloor, 0, 0, 0, r > 0.04));
    added++;
  }

  added = 0;
  guard = 0;
  while (added < 350 && guard < 3000) {
    guard++;
    const angle = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * 0.97;
    const x = Math.cos(angle) * rad;
    const y = Math.sin(angle) * rad;
    const mareW = estimateMareWeight(x, y);
    if (mareW > 0.18 && rand() < 0.62) continue;

    const r = 0.0055 + Math.pow(rand(), 2.5) * 0.015;
    const depth = 0.12 + rand() * 0.16;
    const rim = depth * 0.62;
    const brightFloor = (rand() - 0.36) * 0.14;
    list.push(makeCrater(x, y, r, depth, rim, brightFloor));
    added++;
  }

  return list;
})();

const RAY_CRATERS = LUNAR_CRATERS.filter((c) => c.rayStrength > 0);

interface BakedMoonField {
  size: number;
  radius: number;
  mask: Uint8Array;
  edgeAlpha: Float32Array;
  albedo: Float32Array;
  mineral: Float32Array;
  height: Float32Array;
  sx: Float32Array;
  sy: Float32Array;
  baseNz: Float32Array;
  nx: Float32Array;
  ny: Float32Array;
  nz: Float32Array;
}

const bakedMoonCache = new Map<number, BakedMoonField>();

function getBakedMoonField(bufSize: number): BakedMoonField {
  const existing = bakedMoonCache.get(bufSize);
  if (existing) return existing;

  const total = bufSize * bufSize;
  const mask = new Uint8Array(total);
  const edgeAlpha = new Float32Array(total);
  const albedo = new Float32Array(total);
  const mineral = new Float32Array(total);
  const height = new Float32Array(total);
  const sxArr = new Float32Array(total);
  const syArr = new Float32Array(total);
  const baseNz = new Float32Array(total);
  const nxArr = new Float32Array(total);
  const nyArr = new Float32Array(total);
  const nzArr = new Float32Array(total);

  const half = bufSize * 0.5;
  const radius = bufSize * 0.445;

  
  for (let py = 0; py < bufSize; py++) {
    const dy = (py + 0.5 - half) / radius;
    const dy2 = dy * dy;
    const rowOff = py * bufSize;

    for (let px = 0; px < bufSize; px++) {
      const dx = (px + 0.5 - half) / radius;
      const r2 = dx * dx + dy2;
      const distPx = Math.sqrt(r2) * radius;
      const alpha = clamp(radius - distPx + 0.75, 0, 1);
      if (alpha <= 0) continue;

      const idx = rowOff + px;
      mask[idx] = 1;
      edgeAlpha[idx] = alpha;

      const clampedR2 = r2 >= 0.9999 ? 0.9999 : r2;
      const invR = r2 >= 0.9999 ? 1 / Math.sqrt(r2) : 1;
      const sx = dx * invR;
      const sy = dy * invR;
      const sz = Math.sqrt(1 - clampedR2);

      sxArr[idx] = sx;
      syArr[idx] = sy;
      baseNz[idx] = sz;

      const broadNoise = fbm3D(
        sx * 2.6 + 3.1,
        sy * 2.6 - 1.7,
        sz * 2.6 + 0.8,
        4,
      );
      const midNoise = fbm3D(sx * 9.2 - 2.3, sy * 9.2 + 4.2, sz * 9.2, 3);
      const fineNoise = fbm3D(sx * 28.0 + 1.1, sy * 28.0 - 5.4, sz * 28.0, 2);
      const microGrain = noise3D(sx * 76.0, sy * 76.0, sz * 76.0);
      const highlandRidge = ridged3D(
        sx * 5.6 + 1.4,
        sy * 5.6 - 2.1,
        sz * 5.6 + 0.5,
        3,
      );

      
      const warpX = (broadNoise - 0.5) * 0.23 + (midNoise - 0.5) * 0.085;
      const warpY =
        (fbm3D(sx * 2.6 - 4.5, sy * 2.6 + 2.9, sz * 2.6, 3) - 0.5) * 0.23 +
        (fineNoise - 0.5) * 0.035;
      const wx = sx + warpX;
      const wy = sy + warpY;

      let mareWeight = 0;
      let coolMineral = 0;
      for (let m = 0; m < LUNAR_MARIA.length; m++) {
        const mare = LUNAR_MARIA[m];
        const mx = wx - mare.x;
        const my = wy - mare.y;
        const cosR = Math.cos(mare.rot);
        const sinR = Math.sin(mare.rot);
        const rx = (mx * cosR + my * sinR) / mare.rx;
        const ry = (-mx * sinR + my * cosR) / mare.ry;
        const d2 = rx * rx + ry * ry;
        if (d2 < 1.32) {
          const falloff = clamp(1 - Math.sqrt(d2), 0, 1);
          const smooth = falloff * falloff * (3 - 2 * falloff);
          const w = smooth * mare.depth;
          if (w > mareWeight) {
            mareWeight = w;
            coolMineral = smooth * mare.mineralCool;
          }
        }
      }

      
      const imbDist = Math.hypot(sx + 0.22, sy + 0.35);
      const imbAng = Math.atan2(sy + 0.35, sx + 0.22);
      let mountainBoost = 0;
      if (imbDist > 0.21 && imbDist < 0.36 && imbAng > -0.35 && imbAng < 1.45) {
        const ringProfile = Math.exp(-Math.pow((imbDist - 0.285) / 0.032, 2));
        const angFade = Math.sin(clamp((imbAng + 0.35) / 1.8, 0, 1) * Math.PI);
        mountainBoost = ringProfile * angFade * (0.48 + 0.52 * highlandRidge);
      }

      
      let alb =
        0.82 +
        (broadNoise - 0.5) * 0.17 +
        (midNoise - 0.5) * 0.15 +
        (fineNoise - 0.5) * 0.12 +
        (microGrain - 0.5) * 0.08 -
        mareWeight * 0.96 +
        mountainBoost * 0.22;

      for (let r = 0; r < RAY_CRATERS.length; r++) {
        const rc = RAY_CRATERS[r];
        const rx = sx - rc.x;
        const ry = sy - rc.y;
        const dist = Math.sqrt(rx * rx + ry * ry);
        if (dist > rc.r * 0.84 && dist < 1.05) {
          const ang = Math.atan2(ry, rx);
          const streakA = Math.pow(
            0.5 + 0.5 * Math.cos(ang * rc.rayCount + rc.rayPhase),
            8,
          );
          const streakB = Math.pow(
            0.5 +
              0.5 *
                Math.cos(
                  ang * (rc.rayCount * 2 - 1) - rc.rayPhase * 1.65 + 0.55,
                ),
            10,
          );
          const fade =
            Math.exp(-dist * 2.55) * clamp((dist - rc.r * 0.8) * 18, 0, 1);
          const wispy = 0.42 + 0.58 * midNoise;
          alb +=
            rc.rayStrength * (streakA * 0.74 + streakB * 0.5) * fade * wispy;
        }
      }

      const highlandFactor = clamp(1 - mareWeight * 1.55, 0.14, 1);
      const h =
        (broadNoise - 0.5) * 0.46 * highlandFactor +
        (highlandRidge - 0.4) * 0.42 * highlandFactor +
        (midNoise - 0.5) * 0.26 * highlandFactor +
        (fineNoise - 0.5) * 0.16 +
        (microGrain - 0.5) * 0.08 -
        mareWeight * 0.48 +
        mountainBoost * 0.62;

      albedo[idx] = clamp(alb, 0.16, 1.06);
      mineral[idx] = clamp(
        (1 - mareWeight * 2.1) * 0.32 +
          (broadNoise - 0.5) * 0.3 -
          coolMineral * 0.95,
        -1,
        1,
      );
      height[idx] = h;
    }
  }

  
  for (let c = 0; c < LUNAR_CRATERS.length; c++) {
    const cr = LUNAR_CRATERS[c];
    const maxR = cr.r * 1.54;
    const minPx = Math.max(0, Math.floor(half + (cr.x - maxR) * radius) - 1);
    const maxPx = Math.min(
      bufSize - 1,
      Math.ceil(half + (cr.x + maxR) * radius) + 1,
    );
    const minPy = Math.max(0, Math.floor(half + (cr.y - maxR) * radius) - 1);
    const maxPy = Math.min(
      bufSize - 1,
      Math.ceil(half + (cr.y + maxR) * radius) + 1,
    );
    const maxD2 = maxR * maxR;

    for (let py = minPy; py <= maxPy; py++) {
      const rowOff = py * bufSize;
      for (let px = minPx; px <= maxPx; px++) {
        const idx = rowOff + px;
        if (!mask[idx]) continue;

        const cdx = sxArr[idx] - cr.x;
        const cdy = syArr[idx] - cr.y;
        const cdz = baseNz[idx] - cr.z;
        const d2 = cdx * cdx + cdy * cdy + cdz * cdz;
        if (d2 > maxD2) continue;

        const d = Math.sqrt(d2);
        const u = d / cr.r;

        if (u < 0.85) {
          const t = u / 0.85;
          const bowl = cr.r > 0.038 ? Math.pow(1 - t * t, 0.68) : 1 - t * t;
          height[idx] -= cr.depth * bowl;

          if (cr.hasCentralPeak && u < 0.23) {
            const pt = 1 - u / 0.23;
            height[idx] += cr.depth * 0.48 * pt * pt;
          }

          albedo[idx] = clamp(
            albedo[idx] + cr.brightFloor * (1 - t * 0.62),
            0.14,
            1.08,
          );
        } else {
          const rt = (u - 0.85) / 0.69;
          const rimProfile = Math.sin(clamp(rt, 0, 1) * Math.PI);
          const sharpRim = Math.pow(rimProfile, 1.65);
          height[idx] += cr.rim * sharpRim;
          albedo[idx] = clamp(albedo[idx] + 0.135 * sharpRim, 0.14, 1.08);
        }
      }
    }
  }

  
  const bumpStrength = 3.45 * (radius / 165);
  for (let py = 0; py < bufSize; py++) {
    const rowOff = py * bufSize;
    for (let px = 0; px < bufSize; px++) {
      const idx = rowOff + px;
      if (!mask[idx]) continue;

      if (px === 0 || px === bufSize - 1 || py === 0 || py === bufSize - 1) {
        nxArr[idx] = sxArr[idx];
        nyArr[idx] = syArr[idx];
        nzArr[idx] = baseNz[idx];
        continue;
      }

      const hL = mask[idx - 1] ? height[idx - 1] : height[idx];
      const hR = mask[idx + 1] ? height[idx + 1] : height[idx];
      const hU = mask[idx - bufSize] ? height[idx - bufSize] : height[idx];
      const hD = mask[idx + bufSize] ? height[idx + bufSize] : height[idx];

      const limbGuard = clamp(baseNz[idx] * 2.5, 0.12, 1);
      const gx = (hR - hL) * bumpStrength * limbGuard;
      const gy = (hD - hU) * bumpStrength * limbGuard;

      const pxN = sxArr[idx] - gx;
      const pyN = syArr[idx] - gy;
      const pzN = baseNz[idx];
      const invLen = 1 / Math.sqrt(pxN * pxN + pyN * pyN + pzN * pzN);

      nxArr[idx] = pxN * invLen;
      nyArr[idx] = pyN * invLen;
      nzArr[idx] = pzN * invLen;
    }
  }

  const field: BakedMoonField = {
    size: bufSize,
    radius,
    mask,
    edgeAlpha,
    albedo,
    mineral,
    height,
    sx: sxArr,
    sy: syArr,
    baseNz,
    nx: nxArr,
    ny: nyArr,
    nz: nzArr,
  };

  if (bakedMoonCache.size > 6) {
    bakedMoonCache.clear();
  }
  bakedMoonCache.set(bufSize, field);
  return field;
}

function renderNasaMoonToCanvas(
  canvas: HTMLCanvasElement,
  displayPx: number,
  illumination: number,
  isDark: boolean,
) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const bufSize = Math.max(240, Math.round(displayPx * dpr));

  if (canvas.width !== bufSize || canvas.height !== bufSize) {
    canvas.width = bufSize;
    canvas.height = bufSize;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const field = getBakedMoonField(bufSize);
  const half = bufSize * 0.5;
  const R = field.radius;
  const apertureR = bufSize * 0.49;
  const k = clamp(illumination, 0, 1);

  ctx.clearRect(0, 0, bufSize, bufSize);

  
  ctx.save();
  ctx.beginPath();
  ctx.arc(half, half, apertureR, 0, Math.PI * 2);
  ctx.clip();

  const skyGrad = ctx.createRadialGradient(
    half,
    half,
    R * 0.4,
    half,
    half,
    apertureR,
  );
  skyGrad.addColorStop(0, "#0b0910");
  skyGrad.addColorStop(0.7, "#050408");
  skyGrad.addColorStop(1, "#020204");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, bufSize, bufSize);

  
  let sSeed = 61923;
  const sRand = () => {
    sSeed = (Math.imul(sSeed, 1664525) + 1013904223) >>> 0;
    return sSeed / 4294967296;
  };
  for (let i = 0; i < 55; i++) {
    const sx = sRand() * bufSize;
    const sy = sRand() * bufSize;
    const dist = Math.hypot(sx - half, sy - half);
    if (dist < R * 1.025 || dist > apertureR * 0.965) continue;
    const mag = sRand();
    const sr = (0.3 + Math.pow(mag, 2.4) * 0.72) * dpr;
    const sAlpha = 0.18 + Math.pow(mag, 1.4) * 0.65;
    ctx.fillStyle = `rgba(244, 246, 255, ${sAlpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  
  const cosPhase = 2 * k - 1;
  const sinPhase = Math.sqrt(Math.max(0, 1 - cosPhase * cosPhase));
  const glowShiftX = -sinPhase * R * 0.22;
  const coronaAlpha = 0.06 + k * 0.18;
  const coronaGrad = ctx.createRadialGradient(
    half + glowShiftX,
    half - R * 0.04,
    R * 0.78,
    half + glowShiftX * 0.3,
    half,
    apertureR,
  );
  coronaGrad.addColorStop(0, `rgba(232, 236, 245, ${coronaAlpha.toFixed(3)})`);
  coronaGrad.addColorStop(
    0.55,
    `rgba(217, 178, 196, ${(coronaAlpha * 0.25).toFixed(3)})`,
  );
  coronaGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = coronaGrad;
  ctx.fillRect(0, 0, bufSize, bufSize);


  let lx: number;
  let ly: number;
  let lz: number;
  if (k >= 0.992) {
  
    lx = -0.17;
    ly = -0.1;
    lz = 0.98;
  } else {
    lx = -sinPhase;
    ly = -0.14 * sinPhase;
    lz = cosPhase;
    const lInv = 1 / Math.sqrt(lx * lx + ly * ly + lz * lz);
    lx *= lInv;
    ly *= lInv;
    lz *= lInv;
  }

  const moonCanvas = document.createElement("canvas");
  moonCanvas.width = bufSize;
  moonCanvas.height = bufSize;
  const mCtx = moonCanvas.getContext("2d");
  if (!mCtx) {
    ctx.restore();
    return;
  }

  const imgData = mCtx.createImageData(bufSize, bufSize);
  const rawR = new Float32Array(bufSize * bufSize);
  const rawG = new Float32Array(bufSize * bufSize);
  const rawB = new Float32Array(bufSize * bufSize);

  const sScale = R / 170;
  const shadowSteps = [1.2, 2.5, 4.1, 6.0, 8.2];
  const shadowGains = [5.4, 4.4, 3.6, 2.9, 2.2];

  
  const earthshineStrength = 0.055 + (1 - k) * 0.11;

  for (let py = 0; py < bufSize; py++) {
    const rowOff = py * bufSize;
    for (let px = 0; px < bufSize; px++) {
      const idx = rowOff + px;
      if (!field.mask[idx]) continue;

      const nzView = field.baseNz[idx];
      const baseDot = field.sx[idx] * lx + field.sy[idx] * ly + nzView * lz;
      const bumpDot =
        field.nx[idx] * lx + field.ny[idx] * ly + field.nz[idx] * lz;

      
      const sunVis = clamp((baseDot + 0.022) / 0.054, 0, 1);
      const smoothSun = sunVis * sunVis * (3 - 2 * sunVis);

      let directLight = 0;
      if (smoothSun > 0.001 && bumpDot > -0.03) {
        let shadowOcc = 0;
        if (baseDot < 0.78) {
          const h0 = field.height[idx];
          const elevSlope = Math.max(0.045, baseDot) * (25 / R);

          for (let s = 0; s < shadowSteps.length; s++) {
            const distPx = shadowSteps[s] * sScale;
            const spx = Math.round(px + lx * distPx);
            const spy = Math.round(py + ly * distPx);
            if (spx < 0 || spx >= bufSize || spy < 0 || spy >= bufSize) break;
            const sIdx = spy * bufSize + spx;
            if (!field.mask[sIdx]) break;
            const dh = field.height[sIdx] - h0 - elevSlope * distPx;
            if (dh > 0) {
              shadowOcc = Math.max(shadowOcc, dh * shadowGains[s]);
            }
          }
          shadowOcc = clamp(shadowOcc, 0, 0.92);
        }

        const clampedDot = Math.max(0.0001, bumpDot);
        
        const lommel =
          (clampedDot / (clampedDot + Math.max(0.1, nzView))) * 2.04;
        const lambert = Math.pow(clampedDot, 0.74);
        const oppBoost = 1 + Math.pow(k, 5) * 0.08;

        directLight =
          (lommel * 0.6 + lambert * 0.4) *
          smoothSun *
          (1 - shadowOcc) *
          oppBoost;
      }

      const limbFactor = 0.78 + 0.22 * Math.pow(nzView, 0.42);
      const alb = field.albedo[idx];
      const lit = directLight * alb * limbFactor;

      
      const minTint = field.mineral[idx];
      const surfR = 238 + minTint * 9;
      const surfG = 236 + minTint * 5;
      const surfB = 234 - minTint * 8;

      const es = earthshineStrength * alb * (0.38 + 0.62 * nzView);
      const rim = Math.pow(1 - nzView, 5.2) * (0.04 + (1 - k) * 0.28);

      let r = lit * surfR + es * 52 + rim * 228;
      let g = lit * surfG + es * 56 + rim * 224;
      let b = lit * surfB + es * 68 + rim * 236;

      
      r = r > 224 ? 224 + (r - 224) * 0.52 : r;
      g = g > 224 ? 224 + (g - 224) * 0.52 : g;
      b = b > 224 ? 224 + (b - 224) * 0.52 : b;

      rawR[idx] = clamp(r, 0, 255);
      rawG[idx] = clamp(g, 0, 255);
      rawB[idx] = clamp(b, 0, 255);
    }
  }

  
  const pixels = imgData.data;
  const sharpAmt = 0.42;
  for (let py = 0; py < bufSize; py++) {
    const rowOff = py * bufSize;
    for (let px = 0; px < bufSize; px++) {
      const idx = rowOff + px;
      if (!field.mask[idx]) continue;

      let outR = rawR[idx];
      let outG = rawG[idx];
      let outB = rawB[idx];

      if (
        px > 0 &&
        px < bufSize - 1 &&
        py > 0 &&
        py < bufSize - 1 &&
        field.mask[idx - 1] &&
        field.mask[idx + 1] &&
        field.mask[idx - bufSize] &&
        field.mask[idx + bufSize]
      ) {
        const avgR =
          (rawR[idx - 1] +
            rawR[idx + 1] +
            rawR[idx - bufSize] +
            rawR[idx + bufSize]) *
          0.25;
        const avgG =
          (rawG[idx - 1] +
            rawG[idx + 1] +
            rawG[idx - bufSize] +
            rawG[idx + bufSize]) *
          0.25;
        const avgB =
          (rawB[idx - 1] +
            rawB[idx + 1] +
            rawB[idx - bufSize] +
            rawB[idx + bufSize]) *
          0.25;

        outR = clamp(outR + (outR - avgR) * sharpAmt, 0, 255);
        outG = clamp(outG + (outG - avgG) * sharpAmt, 0, 255);
        outB = clamp(outB + (outB - avgB) * sharpAmt, 0, 255);
      }

      const pIdx = idx * 4;
      pixels[pIdx] = outR;
      pixels[pIdx + 1] = outG;
      pixels[pIdx + 2] = outB;
      pixels[pIdx + 3] = Math.round(field.edgeAlpha[idx] * 255);
    }
  }

  mCtx.putImageData(imgData, 0, 0);

  
  ctx.save();
  try {
    ctx.filter = `blur(${(8 * dpr).toFixed(1)}px)`;
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.2 + k * 0.22;
    ctx.drawImage(moonCanvas, 0, 0);
  } catch {}
  ctx.restore();
  ctx.drawImage(moonCanvas, 0, 0);
  ctx.restore();
  
  ctx.save();
  const ringR = apertureR - dpr * 0.65;
  ctx.beginPath();
  ctx.arc(half, half, ringR, 0, Math.PI * 2);
  ctx.strokeStyle = isDark
    ? "rgba(232, 180, 198, 0.32)"
    : "rgba(165, 95, 120, 0.34)";
  ctx.lineWidth = dpr * 1.1;
  ctx.stroke();
  ctx.restore();
}

function detectDarkSurface(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }
  const html = document.documentElement;
  const body = document.body;

  if (
    html.classList.contains("dark") ||
    body.classList.contains("dark") ||
    html.getAttribute("data-theme") === "dark" ||
    body.getAttribute("data-theme") === "dark"
  ) {
    return true;
  }

  if (
    html.classList.contains("light") ||
    html.getAttribute("data-theme") === "light"
  ) {
    return false;
  }

  try {
    const bg = window.getComputedStyle(body).backgroundColor;
    const match = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (match) {
      const r = Number(match[1]);
      const g = Number(match[2]);
      const b = Number(match[3]);
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      if (lum < 0.45) return true;
      if (lum > 0.55) return false;
    }
  } catch {}

  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

const SIZE_PRESETS = {
  sm: {
    canvasPx: 152,
    titleClass: "text-[15px]",
    subClass: "text-[9.5px]",
    padClass: "px-4 py-3.5",
  },
  md: {
    canvasPx: 236,
    titleClass: "text-[19px] sm:text-[20px]",
    subClass: "text-[10px]",
    padClass: "px-5 py-4",
  },
  lg: {
    canvasPx: 284,
    titleClass: "text-[22px] sm:text-[24px]",
    subClass: "text-[11px]",
    padClass: "px-6 py-5",
  },
} as const;

export default function MoonPhase({
  currentCycleDay,
  cycleLength = 28,
  periodLength = 5,
  lutealLength = 14,
  theme = "auto",
  size = "md",
  showPhaseMeta = true,
  className = "",
}: MoonPhaseProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [detectedDark, setDetectedDark] = useState(false);
  const [moonReady, setMoonReady] = useState(false);

  useEffect(() => {
    if (theme !== "auto") return;
    const sync = () => setDetectedDark(detectDarkSurface());
    sync();

    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme", "style"],
    });
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ["class", "data-theme", "style"],
    });

    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    mq?.addEventListener?.("change", sync);

    return () => {
      observer.disconnect();
      mq?.removeEventListener?.("change", sync);
    };
  }, [theme]);

  const isDark = theme === "dark" || (theme === "auto" && detectedDark);

  const phase = useMemo(
    () =>
      computeCycleMoonPhase(
        currentCycleDay,
        cycleLength,
        periodLength,
        lutealLength,
      ),
    [currentCycleDay, cycleLength, periodLength, lutealLength],
  );

  const dims = SIZE_PRESETS[size];
  const illuminationPct = Math.round(phase.illumination * 100);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rafId = window.requestAnimationFrame(() => {
      renderNasaMoonToCanvas(canvas, dims.canvasPx, phase.illumination, isDark);
      setMoonReady(true);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [dims.canvasPx, phase.illumination, isDark]);

  const cardPalette = useMemo(
    () =>
      isDark
        ? {
            cardBg:
              "linear-gradient(160deg, rgba(255, 255, 255, 0.04) 0%, rgba(12, 8, 15, 0.42) 100%)",
            cardBorder: "rgba(227, 166, 188, 0.22)",
            titleColor: "#f8f0f3",
            accentColor: "#e6adc2",
            dotInactive: "rgba(232, 204, 216, 0.2)",
            shadow:
              "0 20px 50px -12px rgba(0, 0, 0, 0.85), 0 0 36px -8px rgba(227, 166, 188, 0.22)",
          }
        : {
            cardBg:
              "linear-gradient(160deg, rgba(255, 250, 252, 0.96) 0%, rgba(246, 237, 241, 0.92) 100%)",
            cardBorder: "rgba(217, 144, 168, 0.36)",
            titleColor: "#261b20",
            accentColor: "#a55f78",
            dotInactive: "rgba(165, 95, 120, 0.2)",
            shadow:
              "0 20px 44px -14px rgba(24, 14, 22, 0.5), 0 0 28px -8px rgba(165, 95, 120, 0.22)",
          },
    [isDark],
  );

  return (
    <div
      style={{
        background: cardPalette.cardBg,
        borderColor: cardPalette.cardBorder,
      }}
      className={`inline-flex flex-col items-center justify-center rounded-[30px] border text-center transition-all duration-500 ${dims.padClass} ${className}`}
      role="region"
      aria-label={`Lunar Cycle Phase Day ${phase.dayOfCycle} of ${phase.cycleLength}: ${phase.poeticName}, ${phase.geometry}, ${illuminationPct}% illuminated`}
    >
      <div
        className="relative flex items-center justify-center rounded-full select-none shrink-0 transition-transform duration-500 hover:scale-[1.025] max-w-full"
        style={{
          width: dims.canvasPx,
          height: dims.canvasPx,
          boxShadow: cardPalette.shadow,
        }}
      >
        <canvas
          ref={canvasRef}
          style={{
            width: "100%",
            height: "100%",
          }}
          className={`block rounded-full transition-opacity duration-300 ${
            moonReady ? "opacity-100" : "opacity-0"
          }`}
        />
      </div>

      {showPhaseMeta && (
        <div className="mt-3.5 space-y-1 max-w-[260px]">
          <div
            style={{
              fontFamily: "'Georgia', 'Cambria', 'Times New Roman', serif",
              color: cardPalette.titleColor,
            }}
            className={`${dims.titleClass} font-normal italic tracking-tight leading-snug`}
          >
            {phase.poeticName}
          </div>
          <div
            style={{ color: cardPalette.accentColor }}
            className={`${dims.subClass} font-extrabold uppercase tracking-[0.14em] leading-tight`}
          >
            {phase.subtitle}
          </div>

          <div
            className="flex items-center justify-center gap-1.5 pt-1.5"
            aria-hidden="true"
          >
            {[1, 2, 3, 4, 5, 6, 7].map((idx) => {
              const active = idx === phase.stageIndex;
              return (
                <span
                  key={idx}
                  style={{
                    backgroundColor: active
                      ? cardPalette.accentColor
                      : cardPalette.dotInactive,
                  }}
                  className={`rounded-full transition-all duration-300 ${
                    active ? "w-4 h-1.5" : "w-1.5 h-1.5"
                  }`}
                />
              );
            })}
            <span
              style={{ color: cardPalette.accentColor }}
              className="text-[9.5px] font-bold tracking-wider ml-1 opacity-85 tabular-nums"
            >
              {illuminationPct}%
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
