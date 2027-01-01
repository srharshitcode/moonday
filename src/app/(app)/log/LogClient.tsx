"use client";

import {
  useOfflineResilience,
  SaveStatusBadge,
  NetworkStatusBanner,
} from "@/components/NetworkResilience";
import { getLocalDraft } from "@/utils/offlineSync";
import { buildSyncTimestamps } from "@/utils/offlineTimestamps";
import { useRouter } from "next/navigation";
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { format, subDays, addDays, parseISO } from "date-fns";
import { createClient } from "@/utils/supabase/client";
import {
  ChevronDown,
  ChevronUp,
  Check,
  Plus,
  Copy,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Droplet,
  Smile,
  Activity,
  Wind,
  Coffee,
  Heart,
  AlignLeft,
  CheckCircle2,
  Calendar as CalendarIcon,
  Sparkles,
  Lock,
  Palette,
  Search,
  X,
  Bold,
  Italic,
  Underline,
  Link as LinkIcon,
  List,
  Type,
  Highlighter,
  RemoveFormatting,
} from "lucide-react";

const LOCAL_NOTES_KEY = "moonday_partner_notes";
const LOCAL_ACTIVITY_KEY = "moonday_activity_entries";
const LOCAL_INTIMACY_KEY = "moonday_intimacy_entries";
const LOCAL_PENDING_SIDE_KEY = "moonday_pending_side_syncs";

interface SideSyncResult {
  ok: boolean;
  offline?: boolean;
  error?: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return null;
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : trimmed.includes(":") && !/^[^/\s]+:\d+/.test(trimmed)
      ? ""
      : `https://${trimmed}`;
  if (!candidate) return null;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

function sanitizePastedHtml(dirty: string): string {
  if (!dirty) return "";
  if (typeof DOMParser === "undefined") {
    return escapeHtml(stripHtmlToPlainText(dirty));
  }
  const doc = new DOMParser().parseFromString(dirty, "text/html");
  doc.body
    .querySelectorAll("script, style, meta, link, iframe, object, embed")
    .forEach((n) => n.remove());
  doc.body.querySelectorAll<HTMLElement>("*").forEach((el) => {
    Array.from(el.attributes).forEach((attr) => {
      const name = attr.name.toLowerCase();
      if (name.startsWith("on")) {
        el.removeAttribute(attr.name);
      } else if (name === "href" || name === "src") {
        const val = attr.value.trim();
        if (/^(javascript|vbscript|data):/i.test(val)) {
          el.removeAttribute(attr.name);
        }
      }
    });
    el.style.removeProperty("background");
    el.style.removeProperty("background-color");
    if (!el.getAttribute("style")?.trim()) {
      el.removeAttribute("style");
    }
  });
  return doc.body.innerHTML;
}

function parseValidDateParam(raw: string | null): string | null {
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const parsed = parseISO(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return format(parsed, "yyyy-MM-dd") === raw ? raw : null;
}

function splitCsvRespectingQuotes(input: string): string[] {
  const parts: string[] = [];
  let current = "";
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === "\\" && i + 1 < input.length) {
        current += ch + input[i + 1];
        i++;
        continue;
      }
      if (ch === quote) {
        quote = null;
      }
      current += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
    } else if (ch === ",") {
      parts.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  parts.push(current);
  return parts;
}

function setSidePending(
  userId: string,
  table: "husband_notes" | "activity_entries" | "intimacy_entries",
  dateStr: string,
  pending: boolean,
) {
  if (typeof window === "undefined" || !userId || !dateStr) return;
  try {
    const key = `${LOCAL_PENDING_SIDE_KEY}_${userId}`;
    const existing: Record<string, boolean> = JSON.parse(
      localStorage.getItem(key) || "{}",
    );
    const itemKey = `${table}:${dateStr}`;
    if (pending) {
      existing[itemKey] = true;
    } else {
      delete existing[itemKey];
    }
    localStorage.setItem(key, JSON.stringify(existing));
  } catch {
    // Ignore storage errors
  }
}

function isSidePending(
  userId: string,
  table: "husband_notes" | "activity_entries" | "intimacy_entries",
  dateStr: string,
): boolean {
  if (typeof window === "undefined" || !userId || !dateStr) return false;
  try {
    const key = `${LOCAL_PENDING_SIDE_KEY}_${userId}`;
    const existing: Record<string, boolean> = JSON.parse(
      localStorage.getItem(key) || "{}",
    );
    return Boolean(existing[`${table}:${dateStr}`]);
  } catch {
    return false;
  }
}

interface LocalActivityRecord {
  activities: string[];
  duration: string;
  intensity: string;
}

interface LocalIntimacyRecord {
  activities: string[];
  libido: string;
  orgasm: boolean | null;
}
interface SupabaseFlexibleRow {
  id?: string | number;
  user_id?: string;
  date?: string | null;
  entry_date?: string | null;
  log_date?: string | null;
  content?: string | null;
  activities?: unknown;
  activity?: unknown;
  activity_type?: unknown;
  duration_minutes?: number | string | null;
  perceived_intensity?: string | null;
  intensity?: string | null;
  libido_level?: string | null;
  libido_intensity?: string | null;
  orgasm_reached?: boolean | null;
  notes?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
}
interface DailyLogRecord {
  id?: string;
  user_id?: string;
  log_date?: string;
  is_period_start?: boolean | null;
  is_period_end?: boolean | null;
  is_spotting?: boolean | null;
  flow?: string | null;
  period_color?: string | null;
  period_color_hex?: string | null;
  mood?: unknown;
  symptoms?: unknown;
  cravings?: string | null;
  discharge?: string | null;
  discharge_consistency?: string | null;
  discharge_amount?: string | null;
  discharge_odor?: string | null;
  what_you_need_note?: string | null;
  note?: string | null;
  husband_note?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
}

function stripHtmlToPlainText(html: string): string {
  if (!html) return "";
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\u200B/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n+ */g, "\n")
    .trim();
}
function normalizeRichHtml(html: string): string | null {
  return stripHtmlToPlainText(html) ? html.trim() : null;
}
function cleanArrayToken(raw: string): string {
  return raw
    .replace(/\\"/g, '"')
    .replace(/\\'/g, "'")
    .replace(/^[\s[\]{}"'\\]+/, "")
    .replace(/[\s[\]{}"'\\]+$/, "")
    .trim();
}
function parseStringArray(val: unknown, depth = 0): string[] {
  if (val === null || val === undefined || depth > 5) return [];
  const collected: string[] = [];
  const pushToken = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    if (
      (trimmed.startsWith("[") && trimmed.endsWith("]")) ||
      (trimmed.startsWith('"') && trimmed.endsWith('"'))
    ) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          parseStringArray(parsed, depth + 1).forEach((x) => collected.push(x));
          return;
        }
        if (typeof parsed === "string") {
          const inner = parsed.trim();
          if (inner.startsWith("[") || inner.startsWith("{")) {
            parseStringArray(inner, depth + 1).forEach((x) =>
              collected.push(x),
            );
            return;
          }
          const cleaned = cleanArrayToken(inner);
          if (cleaned) collected.push(cleaned);
          return;
        }
      } catch {
        // Fall through to token cleanup
      }
    }
    const cleaned = cleanArrayToken(trimmed);
    if (cleaned) {
      collected.push(cleaned);
    }
  };
  if (Array.isArray(val)) {
    for (const item of val) {
      if (item === null || item === undefined) continue;
      if (Array.isArray(item)) {
        parseStringArray(item, depth + 1).forEach((x) => collected.push(x));
      } else {
        pushToken(String(item));
      }
    }
  } else if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed || trimmed === "[]" || trimmed === "{}") return [];
    if (
      (trimmed.startsWith("[") && trimmed.endsWith("]")) ||
      (trimmed.startsWith('"') && trimmed.endsWith('"'))
    ) {
      try {
        const parsed = JSON.parse(trimmed);
        return parseStringArray(parsed, depth + 1);
      } catch {
        // Fall through to bracket-stripping CSV parse
      }
    }
    const unwrapped = trimmed.replace(/^[\[{]+|[\]}]+$/g, "").trim();
    if (!unwrapped) return [];
    const quoteCount = (unwrapped.match(/"/g) || []).length;
    const parts =
      quoteCount % 2 === 0
        ? splitCsvRespectingQuotes(unwrapped)
        : unwrapped.split(",");
    parts.forEach((part) => pushToken(part));
  }
  const seen = new Set<string>();
  const deduped: string[] = [];
  for (const item of collected) {
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(item);
    }
  }
  return deduped;
}
function canonicalizeSelectionList(
  rawItems: string[],
  catalog: readonly string[],
  extraAllowed: readonly string[] = [],
): string[] {
  const lookup = new Map<string, string>();
  for (const entry of [...extraAllowed, ...catalog]) {
    lookup.set(entry.toLowerCase(), entry);
  }
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of rawItems) {
    const cleaned = cleanArrayToken(raw);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    const canonical = lookup.get(key) || cleaned;
    const canonicalKey = canonical.toLowerCase();
    if (!seen.has(canonicalKey)) {
      seen.add(canonicalKey);
      result.push(canonical);
    }
  }
  return result;
}
function parseCravingItems(html: string): string[] {
  const plain = stripHtmlToPlainText(html);
  if (!plain) return [];
  const seen = new Set<string>();
  const items: string[] = [];
  plain
    .split(/[,\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .forEach((entry) => {
      const key = entry.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        items.push(entry);
      }
    });
  return items;
}
function appendItemToRichHtml(currentHtml: string, item: string): string {
  const plain = stripHtmlToPlainText(currentHtml);
  const safeItem = escapeHtml(item);
  if (!plain) {
    return safeItem;
  }
  if (typeof DOMParser === "undefined") {
    const addition = /,\s+$/.test(currentHtml)
      ? safeItem
      : /,\s*$/.test(currentHtml)
        ? ` ${safeItem}`
        : `, ${safeItem}`;
    return `${currentHtml.trim()}${addition}`;
  }
  const doc = new DOMParser().parseFromString(currentHtml, "text/html");
  const rawTail = doc.body.textContent || "";
  const exactAddition = /,\s+$/.test(rawTail)
    ? item
    : /,\s*$/.test(rawTail)
      ? ` ${item}`
      : `, ${item}`;
  const target = doc.body.lastElementChild;
  if (
    target &&
    (target.tagName === "P" || target.tagName === "DIV") &&
    !target.getAttribute("style")?.trim() &&
    stripHtmlToPlainText(target.innerHTML)
  ) {
    target.appendChild(doc.createTextNode(exactAddition));
  } else {
    doc.body.appendChild(doc.createTextNode(exactAddition));
  }
  return doc.body.innerHTML;
}

function removeItemFromCravingHtml(currentHtml: string, item: string): string {
  const targetLower = item.trim().toLowerCase();
  if (!targetLower) return currentHtml;
  if (typeof DOMParser === "undefined") {
    const remaining = parseCravingItems(currentHtml).filter(
      (entry) => entry.toLowerCase() !== targetLower,
    );
    return escapeHtml(remaining.join(", "));
  }
  const doc = new DOMParser().parseFromString(currentHtml, "text/html");
  const normalizeTextSeparators = () => {
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    let curr = walker.nextNode();
    while (curr) {
      nodes.push(curr as Text);
      curr = walker.nextNode();
    }
    const nonEmpty = nodes.filter((n) => (n.nodeValue || "").length > 0);
    // Remove leading/trailing stray commas at the whole-field level
    for (const n of nonEmpty) {
      const cleaned = (n.nodeValue || "")
        .replace(/,\s*,+/g, ", ")
        .replace(/[ \t]{2,}/g, " ");
      if (cleaned !== n.nodeValue) n.nodeValue = cleaned;
    }
    const live = Array.from(doc.body.childNodes);
    while (live.length > 0) {
      const first = doc.body.firstChild;
      if (first?.nodeType === Node.TEXT_NODE) {
        const next = (first.nodeValue || "").replace(/^[\s,]+/, "");
        if (next === first.nodeValue) break;
        first.nodeValue = next;
        if (next === "") {
          first.remove();
          live.shift();
          continue;
        }
      }
      break;
    }
    while (doc.body.lastChild) {
      const last = doc.body.lastChild;
      if (last.nodeType === Node.TEXT_NODE) {
        const next = (last.nodeValue || "").replace(/[\s,]+$/, "");
        if (next === last.nodeValue) break;
        last.nodeValue = next;
        if (next === "") {
          last.remove();
          continue;
        }
      }
      break;
    }
  };

  // Match item across text segments bounded by commas or newlines while preserving surrounding tags
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const segments: Array<{
    node: Text;
    start: number;
    end: number;
    text: string;
  }> = [];
  let flatText = "";
  let node = walker.nextNode();
  while (node) {
    const t = node as Text;
    const val = t.nodeValue || "";
    if (val.length > 0) {
      segments.push({ node: t, start: flatText.length, end: flatText.length + val.length, text: val });
      flatText += val;
    }
    node = walker.nextNode();
  }

  const removeRange = (absStart: number, absEnd: number) => {
    for (const seg of segments) {
      if (seg.end <= absStart || seg.start >= absEnd) continue;
      const localStart = Math.max(0, absStart - seg.start);
      const localEnd = Math.min(seg.text.length, absEnd - seg.start);
      const v = seg.node.nodeValue || "";
      const offsetDiff = seg.text.length - v.length;
      const s = Math.max(0, localStart - offsetDiff);
      const e = Math.max(s, localEnd - offsetDiff);
      seg.node.nodeValue = v.slice(0, s) + v.slice(e);
    }
  };

  // Split flat text into comma/newline tokens keeping their exact offsets
  const tokenRegex = /[^,\n]+/g;
  const toRemove: Array<[number, number]> = [];
  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(flatText)) !== null) {
    const rawToken = match[0];
    if (rawToken.trim().toLowerCase() === targetLower) {
      let rs = match.index;
      let re = match.index + rawToken.length;
      const before = flatText.slice(0, rs);
      const after = flatText.slice(re);
      const leadMatch = before.match(/[ \t]*,[ \t]*$/);
      const trailMatch = after.match(/^[ \t]*,[ \t]*/);
      if (leadMatch && trailMatch) {
        // Middle item: drop the leading comma (and spaces) so the trailing ", " remains cleanly
        rs -= leadMatch[0].length;
      } else if (trailMatch) {
        re += trailMatch[0].length;
      } else if (leadMatch) {
        rs -= leadMatch[0].length;
      }
      toRemove.push([rs, re]);
    }
  }
  for (let i = toRemove.length - 1; i >= 0; i--) {
    removeRange(toRemove[i][0], toRemove[i][1]);
  }

  // Prune inline elements left completely empty by the removal
  doc.body
    .querySelectorAll("b, strong, i, em, u, span, a, font")
    .forEach((el) => {
      if (!el.textContent?.trim() && !el.querySelector("br")) {
        el.remove();
      }
    });
  // Clean stray separators directly inside block children too
  doc.body.querySelectorAll("p, div").forEach((block) => {
    if (!stripHtmlToPlainText(block.innerHTML)) {
      block.remove();
    }
  });
  normalizeTextSeparators();
  return stripHtmlToPlainText(doc.body.innerHTML) ? doc.body.innerHTML : "";
}

function saveLocalPartnerNote(
  userId: string,
  dateStr: string,
  content: string,
) {
  if (typeof window === "undefined" || !userId || !dateStr) return;
  try {
    const key = `${LOCAL_NOTES_KEY}_${userId}`;
    const existing = JSON.parse(localStorage.getItem(key) || "{}");
    if (stripHtmlToPlainText(content)) {
      existing[dateStr] = content.trim();
    } else {
      delete existing[dateStr];
    }
    localStorage.setItem(key, JSON.stringify(existing));
  } catch {
    // Ignore storage errors
  }
}

function getLocalPartnerNote(userId: string, dateStr: string): string {
  if (typeof window === "undefined" || !userId || !dateStr) return "";
  try {
    const key = `${LOCAL_NOTES_KEY}_${userId}`;
    const existing = JSON.parse(localStorage.getItem(key) || "{}");
    return existing[dateStr] || "";
  } catch {
    return "";
  }
}

function saveLocalActivity(
  userId: string,
  dateStr: string,
  record: LocalActivityRecord | null,
) {
  if (typeof window === "undefined" || !userId || !dateStr) return;
  try {
    const key = `${LOCAL_ACTIVITY_KEY}_${userId}`;
    const existing = JSON.parse(localStorage.getItem(key) || "{}");
    if (
      record &&
      (record.activities.length > 0 ||
        record.duration.trim() !== "" ||
        record.intensity !== "")
    ) {
      existing[dateStr] = record;
    } else {
      delete existing[dateStr];
    }
    localStorage.setItem(key, JSON.stringify(existing));
  } catch {
    // Ignore storage errors
  }
}

function getLocalActivity(
  userId: string,
  dateStr: string,
): LocalActivityRecord | null {
  if (typeof window === "undefined" || !userId || !dateStr) return null;
  try {
    const key = `${LOCAL_ACTIVITY_KEY}_${userId}`;
    const existing = JSON.parse(localStorage.getItem(key) || "{}");
    return existing[dateStr] || null;
  } catch {
    return null;
  }
}

function saveLocalIntimacy(
  userId: string,
  dateStr: string,
  record: LocalIntimacyRecord | null,
) {
  if (typeof window === "undefined" || !userId || !dateStr) return;
  try {
    const key = `${LOCAL_INTIMACY_KEY}_${userId}`;
    const existing = JSON.parse(localStorage.getItem(key) || "{}");
    if (
      record &&
      (record.activities.length > 0 ||
        record.libido !== "" ||
        record.orgasm !== null)
    ) {
      existing[dateStr] = record;
    } else {
      delete existing[dateStr];
    }
    localStorage.setItem(key, JSON.stringify(existing));
  } catch {

    // Ignore storage errors

  }
}

function getLocalIntimacy(
  userId: string,
  dateStr: string,
): LocalIntimacyRecord | null {
  if (typeof window === "undefined" || !userId || !dateStr) return null;
  try {
    const key = `${LOCAL_INTIMACY_KEY}_${userId}`;
    const existing = JSON.parse(localStorage.getItem(key) || "{}");
    return existing[dateStr] || null;
  } catch {
    return null;
  }
}

function parseIntimacyRow(row: SupabaseFlexibleRow): LocalIntimacyRecord {
  const hasActivitiesCol =
    row?.activities !== undefined &&
    row?.activities !== null &&
    String(row.activities).trim() !== "";
  const parsedFromActivities = hasActivitiesCol
    ? parseStringArray(row.activities)
    : [];
  const parsedFromLegacy = parseStringArray(row?.activity).filter(
    (item) => item.toLowerCase() !== "intimacy logged",
  );
  const rawActs = canonicalizeSelectionList(
    parsedFromActivities.length > 0 ? parsedFromActivities : parsedFromLegacy,
    INTIMACY_ACTS,
  );
  let parsedOrgasm: boolean | null =
    typeof row?.orgasm_reached === "boolean" ? row.orgasm_reached : null;
  if (parsedOrgasm === null && typeof row?.notes === "string" && row.notes) {
    try {
      const meta = JSON.parse(row.notes);
      if (typeof meta?.orgasm_reached === "boolean") {
        parsedOrgasm = meta.orgasm_reached;
      }
    } catch {
      // Notes is plain text, ignore
    }
  }
  return {
    activities: rawActs,
    libido: (row?.libido_level || row?.libido_intensity || "").trim(),
    orgasm: parsedOrgasm,
  };
}
function parseIntimacyRows(rows: SupabaseFlexibleRow[]): LocalIntimacyRecord {
  const actList: string[] = [];
  let libido = "";
  let orgasm: boolean | null = null;
  for (const row of rows) {
    const parsed = parseIntimacyRow(row);
    actList.push(...parsed.activities);
    if (!libido && parsed.libido) libido = parsed.libido;
    if (orgasm === null && parsed.orgasm !== null) orgasm = parsed.orgasm;
  }
  return {
    activities: canonicalizeSelectionList(actList, INTIMACY_ACTS),
    libido,
    orgasm,
  };
}
function parseActivityRows(rows: SupabaseFlexibleRow[]): LocalActivityRecord {
  const actList: string[] = [];
  let duration = "";
  let intensity = "";
  for (const row of rows) {
    const hasActivitiesCol =
      row?.activities !== undefined &&
      row?.activities !== null &&
      String(row.activities).trim() !== "";
    const parsedFromActivities = hasActivitiesCol
      ? parseStringArray(row.activities)
      : [];
    const parsedFromLegacy = parseStringArray(row?.activity_type).filter(
      (item) => item.toLowerCase() !== "activity logged",
    );
    actList.push(
      ...(parsedFromActivities.length > 0
        ? parsedFromActivities
        : parsedFromLegacy),
    );
    if (
      duration === "" &&
      row?.duration_minutes !== null &&
      row?.duration_minutes !== undefined
    ) {
      duration = String(row.duration_minutes);
    }
    if (intensity === "" && (row?.perceived_intensity || row?.intensity)) {
      intensity = String(row.perceived_intensity || row.intensity).trim();
    }
  }
  return {
    activities: canonicalizeSelectionList(actList, ACTIVITIES),
    duration,
    intensity,
  };
}

const COLORS = [
  { name: "Pure Red", hex: "#FF0000" },
  { name: "Candy Apple Red", hex: "#FF0800" },
  { name: "Fresh Blood", hex: "#DF0000" },
  { name: "Scarlet", hex: "#FF2400" },
  { name: "Imperial Red", hex: "#ED2939" },
  { name: "Bright Red", hex: "#EE204D" },
  { name: "Cadmium Red", hex: "#E30022" },
  { name: "True Red", hex: "#C40233" },
  { name: "Crimson", hex: "#DC143C" },
  { name: "Vermilion", hex: "#E34234" },
  { name: "Cardinal Red", hex: "#C41E3A" },
  { name: "Amaranth", hex: "#E52B50" },
  { name: "Venetian Red", hex: "#C80815" },
  { name: "Rose Red", hex: "#C21E56" },
  { name: "Ruby Red", hex: "#9B111E" },
  { name: "Deep Blood Red", hex: "#8A0303" },
  { name: "Firebrick", hex: "#B22222" },
  { name: "Indian Red", hex: "#CD5C5C" },
  { name: "Blood Red", hex: "#660000" },
  { name: "Dark Red", hex: "#8B0000" },
  { name: "Maroon", hex: "#800000" },
  { name: "Carmine", hex: "#960018" },
  { name: "Nationals Red", hex: "#AB0003" },
  { name: "Sangria", hex: "#92000A" },
  { name: "Oklahoma Crimson", hex: "#841617" },
  { name: "Cranberry", hex: "#9E003A" },
  { name: "Garnet", hex: "#733635" },
  { name: "Garnet Rose", hex: "#9E4244" },
  { name: "Claret", hex: "#7F1734" },
  { name: "Claret Rose", hex: "#A23B55" },
  { name: "Barn Red", hex: "#7C1D2D" },
  { name: "Brick Red", hex: "#8B3A3A" },
  { name: "Brown Red", hex: "#8A3324" },
  { name: "Burgundy", hex: "#800020" },
  { name: "Wine", hex: "#722F37" },
  { name: "Merlot", hex: "#730039" },
  { name: "Bordeaux", hex: "#4C1C24" },
  { name: "Deep Wine", hex: "#4B001F" },
  { name: "Jam", hex: "#60100B" },
  { name: "Dark Cherry", hex: "#5D001E" },
  { name: "Black Cherry", hex: "#3B000B" },
  { name: "Rose Wood", hex: "#65000B" },
  { name: "Oxblood", hex: "#4A0000" },
  { name: "Pale Pink", hex: "#FADADD" },
  { name: "Light Pink", hex: "#F7CAC9" },
  { name: "Rose Quartz", hex: "#F7CAC9" },
  { name: "Pink Beige", hex: "#D8A39D" },
  { name: "Dusty Pink", hex: "#D8A7A7" },
  { name: "Tea Rose", hex: "#F4C2C2" },
  { name: "Bright Pink", hex: "#FFB6C1" },
  { name: "Salmon Pink", hex: "#FF9999" },
  { name: "Coral Pink", hex: "#F88379" },
  { name: "Light Coral", hex: "#F08080" },
  { name: "Rose Pink", hex: "#F7A8B8" },
  { name: "Blush Pink", hex: "#DE5D83" },
  { name: "Raspberry", hex: "#D21F3C" },
  { name: "Burnt Sienna", hex: "#E97451" },
  { name: "Terracotta", hex: "#E2725B" },
  { name: "Rust", hex: "#B7410E" },
  { name: "Rust Red", hex: "#B7410E" },
  { name: "Cinnamon", hex: "#D2691E" },
  { name: "Copper", hex: "#B87333" },
  { name: "Mahogany", hex: "#C04000" },
  { name: "Sienna", hex: "#A0522D" },
  { name: "Chestnut", hex: "#954535" },
  { name: "Light Brown", hex: "#B5651D" },
  { name: "Cocoa", hex: "#875F5A" },
  { name: "Coffee Brown", hex: "#6F4E37" },
  { name: "Dark Brown", hex: "#5C4033" },
  { name: "Chocolate Brown", hex: "#4A2F1D" },
  { name: "Muted Rose", hex: "#C08081" },
  { name: "Dusty Rose", hex: "#DCAE96" },
  { name: "Smoky Rose", hex: "#A56B73" },
  { name: "Mauve", hex: "#B784A7" },
  { name: "Berry", hex: "#990F4B" },
  { name: "Dark Raspberry", hex: "#872657" },
  { name: "Mulberry", hex: "#70193D" },
  { name: "Plum", hex: "#673147" },
  { name: "Aubergine", hex: "#580F41" },
  { name: "Black", hex: "#2B1B17" },
  { name: "Grey", hex: "#808080" },
];

const MOODS = [
  "Normal",
  "Calm",
  "Happy",
  "Sad",
  "Confused",
  "Anxious",
  "Irritable",
  "Hyperactive",
  "Tired",
  "Emotional",
  "Crying",
  "Peaceful",
  "Content",
  "Excited",
  "Affectionate",
  "Playful",
  "Lonely",
  "Overwhelmed",
  "Stressed",
  "Angry",
  "Frustrated",
  "Restless",
  "Sensitive",
  "Tearful",
  "Hopeful",
  "Motivated",
  "Unmotivated",
  "Insecure",
  "Confident",
  "Numb",
  "Disappointed",
  "Grateful",
  "Relaxed",
  "Bored",
  "Joyful",
  "Proud",
  "Inspired",
  "Curious",
  "Homesick",
  "Rejected",
  "Panicky",
  "Tense",
  "Annoyed",
  "Resentful",
  "Impatient",
  "Indecisive",
  "Distracted",
  "Forgetful",
  "Drained",
  "Exhausted",
  "Guilty",
  "Embarrassed",
  "Vulnerable",
  "Frisky",
  "Flirty",
  "Sensual",
  "Optimistic",
  "Pessimistic",
  "Apathetic",
  "Nostalgic",
  "Zen",
  "Empowered",
  "Euphoric",
  "Creative",
  "Productive",
  "Energetic",
  "Chatty",
  "Nurturing",
  "Cuddly",
  "Sociable",
  "Clingy",
  "Weepy",
  "Sluggish",
  "Burned Out",
  "Anti-social",
  "Withdrawn",
  "Overthinking",
  "Snappy",
  "Defensive",
  "Agitated",
  "Fierce",
  "Foggy",
  "Zoned Out",
  "Dissociated",
  "Reflective",
  "Moody",
];

const SYMPTOMS = {
  "Menstrual/Pelvic Pain": [
    "Cramps",
    "Mild cramps",
    "Moderate cramps",
    "Severe cramps",
    "Debilitating cramps",
    "Abdominal pain",
    "Pelvic pain",
    "Lower-back pain",
    "Backache",
    "Lower back spasms",
    "Heavy-feeling pelvis",
    "Painful bowel movements",
    "Ovary pain",
    "Vulvar pain",
    "Labia sensitivity",
    "Uterine spasms",
    "Pelvic pressure",
    "Shooting pelvic pain",
    "Thigh aches",
    "Round ligament pain",
  ],
  "General Pain": [
    "Headache",
    "Tension headache",
    "Cluster headache",
    "Migraine",
    "Migraine aura",
    "Body aches",
    "Muscle pain",
    "Joint pain",
    "Tender breasts",
    "Breast swelling",
    "Breast heaviness",
    "Nipple tenderness",
    "Neck pain",
    "Shoulder pain",
    "Leg cramps",
    "Joint stiffness",
  ],
  Digestive: [
    "Bloating",
    "Severe bloating",
    "Gas",
    "Nausea",
    "Vomiting",
    "Diarrhea",
    "Period poops",
    "Constipation",
    "Appetite change",
    "Increased appetite",
    "Reduced appetite",
    "Indigestion",
    "Heartburn",
    "Acid reflux",
    "Food aversion",
    "Stomach cramps",
    "Gurgling stomach",
  ],
  "Energy/Sleep": [
    "Fatigue",
    "Lethargy",
    "Low energy",
    "Weakness",
    "Sleepiness",
    "Insomnia",
    "Poor sleep",
    "Disrupted sleep",
    "Restless legs",
    "Frequent waking",
    "Vivid dreams",
    "Nightmares",
    "Difficulty falling asleep",
    "Oversleeping",
    "Afternoon crash",
  ],
  Neurological: [
    "Dizziness",
    "Light-headedness",
    "Vertigo",
    "Brain fog",
    "Difficulty concentrating",
    "Forgetfulness",
    "Word-finding difficulty",
    "Memory lapses",
    "Sensitivity to light",
    "Sensitivity to sound",
    "Sensory overload",
    "Ringing ears",
    "Clumsiness",
    "Sluggishness",
    "Tingling",
    "Numbness",
    "Poor coordination",
    "Disorientation",
    "Motion sickness",
  ],
  "Skin/Body": [
    "Acne",
    "Cystic acne",
    "Whiteheads",
    "Oily skin",
    "Dry skin",
    "Dull skin",
    "Dry eyes",
    "Hot flashes",
    "Night sweats",
    "Sweating",
    "Chills",
    "Fever",
    "Water retention",
    "Puffy face",
    "Swollen fingers",
    "Swollen ankles",
    "Hair thinning",
    "Greasy hair",
    "Brittle nails",
    "Body odor changes",
    "Increased body hair",
  ],
  "Urinary/Vaginal": [
    "Vaginal itching",
    "Vaginal dryness",
    "Vulvar swelling",
    "Urinary discomfort",
    "Painful urination",
    "Urinary frequency",
    "Pain during sex",
    "Unusual discharge",
    "Strong odor",
    "Spotting between periods",
    "Yeast infection symptoms",
    "UTI symptoms",
  ],
  "Emotional & Mental": [
    "Mood swings",
    "Irritability",
    "Anxiety",
    "Sadness",
    "Depressive thoughts",
    "Tearfulness",
    "Feeling overwhelmed",
    "Paranoia",
    "Intrusive thoughts",
    "Rejection sensitive",
    "Apathy",
    "Loss of interest",
    "Body image issues",
  ],
  "Immunity & Cold": [
    "Sore throat",
    "Runny nose",
    "Cough",
    "Congestion",
    "Sneezing",
    "Swollen lymph nodes",
    "Allergy flare-ups",
    "Asthma flare-ups",
  ],
};
const ALL_SYMPTOMS_FLAT: readonly string[] = Object.values(SYMPTOMS).flat();

const CRAVINGS = [
  "Sweet",
  "Chocolate",
  "Dark Chocolate",
  "Salty",
  "Spicy",
  "Sour",
  "Crunchy snacks",
  "Savory snacks",
  "Dairy",
  "Beverages",
  "Energy drinks",
  "Caffeinated drinks",
  "Indulgent desserts",
  "Warm soups",
  "Light salads",
  "Rich sauces",
  "Baked goods",
  "Savory",
  "Fast food",
  "Comfort food",
  "Fruit",
  "Cold drinks",
  "Hot drinks",
  "Tea",
  "Coffee",
  "Carbs",
  "Ice cream",
  "Pastries",
  "Cheese",
  "Meat",
  "Fried food",
  "Vegetables",
  "Juice",
  "Water",
  "Crunchy",
  "Chewy",
  "Breads",
  "Pasta",
  "Chips",
  "Candy",
  "Noodles",
  "Hydra",
  "Mithai",
  "Jalebi",
  "Gulab Jamun",
  "Rasgulla",
  "Chaat",
  "Pani Puri",
  "Golgappa",
  "Samosa",
  "Maggi",
  "Vada Pav",
  "Dosa",
  "Biryani",
  "Namkeen",
  "Bhujia",
  "Pickles",
  "Achar",
  "Tamarind",
  "Imli",
  "Raw Mango",
  "Kaccha Aam",
  "Citrus fruits",
  "Rice dishes",
  "Peanut butter",
  "French fries",
  "Red meat",
  "Chai",
  "Masala Chai",
];

const DISCHARGE_TYPES = [
  "No discharge",
  "Creamy",
  "Watery",
  "Yellow-Bright",
  "Sticky",
  "Egg-white",
  "Spotting",
  "Unusual",
  "Clumpy white",
  "Gray",
  "Milky",
  "Clumpy",
  "Quick-drying",
  "Thick",
  "Lotion-like",
  "Clear",
  "Cloudy",
  "Yellowish",
  "Brownish",
  "Pinkish",
  "Blood-tinged",
  "Jelly-like",
  "Stretchy",
  "Dry",
  "Tacky",
  "Stringy",
  "Slippery",
  "Gelatinous",
  "Gummy",
  "Flaky",
  "White",
  "Greenish",
  "Frothy",
  "Strong odor",
  "Metallic odor",
];

const INTIMACY_ACTS = [
  "Didn't have sex",
  "Protected sex",
  "Unprotected sex",
  "Oral sex",
  "Giving oral",
  "Receiving oral",
  "Anal sex",
  "Masturbation",
  "Sensual touch",
  "Sex toys",
  "Quickie",
  "Roleplay",
  "Mutual masturbation",
  "Erotic massage",
  "Foreplay",
  "Massage",
  "Fingering",
  "Palm Padding",
  "Kissing",
  "Cuddling",
  "Fisting",
  "Sexual fantasy",
  "Dirty talk",
  "Erotic games",
  "Striptease",
  "Oral stimulation",
  "Erotic literature",
  "Intimate conversation",
  "Extended foreplay",
  "Trying to conceive",
  "Moonday sex",
  "Morning sex",
  "Night sex",
  "Shower sex",
  "Clitoral stimulation",
  "G-spot stimulation",
  "Nipple stimulation",
  "Manual stimulation",
  "Vibrator use",
  "Dildo use",
  "Slow and passionate",
  "Dry humping",
  "Outercourse",
  "Non-penetrative sex",
  "Using lube",
  "Make-out session",
  "Skin-to-skin",
  "Sensory play",
  "Light bondage",
  "Edging",
  "Scheduled intimacy",
  "Spontaneous intimacy",
];

const ACTIVITIES = [
  "Didn't exercise",
  "Yoga",
  "Gym",
  "Dance",
  "Football",
  "Volleyball",
  "Tennis",
  "Badminton",
  "Aerobics & dancing",
  "Swimming",
  "Team sports",
  "Running",
  "Cycling",
  "Walking",
  "Stretching",
  "Pilates",
  "Strength training",
  "Hiking",
  "Household activity",
  "Rest day",
  "Light movement",
  "Intense workout",
  "HIIT",
  "Martial arts",
  "Tennis/Racquet",
  "Meditation/Breathwork",
  "Physical therapy",
  "Jogging",
  "Elliptical",
  "Rowing",
  "Dance class",
  "Active commute",
  "Gardening",
  "Restorative Yoga",
  "Pelvic floor exercises",
  "Kegels",
  "Zumba",
  "Jump rope",
  "Heavy weightlifting",
  "Bodyweight workout",
  "Core workout",
  "CrossFit",
  "Kickboxing",
  "Boxing",
  "Bouldering",
  "Deep cleaning",
  "Childcare",
  "Standing all day",
  "Desk job",
];

const FONT_SIZES = [
  { label: "Very Tiny", size: "10px" },
  { label: "Tiny", size: "12px" },
  { label: "Small", size: "14px" },
  { label: "Medium", size: "16px" },
  { label: "Normal (Default)", size: "18px" },
  { label: "Large", size: "22px" },
  { label: "Extra Large", size: "28px" },
  { label: "Huge", size: "36px" },
];

interface AccordionProps {
  title: string;
  subtitle?: string;
  badge?: string;
  icon?: React.ComponentType<{ className?: string }>;
  iconColor?: string;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}
const Accordion = ({
  title,
  subtitle,
  badge,
  icon: Icon,
  iconColor,
  isOpen,
  onToggle,
  children,
}: AccordionProps) => (
  <div
    className={`rounded-2xl overflow-hidden transition-all duration-200 mb-4 border ${
      isOpen
        ? "bg-white border-[#d990a8]/70 shadow-[0_8px_30px_-12px_rgba(165,95,120,0.14)]"
        : "bg-white border-line shadow-soft hover:border-[#eadfe4]"
    }`}
  >
    <button
      type="button"
      onClick={onToggle}
      className="w-full flex items-center justify-between px-5 py-4 sm:px-6 sm:py-[20px] bg-transparent hover:bg-slate-50 transition-colors text-left group cursor-pointer"
    >
      <div className="flex items-center gap-3.5 min-w-0 pr-3">
        {Icon && (
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors border ${
              isOpen || badge
                ? "bg-[#fff0f3] border-[#f4c2c2]/70"
                : "bg-slate-50 border-line group-hover:bg-[#fff8fa]"
            }`}
          >
            <Icon className={`w-[18px] h-[18px] ${iconColor}`} />
          </div>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[15px] sm:text-[16px] font-bold text-ink tracking-tight">
              {title}
            </h3>
            {badge && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#fff0f3] text-[#a55f78] border border-[#f4c2c2] tabular-nums">
                {badge}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-[12px] text-muted truncate mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>

      <div
        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all ${
          isOpen
            ? "bg-[#fff0f3] text-[#a55f78]"
            : "bg-slate-50 text-muted group-hover:bg-slate-100"
        }`}
      >
        {isOpen ? (
          <ChevronUp className="w-4 h-4" />
        ) : (
          <ChevronDown className="w-4 h-4" />
        )}
      </div>
    </button>

    {isOpen && (
      <div className="px-5 pb-6 pt-2 sm:px-6 sm:pb-7 border-t border-line/70 bg-white animate-in fade-in duration-150">
        {children}
      </div>
    )}
  </div>
);

const Chip = ({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`px-3.5 py-2 rounded-full text-[12px] font-bold transition-all duration-150 border select-none active:scale-[0.97] flex items-center gap-1.5 cursor-pointer ${
      selected
        ? "bg-[#a55f78] text-white border-[#a55f78] shadow-[0_3px_10px_-2px_rgba(165,95,120,0.4)]"
        : "bg-white text-[#66545f] border-line hover:border-[#d990a8] hover:bg-[#fff8fa]"
    }`}
  >
    {selected && (
      <span className="w-1.5 h-1.5 rounded-full bg-white shrink-0" />
    )}
    <span>{label}</span>
  </button>
);

function rangeContainsLiveNodes(range: Range, root: HTMLElement): boolean {
  return root.contains(range.startContainer) && root.contains(range.endContainer);
}

function clampRangeToEditor(sel: Selection, root: HTMLElement): Range | null {
  if (sel.rangeCount === 0) return null;
  const raw = sel.getRangeAt(0);
  const anchorNode = sel.anchorNode;
  const focusNode = sel.focusNode;
  if (!anchorNode || !root.contains(anchorNode)) return null;
  if (focusNode && root.contains(focusNode)) {
    return raw.cloneRange();
  }
  if (!focusNode) return null;
  try {
    const pos = root.compareDocumentPosition(focusNode);
    const clamped = document.createRange();
    if (pos & Node.DOCUMENT_POSITION_PRECEDING) {
      clamped.setStart(root, 0);
      clamped.setEnd(anchorNode, sel.anchorOffset);
      return clamped;
    }
    if (pos & Node.DOCUMENT_POSITION_FOLLOWING) {
      clamped.setStart(anchorNode, sel.anchorOffset);
      clamped.setEnd(root, root.childNodes.length);
      return clamped;
    }
  } catch {}
  return null;
}

/**
 * Rich Text Editor with Precise Dynamic Font Sizing (Highlights selection OR dictates upcoming text)
 */
const RichTextEditor = ({
  value,
  onChange,
  placeholder,
  minHeightClass = "min-h-[120px]",
}: {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeightClass?: string;
}) => {
  const editorContainerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const isRestoringSelectionRef = useRef(false);
  const lastEmittedHtmlRef = useRef<string>(value || "");
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkError, setLinkError] = useState("");
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
  });
  const [selectedFontSizeLabel, setSelectedFontSizeLabel] =
    useState("Normal (Default)");

  useEffect(() => {
    if (!editorRef.current) return;
    if (
      editorRef.current.innerHTML !== value &&
      (value !== lastEmittedHtmlRef.current || value === "")
    ) {
      savedRangeRef.current = null;
      editorRef.current.innerHTML = value || "";
      lastEmittedHtmlRef.current = value || "";
    }
  }, [value]);

  const emitEditorHtml = useCallback(
    (html: string) => {
      lastEmittedHtmlRef.current = html;
      onChange(html);
    },
    [onChange],
  );

  const updateActiveStatesFromRange = useCallback((range: Range | null) => {
    if (typeof window === "undefined") return;
    const root = editorRef.current;
    if (!root || !range || !rangeContainsLiveNodes(range, root)) return;
    try {
      const nextBold = document.queryCommandState("bold");
      const nextItalic = document.queryCommandState("italic");
      const nextUnderline = document.queryCommandState("underline");
      setActiveFormats((prev) =>
        prev.bold === nextBold &&
        prev.italic === nextItalic &&
        prev.underline === nextUnderline
          ? prev
          : {
              bold: nextBold,
              italic: nextItalic,
              underline: nextUnderline,
            },
      );
    } catch {}

    let node: Node | null = range.startContainer;
    let inlineSize = "";
    while (node && node !== root) {
      if (
        node.nodeType === Node.ELEMENT_NODE &&
        (node as HTMLElement).style?.fontSize
      ) {
        inlineSize = (node as HTMLElement).style.fontSize;
        break;
      }
      node = node.parentNode;
    }
    const match = FONT_SIZES.find((f) => f.size === inlineSize);
    setSelectedFontSizeLabel(match ? match.label : "Normal (Default)");
  }, []);

  const saveCurrentSelection = useCallback(() => {
    if (typeof window === "undefined" || isRestoringSelectionRef.current) {
      return;
    }
    const root = editorRef.current;
    if (!root) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const clamped = clampRangeToEditor(sel, root);
    if (!clamped) return;
    savedRangeRef.current = clamped.cloneRange();
  }, []);

  const restoreSavedSelection = useCallback(
    (focusEditor = false): Selection | null => {
      if (typeof window === "undefined") return null;
      const root = editorRef.current;
      const sel = window.getSelection();
      if (!root || !sel) return sel;
      const saved = savedRangeRef.current;
      const snapshot =
        saved && rangeContainsLiveNodes(saved, root)
          ? saved.cloneRange()
          : saved && ((savedRangeRef.current = null), null);

      isRestoringSelectionRef.current = true;
      try {
        if (focusEditor) {
          root.focus({ preventScroll: true });
        }
        if (snapshot && rangeContainsLiveNodes(snapshot, root)) {
          sel.removeAllRanges();
          sel.addRange(snapshot);
        }
      } catch {
      } finally {
        isRestoringSelectionRef.current = false;
      }
      return sel;
    },
    [],
  );

  const syncSelectionFromDocument = useCallback(() => {
    if (typeof window === "undefined" || isRestoringSelectionRef.current) {
      return;
    }
    const root = editorRef.current;
    if (!root) return;
    const sel = window.getSelection();
    const clamped =
      sel && sel.rangeCount > 0 ? clampRangeToEditor(sel, root) : null;
    if (clamped) {
      savedRangeRef.current = clamped.cloneRange();
      updateActiveStatesFromRange(clamped);
      return;
    }
    const activeEl = document.activeElement;
    if (
      activeEl &&
      activeEl !== document.body &&
      activeEl !== document.documentElement &&
      !editorContainerRef.current?.contains(activeEl)
    ) {
      savedRangeRef.current = null;
    }
  }, [updateActiveStatesFromRange]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        target !== document.documentElement &&
        target !== document.body &&
        !editorContainerRef.current?.contains(target)
      ) {
        savedRangeRef.current = null;
      }
    };
    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        target !== document.body &&
        target !== document.documentElement &&
        !editorContainerRef.current?.contains(target)
      ) {
        savedRangeRef.current = null;
      }
    };
    document.addEventListener("selectionchange", syncSelectionFromDocument);
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("focusin", handleFocusIn);
    return () => {
      document.removeEventListener(
        "selectionchange",
        syncSelectionFromDocument,
      );
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("focusin", handleFocusIn);
    };
  }, [syncSelectionFromDocument]);

  const executeCommand = (command: string, arg: string = "") => {
    restoreSavedSelection(true);
    try {
      document.execCommand("styleWithCSS", false, "true");
    } catch {}
    document.execCommand(command, false, arg);
    if (editorRef.current) {
      emitEditorHtml(editorRef.current.innerHTML);
    }
    syncSelectionFromDocument();
  };

  const handleFontSizeSelect = (label: string, sizeValue: string) => {
    const root = editorRef.current;
    if (!root) return;
    setSelectedFontSizeLabel(label);
    const sel = restoreSavedSelection(true);

    if (
      sel &&
      !sel.isCollapsed &&
      sel.rangeCount > 0 &&
      sel.getRangeAt(0).toString().length > 0
    ) {
      try {
        document.execCommand("styleWithCSS", false, "true");
      } catch {}
      document.execCommand("fontSize", false, "7");
      const matched = Array.from(
        root.querySelectorAll<HTMLElement>(
          'font[size="7"], span[style*="xxx-large"]',
        ),
      );
      matched.forEach((el) => {
        el.removeAttribute("size");
        el.style.fontSize = sizeValue;
      });
      if (matched.length > 0 && sel) {
        try {
          const nextRange = document.createRange();
          nextRange.setStartBefore(matched[0]);
          nextRange.setEndAfter(matched[matched.length - 1]);
          sel.removeAllRanges();
          sel.addRange(nextRange);
          savedRangeRef.current = nextRange.cloneRange();
        } catch {}
      }
    } else {
      const span = document.createElement("span");
      span.style.fontSize = sizeValue;
      const zwsp = document.createTextNode("\u200B");
      span.appendChild(zwsp);
      if (sel && sel.rangeCount > 0 && rangeContainsLiveNodes(sel.getRangeAt(0), root)) {
        const range = sel.getRangeAt(0);
        range.insertNode(span);
        const caret = document.createRange();
        caret.setStart(zwsp, 1);
        caret.setEnd(zwsp, 1);
        sel.removeAllRanges();
        sel.addRange(caret);
        savedRangeRef.current = caret.cloneRange();
      } else {
        root.appendChild(span);
      }
    }

    emitEditorHtml(root.innerHTML);
  };

  const handleClearFormatting = () => {
    const root = editorRef.current;
    if (!root) return;
    const sel = restoreSavedSelection(true);

    if (
      sel &&
      !sel.isCollapsed &&
      sel.rangeCount > 0 &&
      sel.getRangeAt(0).toString().length > 0
    ) {
      document.execCommand("removeFormat", false);
    } else {
      const plain = root.innerText;
      savedRangeRef.current = null;
      root.innerHTML = plain
        .split("\n")
        .map((line) => `<p>${line ? escapeHtml(line) : "<br>"}</p>`)
        .join("");
      setSelectedFontSizeLabel("Normal (Default)");
    }
    emitEditorHtml(root.innerHTML);
    syncSelectionFromDocument();
  };

  const handleColorChange = (
    command: "foreColor" | "hiliteColor",
    color: string,
  ) => {
    restoreSavedSelection(true);
    try {
      document.execCommand("styleWithCSS", false, "true");
    } catch {}
    document.execCommand(command, false, color);

    if (editorRef.current) {
      emitEditorHtml(editorRef.current.innerHTML);
    }
    saveCurrentSelection();
  };

  const handleInsertLink = (e: React.MouseEvent | React.FormEvent) => {
    e.preventDefault();
    const safeUrl = sanitizeHttpUrl(linkUrl);
    if (!safeUrl) {
      setLinkError("Enter a valid http:// or https:// web address.");
      return;
    }

    const sel = restoreSavedSelection(true);
    const selectedText =
      sel && !sel.isCollapsed && sel.toString().trim()
        ? sel.toString()
        : safeUrl;

    const escapedHref = escapeHtml(safeUrl);
    const escapedLabel = escapeHtml(selectedText);
    const linkHTML = `<a href="${escapedHref}" target="_blank" rel="noopener noreferrer" title="Opens: ${escapedHref}" style="color: #2563eb; text-decoration: underline; cursor: pointer;">${escapedLabel}</a>`;
    document.execCommand("insertHTML", false, linkHTML);

    if (editorRef.current) {
      emitEditorHtml(editorRef.current.innerHTML);
    }
    syncSelectionFromDocument();
    setLinkUrl("");
    setLinkError("");
    setShowLinkInput(false);
    savedRangeRef.current = null;
  };

  const handleEditorPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const htmlData = e.clipboardData.getData("text/html");
    if (!htmlData) return;
    e.preventDefault();
    const cleaned = sanitizePastedHtml(htmlData);
    document.execCommand("insertHTML", false, cleaned);
    if (editorRef.current) {
      emitEditorHtml(editorRef.current.innerHTML);
    }
    syncSelectionFromDocument();
  };

  const handleEditorClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const sel = typeof window !== "undefined" ? window.getSelection() : null;
    if (sel && !sel.isCollapsed && sel.toString().length > 0) {
      return;
    }
    const target = e.target as HTMLElement;
    const anchor = target.closest("a");
    if (anchor && anchor.href) {
      e.preventDefault();
      window.open(anchor.href, "_blank", "noopener,noreferrer");
    }
  };

  const plainText = useMemo(() => stripHtmlToPlainText(value), [value]);

  const currentWordCount = useMemo(() => {
    return plainText ? plainText.split(/\s+/).length : 0;
  }, [plainText]);

  const currentCharacterCount = useMemo(() => {
    return plainText.length;
  }, [plainText]);

  return (
    <div
      ref={editorContainerRef}
      className="border border-line rounded-xl bg-white overflow-hidden shadow-2xs focus-within:border-[#d990a8] transition-colors flex flex-col"
    >
      <div
        className="flex flex-wrap items-center gap-1.5 bg-[#fcf9fa] border-b border-line px-3 py-2 text-slate-700 select-none"
        onMouseDown={(e) => {
          const tag = (e.target as HTMLElement).tagName;
          if (
            tag !== "INPUT" &&
            tag !== "SELECT" &&
            tag !== "OPTION" &&
            tag !== "TEXTAREA"
          ) {
            e.preventDefault();
          }
        }}
      >
        <button
          type="button"
          onClick={() => executeCommand("bold")}
          title="Bold"
          className={`p-1.5 rounded font-bold text-xs cursor-pointer transition-colors ${
            activeFormats.bold
              ? "bg-[#fff0f3] text-[#a55f78]"
              : "hover:bg-slate-200 text-slate-700"
          }`}
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => executeCommand("italic")}
          title="Italic"
          className={`p-1.5 rounded font-bold text-xs cursor-pointer transition-colors ${
            activeFormats.italic
              ? "bg-[#fff0f3] text-[#a55f78]"
              : "hover:bg-slate-200 text-slate-700"
          }`}
        >
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => executeCommand("underline")}
          title="Underline"
          className={`p-1.5 rounded font-bold text-xs cursor-pointer transition-colors ${
            activeFormats.underline
              ? "bg-[#fff0f3] text-[#a55f78]"
              : "hover:bg-slate-200 text-slate-700"
          }`}
        >
          <Underline className="w-3.5 h-3.5" />
        </button>

        <span className="w-px h-4 bg-line mx-0.5" />

        <div className="flex items-center gap-1 bg-white border border-line rounded px-2 py-1 text-xs font-semibold text-ink">
          <Type className="w-3 h-3 text-muted shrink-0" />
          <select
            aria-label="Font Size Selector"
            value={selectedFontSizeLabel}
            onMouseDown={saveCurrentSelection}
            onChange={(e) => {
              const found = FONT_SIZES.find((f) => f.label === e.target.value);
              if (found) handleFontSizeSelect(found.label, found.size);
            }}
            className="bg-transparent border-0 outline-none text-xs cursor-pointer font-semibold text-ink pr-1"
          >
            {FONT_SIZES.map((f) => (
              <option key={f.size} value={f.label}>
                {f.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onMouseDown={saveCurrentSelection}
          onClick={handleClearFormatting}
          title="Clear formatting (selection or whole paragraph)"
          className="p-1.5 rounded hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer flex items-center gap-1"
        >
          <RemoveFormatting className="w-3.5 h-3.5" />
        </button>

        <span className="w-px h-4 bg-line mx-0.5" />

        <div className="flex items-center gap-1 ml-0.5" title="Text Color">
          <input
            type="color"
            aria-label="Text Color"
            onMouseDown={saveCurrentSelection}
            onInput={(e) =>
              handleColorChange(
                "foreColor",
                (e.target as HTMLInputElement).value,
              )
            }
            onChange={(e) => handleColorChange("foreColor", e.target.value)}
            defaultValue="#1E171B"
            className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
          />
        </div>

        <div className="flex items-center gap-1 ml-0.5" title="Highlight Color">
          <Highlighter className="w-3.5 h-3.5 text-muted" />
          <input
            type="color"
            aria-label="Highlight Color"
            onMouseDown={saveCurrentSelection}
            onInput={(e) =>
              handleColorChange(
                "hiliteColor",
                (e.target as HTMLInputElement).value,
              )
            }
            onChange={(e) => handleColorChange("hiliteColor", e.target.value)}
            defaultValue="#FFF0F3"
            className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
          />
        </div>

        <span className="w-px h-4 bg-line mx-0.5" />

        <button
          type="button"
          onClick={() => {
            if (!showLinkInput) saveCurrentSelection();
            setLinkError("");
            setShowLinkInput((prev) => !prev);
          }}
          title="Insert Link"
          className="p-1.5 rounded hover:bg-slate-200 font-bold text-xs cursor-pointer text-slate-700"
        >
          <LinkIcon className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => executeCommand("insertUnorderedList")}
          title="Bullet List"
          className="p-1.5 rounded hover:bg-slate-200 font-bold text-xs cursor-pointer text-slate-700"
        >
          <List className="w-3.5 h-3.5" />
        </button>
      </div>

      {showLinkInput && (
        <div
          className="flex flex-wrap items-center gap-2 p-2.5 bg-slate-50 border-b border-line text-xs select-none"
          onMouseDown={(e) => {
            if ((e.target as HTMLElement).tagName !== "INPUT") {
              e.preventDefault();
            }
          }}
        >
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => {
              setLinkUrl(e.target.value);
              if (linkError) setLinkError("");
            }}
            placeholder="Paste URL (https://google.com)"
            className="flex-1 min-w-44 px-3 py-1.5 bg-white border border-line rounded-lg text-xs text-ink outline-none focus:border-[#d990a8] select-text"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleInsertLink(e);
              }
            }}
          />
          <button
            type="button"
            onClick={handleInsertLink}
            className="px-3 py-1.5 bg-[#d990a8] text-white rounded-lg font-bold text-xs cursor-pointer"
          >
            Add Link
          </button>
          <button
            type="button"
            onClick={() => {
              setShowLinkInput(false);
              setLinkError("");
              savedRangeRef.current = null;
            }}
            className="px-2.5 py-1.5 bg-slate-200 text-slate-700 rounded-lg font-bold text-xs cursor-pointer"
          >
            Cancel
          </button>
          {linkError && (
            <span className="w-full text-[11px] font-semibold text-rose-500">
              {linkError}
            </span>
          )}
        </div>
      )}

      <div className="relative">
        {!plainText && placeholder && (
          <div className="pointer-events-none select-none absolute top-4 left-4 right-4 text-[14px] text-muted/70">
            {placeholder}
          </div>
        )}
        <div
          ref={editorRef}
          contentEditable
          spellCheck={false}
          onClick={handleEditorClick}
          onPaste={handleEditorPaste}
          onMouseUp={syncSelectionFromDocument}
          onKeyUp={syncSelectionFromDocument}
          onInput={(e) => {
            emitEditorHtml(e.currentTarget.innerHTML);
            syncSelectionFromDocument();
          }}
          aria-label={placeholder}
          style={{ fontSize: "18px" }}
          className={`w-full ${minHeightClass} p-4 text-ink leading-relaxed outline-none overflow-y-auto resize-y [&_a]:text-blue-600 [&_a]:underline [&_a]:cursor-pointer hover:[&_a]:text-blue-800 [&_ul]:list-disc [&_ul]:ml-5 [&_ol]:list-decimal [&_ol]:ml-5`}
        />
      </div>

      <div className="bg-[#fcf9fa] border-t border-line px-3.5 py-1.5 flex justify-end items-center text-[11px] font-medium text-muted tabular-nums select-none">
        <span>
          {currentWordCount} {currentWordCount === 1 ? "word" : "words"} •{" "}
          {currentCharacterCount} chars
        </span>
      </div>
    </div>
  );
};

export default function LogPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [isPrivateMode, setIsPrivateMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isExistingLog, setIsExistingLog] = useState(false);
  const [symptomSearch, setSymptomSearch] = useState("");

  const [activeUserId, setActiveUserId] = useState("local-user");
  const [currentRecordCreatedAt, setCurrentRecordCreatedAt] = useState<
    string | null
  >(null);
  const [currentRecordUpdatedAt, setCurrentRecordUpdatedAt] = useState<
    string | null
  >(null);
  const draftCreatedAtRef = useRef<string | null>(null);
  const userEditedRef = useRef(false);
  const fetchSeqRef = useRef(0);
  const selectedDateRef = useRef("");
  const pendingTargetDateRef = useRef<string | null>(null);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sideDirtyRef = useRef({
    partnerNote: false,
    activity: false,
    intimacy: false,
  });
  const sideSyncQueueRef = useRef<Map<string, Promise<unknown>>>(new Map());

  const partnerNoteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const activityTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intimacyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    period: true,
    moods: false,
    symptoms: false,
    cravings: false,
    discharge: false,
    intimacy: false,
    activity: false,
    notes: false,
  });

  const [selectedDate, setSelectedDate] = useState("");
  const [isPeriodStart, setIsPeriodStart] = useState(false);
  const [isPeriodEnd, setIsPeriodEnd] = useState(false);
  const [isSpotting, setIsSpotting] = useState(false);
  const [selectedFlow, setSelectedFlow] = useState("");
  const [periodColor, setPeriodColor] = useState({ name: "", hex: "" });
  const [showCustomColor, setShowCustomColor] = useState(false);

  const [selectedMoods, setSelectedMoods] = useState<string[]>([]);
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [cravingText, setCravingText] = useState("");

  const [dischargeType, setDischargeType] = useState("");
  const [dischargeConsistency, setDischargeConsistency] = useState("");
  const [dischargeAmount, setDischargeAmount] = useState("");
  const [dischargeOdor, setDischargeOdor] = useState("");

  const [intimacyActs, setIntimacyActs] = useState<string[]>([]);
  const [libido, setLibido] = useState("");
  const [orgasm, setOrgasm] = useState<boolean | null>(null);

  const [activityActs, setActivityActs] = useState<string[]>([]);
  const [activityDuration, setActivityDuration] = useState("");
  const [activityIntensity, setActivityIntensity] = useState("");

  const [husbandNote, setHusbandNote] = useState("");
  const [whatYouNeed, setWhatYouNeed] = useState("");
  const [generalNote, setGeneralNote] = useState("");

  useEffect(() => {
    selectedDateRef.current = selectedDate;
  }, [selectedDate]);

  useEffect(() => {
    return () => {
      if (partnerNoteTimerRef.current) {
        clearTimeout(partnerNoteTimerRef.current);
        partnerNoteTimerRef.current = null;
      }
      if (activityTimerRef.current) {
        clearTimeout(activityTimerRef.current);
        activityTimerRef.current = null;
      }
      if (intimacyTimerRef.current) {
        clearTimeout(intimacyTimerRef.current);
        intimacyTimerRef.current = null;
      }
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
        redirectTimerRef.current = null;
      }
    };
  }, []);

  const enqueueSideSync = useCallback(
    (key: string, task: () => Promise<SideSyncResult>): Promise<SideSyncResult> => {
      const prev = sideSyncQueueRef.current.get(key) || Promise.resolve();
      const next = prev
        .catch(() => {})
        .then(task);
      sideSyncQueueRef.current.set(key, next);
      next.finally(() => {
        if (sideSyncQueueRef.current.get(key) === next) {
          sideSyncQueueRef.current.delete(key);
        }
      });
      return next;
    },
    [],
  );

  const syncPartnerNoteToDb = useCallback(
    async (dateStr: string, noteContent: string): Promise<SideSyncResult> => {
      if (!dateStr) return { ok: true };
      return enqueueSideSync(`husband_notes:${dateStr}`, async () => {
        try {
          const cleanHtml = normalizeRichHtml(noteContent);
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (!user) return { ok: false, error: "Not authenticated" };

          saveLocalPartnerNote(user.id, dateStr, cleanHtml || "");
          if (typeof navigator !== "undefined" && !navigator.onLine) {
            setSidePending(user.id, "husband_notes", dateStr, true);
            return { ok: true, offline: true };
          }

          const { data: userNotes, error: readErr } = await supabase
            .from("husband_notes")
            .select("*")
            .eq("user_id", user.id);

          if (readErr) {
            setSidePending(user.id, "husband_notes", dateStr, true);
            return { ok: false, error: readErr.message };
          }

          const matchingRows = (userNotes || []).filter(
            (n: SupabaseFlexibleRow) =>
              (n.date || n.entry_date || n.log_date) === dateStr,
          );

          if (!cleanHtml) {
            for (const row of matchingRows) {
              if (row?.id) {
                const { error: delErr } = await supabase
                  .from("husband_notes")
                  .delete()
                  .eq("id", row.id);
                if (delErr) {
                  setSidePending(user.id, "husband_notes", dateStr, true);
                  return { ok: false, error: delErr.message };
                }
              }
            }
            setSidePending(user.id, "husband_notes", dateStr, false);
            return { ok: true };
          }

          const existingRow = matchingRows[0];
          if (matchingRows.length > 1) {
            for (const extraRow of matchingRows.slice(1)) {
              if (extraRow?.id) {
                await supabase
                  .from("husband_notes")
                  .delete()
                  .eq("id", extraRow.id);
              }
            }
          }

          const timestamps = buildSyncTimestamps(existingRow);
          if (existingRow?.id) {
            const { error: updErr } = await supabase
              .from("husband_notes")
              .update({
                content: cleanHtml,
                created_at: timestamps.created_at,
                updated_at: timestamps.updated_at,
              })
              .eq("id", existingRow.id);
            if (updErr) {
              setSidePending(user.id, "husband_notes", dateStr, true);
              return { ok: false, error: updErr.message };
            }
          } else {
            const { error: errDate } = await supabase
              .from("husband_notes")
              .insert([
                {
                  user_id: user.id,
                  date: dateStr,
                  content: cleanHtml,
                  created_at: timestamps.created_at,
                  updated_at: timestamps.updated_at,
                },
              ]);

            if (errDate) {
              const { error: errEntryDate } = await supabase
                .from("husband_notes")
                .insert([
                  {
                    user_id: user.id,
                    entry_date: dateStr,
                    content: cleanHtml,
                    created_at: timestamps.created_at,
                    updated_at: timestamps.updated_at,
                  },
                ]);
              if (errEntryDate) {
                setSidePending(user.id, "husband_notes", dateStr, true);
                return { ok: false, error: errEntryDate.message };
              }
            }
          }

          setSidePending(user.id, "husband_notes", dateStr, false);
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: err instanceof Error ? err.message : "Failed to save partner note",
          };
        }
      });
    },
    [supabase, enqueueSideSync],
  );

  const syncActivityToDb = useCallback(
    async (
      dateStr: string,
      record: LocalActivityRecord,
    ): Promise<SideSyncResult> => {
      if (!dateStr) return { ok: true };
      return enqueueSideSync(`activity_entries:${dateStr}`, async () => {
        try {
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (!user) return { ok: false, error: "Not authenticated" };

          const trimmedDuration = record.duration.trim();
          const numDuration = Number(trimmedDuration);
          const parsedDuration =
            trimmedDuration !== "" && Number.isFinite(numDuration)
              ? Math.max(0, Math.round(numDuration))
              : null;

          const hasData =
            record.activities.length > 0 ||
            parsedDuration !== null ||
            record.intensity !== "";

          saveLocalActivity(
            user.id,
            dateStr,
            hasData
              ? {
                  ...record,
                  duration: parsedDuration !== null ? String(parsedDuration) : "",
                }
              : null,
          );
          if (typeof navigator !== "undefined" && !navigator.onLine) {
            setSidePending(user.id, "activity_entries", dateStr, true);
            return { ok: true, offline: true };
          }

          const { data: userActivities, error: readErr } = await supabase
            .from("activity_entries")
            .select("*")
            .eq("user_id", user.id);

          if (readErr) {
            setSidePending(user.id, "activity_entries", dateStr, true);
            return { ok: false, error: readErr.message };
          }

          const matchingRows = (userActivities || []).filter(
            (row: SupabaseFlexibleRow) =>
              (row.date || row.entry_date || row.log_date) === dateStr,
          );

          if (!hasData) {
            for (const row of matchingRows) {
              if (row?.id) {
                const { error: delErr } = await supabase
                  .from("activity_entries")
                  .delete()
                  .eq("id", row.id);
                if (delErr) {
                  setSidePending(user.id, "activity_entries", dateStr, true);
                  return { ok: false, error: delErr.message };
                }
              }
            }
            setSidePending(user.id, "activity_entries", dateStr, false);
            return { ok: true };
          }

          const activityText =
            record.activities.length > 0
              ? record.activities.join(", ")
              : "Activity logged";

          const existingRow = matchingRows[0];
          if (matchingRows.length > 1) {
            for (const extraRow of matchingRows.slice(1)) {
              if (extraRow?.id) {
                await supabase
                  .from("activity_entries")
                  .delete()
                  .eq("id", extraRow.id);
              }
            }
          }

          if (existingRow?.id) {
            const { error: updErr } = await supabase
              .from("activity_entries")
              .update({
                activity_type: activityText,
                duration_minutes: parsedDuration,
                perceived_intensity: record.intensity || null,
              })
              .eq("id", existingRow.id);
            if (updErr) {
              setSidePending(user.id, "activity_entries", dateStr, true);
              return { ok: false, error: updErr.message };
            }
          } else {
            const nowIso = new Date().toISOString();
            const { error: insertDateErr } = await supabase
              .from("activity_entries")
              .insert([
                {
                  user_id: user.id,
                  date: dateStr,
                  activity_type: activityText,
                  duration_minutes: parsedDuration,
                  perceived_intensity: record.intensity || null,
                  created_at: nowIso,
                },
              ]);

            if (insertDateErr) {
              const { error: insertEntryErr } = await supabase
                .from("activity_entries")
                .insert([
                  {
                    user_id: user.id,
                    entry_date: dateStr,
                    activity_type: activityText,
                    duration_minutes: parsedDuration,
                    perceived_intensity: record.intensity || null,
                    created_at: nowIso,
                  },
                ]);
              if (insertEntryErr) {
                setSidePending(user.id, "activity_entries", dateStr, true);
                return { ok: false, error: insertEntryErr.message };
              }
            }
          }

          setSidePending(user.id, "activity_entries", dateStr, false);
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: err instanceof Error ? err.message : "Failed to save activity",
          };
        }
      });
    },
    [supabase, enqueueSideSync],
  );

  const syncIntimacyToDb = useCallback(
    async (
      dateStr: string,
      record: LocalIntimacyRecord,
    ): Promise<SideSyncResult> => {
      if (!dateStr) return { ok: true };
      return enqueueSideSync(`intimacy_entries:${dateStr}`, async () => {
        try {
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (!user) return { ok: false, error: "Not authenticated" };

          const hasData =
            record.activities.length > 0 ||
            record.libido !== "" ||
            record.orgasm !== null;

          saveLocalIntimacy(user.id, dateStr, hasData ? record : null);
          if (typeof navigator !== "undefined" && !navigator.onLine) {
            setSidePending(user.id, "intimacy_entries", dateStr, true);
            return { ok: true, offline: true };
          }

          const { data: allIntimacy, error: readErr } = await supabase
            .from("intimacy_entries")
            .select("*")
            .eq("user_id", user.id);

          if (readErr) {
            setSidePending(user.id, "intimacy_entries", dateStr, true);
            return { ok: false, error: readErr.message };
          }

          const matchingRows = (allIntimacy || []).filter(
            (row: SupabaseFlexibleRow) =>
              (row.entry_date || row.date || row.log_date) === dateStr,
          );

          if (!hasData) {
            for (const row of matchingRows) {
              if (row?.id) {
                const { error: delErr } = await supabase
                  .from("intimacy_entries")
                  .delete()
                  .eq("id", row.id);
                if (delErr) {
                  setSidePending(user.id, "intimacy_entries", dateStr, true);
                  return { ok: false, error: delErr.message };
                }
              }
            }
            setSidePending(user.id, "intimacy_entries", dateStr, false);
            return { ok: true };
          }

          const existingRow = matchingRows[0];
          if (matchingRows.length > 1) {
            for (const extraRow of matchingRows.slice(1)) {
              if (extraRow?.id) {
                await supabase
                  .from("intimacy_entries")
                  .delete()
                  .eq("id", extraRow.id);
              }
            }
          }

          const timestamps = buildSyncTimestamps(existingRow);
          const modernPayload = {
            user_id: user.id,
            entry_date: dateStr,
            activities: record.activities,
            libido_level: record.libido || null,
            orgasm_reached: record.orgasm,
            created_at: timestamps.created_at,
            updated_at: timestamps.updated_at,
          };
          const legacyPayload = {
            user_id: user.id,
            date: dateStr,
            activity:
              record.activities.length > 0
                ? record.activities.join(", ")
                : "Intimacy logged",
            libido_intensity: record.libido || null,
            notes:
              record.orgasm !== null
                ? JSON.stringify({ orgasm_reached: record.orgasm })
                : null,
            created_at: timestamps.created_at,
          };

          if (existingRow?.id) {
            const { error: modernErr } = await supabase
              .from("intimacy_entries")
              .update(modernPayload)
              .eq("id", existingRow.id);

            if (modernErr) {
              const { error: legacyErr } = await supabase
                .from("intimacy_entries")
                .update(legacyPayload)
                .eq("id", existingRow.id);
              if (legacyErr) {
                setSidePending(user.id, "intimacy_entries", dateStr, true);
                return { ok: false, error: legacyErr.message };
              }
            }
          } else {
            const { error: modernErr } = await supabase
              .from("intimacy_entries")
              .insert([modernPayload]);

            if (modernErr) {
              const { error: legacyErr } = await supabase
                .from("intimacy_entries")
                .insert([legacyPayload]);
              if (legacyErr) {
                setSidePending(user.id, "intimacy_entries", dateStr, true);
                return { ok: false, error: legacyErr.message };
              }
            }
          }

          setSidePending(user.id, "intimacy_entries", dateStr, false);
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: err instanceof Error ? err.message : "Failed to save intimacy entry",
          };
        }
      });
    },
    [supabase, enqueueSideSync],
  );

  const applyRecordToState = useCallback((record: Record<string, unknown>) => {
    const str = (v: unknown) => (typeof v === "string" ? v : "");
    setIsPeriodStart(Boolean(record.is_period_start));
    setIsPeriodEnd(Boolean(record.is_period_end));
    setIsSpotting(Boolean(record.is_spotting));
    setSelectedFlow(str(record.flow));
    setPeriodColor({
      name: str(record.period_color),
      hex: str(record.period_color_hex),
    });
    setSelectedMoods(
      canonicalizeSelectionList(parseStringArray(record.mood), MOODS, ["Fine"]),
    );
    setSelectedSymptoms(
      canonicalizeSelectionList(
        parseStringArray(record.symptoms),
        ALL_SYMPTOMS_FLAT,
        ["None"],
      ),
    );
    setCravingText(str(record.cravings));
    setDischargeType(str(record.discharge));
    setDischargeConsistency(str(record.discharge_consistency));
    setDischargeAmount(str(record.discharge_amount));
    setDischargeOdor(str(record.discharge_odor));
    setWhatYouNeed(str(record.what_you_need_note));
    setGeneralNote(str(record.note));
    if (typeof record.husband_note === "string") {
      setHusbandNote(record.husband_note);
    }
    if (typeof record.created_at === "string" && record.created_at) {
      setCurrentRecordCreatedAt(record.created_at);
      draftCreatedAtRef.current = record.created_at;
    }
    if (typeof record.updated_at === "string" && record.updated_at) {
      setCurrentRecordUpdatedAt(record.updated_at);
    }
  }, []);

  const resetDailyLogFields = useCallback(() => {
    setIsPeriodStart(false);
    setIsPeriodEnd(false);
    setIsSpotting(false);
    setSelectedFlow("");
    setPeriodColor({ name: "", hex: "" });
    setSelectedMoods([]);
    setSelectedSymptoms([]);
    setCravingText("");
    setDischargeType("");
    setDischargeConsistency("");
    setDischargeAmount("");
    setDischargeOdor("");
    setWhatYouNeed("");
    setGeneralNote("");
    setCurrentRecordCreatedAt(null);
    setCurrentRecordUpdatedAt(null);
    draftCreatedAtRef.current = null;
  }, []);

  const resetForm = useCallback(() => {
    userEditedRef.current = false;
    sideDirtyRef.current = { partnerNote: false, activity: false, intimacy: false };
    resetDailyLogFields();
    setIntimacyActs([]);
    setLibido("");
    setOrgasm(null);
    setActivityActs([]);
    setActivityDuration("");
    setActivityIntensity("");
    setHusbandNote("");
  }, [resetDailyLogFields]);

  const {
    isOnline,
    status,
    lastSavedAt,
    syncError,
    conflict,
    saveEntry,
    triggerAutosave,
    flushPendingAutosave,
    cancelPendingAutosave,
    clearDraft,
    resolveKeepLocal,
    resolveKeepServer,
  } = useOfflineResilience({
    userId: activeUserId,
    date: selectedDate,
    table: "daily_logs",
    dateColumn: "log_date",
    conflictTarget: "user_id,log_date",
    initialServerUpdatedAt: currentRecordUpdatedAt,
    onServerRestore: (serverData) => {
      userEditedRef.current = false;
      applyRecordToState(serverData);
      setMessage("Server version restored.");
    },
  });

  const generatePayload = useCallback(() => {
    const timestamps = buildSyncTimestamps({
      created_at: currentRecordCreatedAt || draftCreatedAtRef.current,
      updated_at: currentRecordUpdatedAt,
    });

    if (!draftCreatedAtRef.current) {
      draftCreatedAtRef.current = timestamps.created_at;
    }

    return {
      is_period_start: isPeriodStart,
      is_period_end: isPeriodEnd,
      is_spotting: isSpotting,
      flow: selectedFlow || null,
      period_color: periodColor.name || null,
      period_color_hex: periodColor.hex || null,
      mood: selectedMoods.length > 0 ? selectedMoods.join(", ") : null,
      symptoms: selectedSymptoms,
      discharge: dischargeType || null,
      discharge_consistency: dischargeConsistency || null,
      discharge_amount: dischargeAmount || null,
      discharge_odor: dischargeOdor || null,
      cravings: normalizeRichHtml(cravingText),
      what_you_need_note: normalizeRichHtml(whatYouNeed),
      note: normalizeRichHtml(generalNote),
      created_at: timestamps.created_at,
      updated_at: timestamps.updated_at,
    };
  }, [
    isPeriodStart,
    isPeriodEnd,
    isSpotting,
    selectedFlow,
    periodColor,
    selectedMoods,
    selectedSymptoms,
    dischargeType,
    dischargeConsistency,
    dischargeAmount,
    dischargeOdor,
    cravingText,
    whatYouNeed,
    generalNote,
    currentRecordCreatedAt,
    currentRecordUpdatedAt,
  ]);

  useEffect(() => {
    if (!userEditedRef.current || !selectedDate) return;
    triggerAutosave(generatePayload(), true);
  }, [generatePayload, selectedDate, triggerAutosave]);

  const markEdited = () => {
    userEditedRef.current = true;
  };

  const scheduleActivitySync = useCallback(
    (dateStr: string, nextRecord: LocalActivityRecord) => {
      if (!dateStr) return;
      sideDirtyRef.current.activity = true;
      if (activeUserId && activeUserId !== "local-user") {
        saveLocalActivity(activeUserId, dateStr, nextRecord);
        setSidePending(activeUserId, "activity_entries", dateStr, true);
      }
      if (activityTimerRef.current) {
        clearTimeout(activityTimerRef.current);
      }
      activityTimerRef.current = setTimeout(() => {
        activityTimerRef.current = null;
        void syncActivityToDb(dateStr, nextRecord);
      }, 600);
    },
    [activeUserId, syncActivityToDb],
  );

  const scheduleIntimacySync = useCallback(
    (dateStr: string, nextRecord: LocalIntimacyRecord) => {
      if (!dateStr) return;
      sideDirtyRef.current.intimacy = true;
      if (activeUserId && activeUserId !== "local-user") {
        saveLocalIntimacy(activeUserId, dateStr, nextRecord);
        setSidePending(activeUserId, "intimacy_entries", dateStr, true);
      }
      if (intimacyTimerRef.current) {
        clearTimeout(intimacyTimerRef.current);
      }
      intimacyTimerRef.current = setTimeout(() => {
        intimacyTimerRef.current = null;
        void syncIntimacyToDb(dateStr, nextRecord);
      }, 600);
    },
    [activeUserId, syncIntimacyToDb],
  );

  const handleHusbandNoteChange = (val: string) => {
    setHusbandNote(val);
    sideDirtyRef.current.partnerNote = true;
    if (activeUserId && activeUserId !== "local-user" && selectedDate) {
      saveLocalPartnerNote(activeUserId, selectedDate, val);
      setSidePending(activeUserId, "husband_notes", selectedDate, true);
    }
    if (partnerNoteTimerRef.current) {
      clearTimeout(partnerNoteTimerRef.current);
    }
    partnerNoteTimerRef.current = setTimeout(() => {
      partnerNoteTimerRef.current = null;
      void syncPartnerNoteToDb(selectedDate, val);
    }, 600);
  };

  const handleActivityToggle = (item: string) => {
    let nextActs: string[];
    if (item === "Didn't exercise") {
      nextActs = activityActs.includes(item) ? [] : ["Didn't exercise"];
    } else {
      const cleaned = activityActs.filter((x) => x !== "Didn't exercise");
      nextActs = cleaned.includes(item)
        ? cleaned.filter((x) => x !== item)
        : [...cleaned, item];
    }
    setActivityActs(nextActs);
    scheduleActivitySync(selectedDate, {
      activities: nextActs,
      duration: activityDuration,
      intensity: activityIntensity,
    });
  };

  const handleActivityDurationChange = (val: string) => {
    const num = Number(val);
    const normalized =
      val.trim() !== "" && Number.isFinite(num) && num < 0 ? "0" : val;
    setActivityDuration(normalized);
    scheduleActivitySync(selectedDate, {
      activities: activityActs,
      duration: normalized,
      intensity: activityIntensity,
    });
  };

  const handleActivityIntensityChange = (val: string) => {
    setActivityIntensity(val);
    scheduleActivitySync(selectedDate, {
      activities: activityActs,
      duration: activityDuration,
      intensity: val,
    });
  };

  const handleIntimacyActToggle = (item: string) => {
    let nextActs: string[];
    if (item === "Didn't have sex") {
      nextActs = intimacyActs.includes(item) ? [] : ["Didn't have sex"];
    } else {
      const cleaned = intimacyActs.filter((x) => x !== "Didn't have sex");
      nextActs = cleaned.includes(item)
        ? cleaned.filter((x) => x !== item)
        : [...cleaned, item];
    }
    setIntimacyActs(nextActs);
    scheduleIntimacySync(selectedDate, {
      activities: nextActs,
      libido,
      orgasm,
    });
  };

  const handleLibidoToggle = (val: string) => {
    const nextLibido = val === libido ? "" : val;
    setLibido(nextLibido);
    scheduleIntimacySync(selectedDate, {
      activities: intimacyActs,
      libido: nextLibido,
      orgasm,
    });
  };

  const handleOrgasmToggle = (val: boolean) => {
    const nextOrgasm = orgasm === val ? null : val;
    setOrgasm(nextOrgasm);
    scheduleIntimacySync(selectedDate, {
      activities: intimacyActs,
      libido,
      orgasm: nextOrgasm,
    });
  };

  const flushPendingSideSaves = useCallback(async () => {
    const dateToFlush = selectedDateRef.current;
    if (!dateToFlush) return;
    const pending: Promise<SideSyncResult>[] = [];
    if (partnerNoteTimerRef.current) {
      clearTimeout(partnerNoteTimerRef.current);
      partnerNoteTimerRef.current = null;
      pending.push(syncPartnerNoteToDb(dateToFlush, husbandNote));
    }
    if (activityTimerRef.current) {
      clearTimeout(activityTimerRef.current);
      activityTimerRef.current = null;
      pending.push(
        syncActivityToDb(dateToFlush, {
          activities: activityActs,
          duration: activityDuration,
          intensity: activityIntensity,
        }),
      );
    }
    if (intimacyTimerRef.current) {
      clearTimeout(intimacyTimerRef.current);
      intimacyTimerRef.current = null;
      pending.push(
        syncIntimacyToDb(dateToFlush, {
          activities: intimacyActs,
          libido,
          orgasm,
        }),
      );
    }
    if (pending.length > 0) {
      await Promise.all(pending);
    }
  }, [
    husbandNote,
    activityActs,
    activityDuration,
    activityIntensity,
    intimacyActs,
    libido,
    orgasm,
    syncPartnerNoteToDb,
    syncActivityToDb,
    syncIntimacyToDb,
  ]);

  const flushAllPendingSaves = useCallback(async () => {
    await Promise.all([flushPendingAutosave(), flushPendingSideSaves()]);
  }, [flushPendingAutosave, flushPendingSideSaves]);

  const fetchExistingLog = useCallback(
    async (dateToFetch: string) => {
      const seq = ++fetchSeqRef.current;
      setLoading(true);
      setMessage("");
      userEditedRef.current = false;
      draftCreatedAtRef.current = null;

      resetForm();

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (seq !== fetchSeqRef.current) return;

      let foundSideData = false;
      let hadFetchError = false;

      if (user) {
        setActiveUserId(user.id);

        const [
          { data: allIntimacy, error: intimacyErr },
          { data: allActivities, error: activityErr },
          { data: allHNotes, error: hNotesErr },
        ] = await Promise.all([
          supabase.from("intimacy_entries").select("*").eq("user_id", user.id),
          supabase.from("activity_entries").select("*").eq("user_id", user.id),
          supabase.from("husband_notes").select("*").eq("user_id", user.id),
        ]);

        if (seq !== fetchSeqRef.current) return;

        const intimacyRows = (allIntimacy || []).filter(
          (row: SupabaseFlexibleRow) =>
            (row.entry_date || row.date || row.log_date) === dateToFetch,
        );
        const localIntimacy = getLocalIntimacy(user.id, dateToFetch);
        const intimacyPending = isSidePending(
          user.id,
          "intimacy_entries",
          dateToFetch,
        );
        if (intimacyErr) {
          hadFetchError = true;
          if (localIntimacy) {
            setIntimacyActs(
              canonicalizeSelectionList(
                parseStringArray(localIntimacy.activities),
                INTIMACY_ACTS,
              ),
            );
            setLibido(localIntimacy.libido);
            setOrgasm(localIntimacy.orgasm);
            foundSideData = true;
          }
        } else if (intimacyPending && localIntimacy) {
          setIntimacyActs(
            canonicalizeSelectionList(
              parseStringArray(localIntimacy.activities),
              INTIMACY_ACTS,
            ),
          );
          setLibido(localIntimacy.libido);
          setOrgasm(localIntimacy.orgasm);
          foundSideData = true;
        } else if (intimacyRows.length > 0) {
          const parsed = parseIntimacyRows(intimacyRows);
          setIntimacyActs(parsed.activities);
          setLibido(parsed.libido);
          setOrgasm(parsed.orgasm);
          saveLocalIntimacy(user.id, dateToFetch, parsed);
          if (
            parsed.activities.length > 0 ||
            parsed.libido !== "" ||
            parsed.orgasm !== null
          ) {
            foundSideData = true;
          }
        } else {
          // Server is authoritative when online with no pending local edits
          saveLocalIntimacy(user.id, dateToFetch, null);
        }

        const activityRows = (allActivities || []).filter(
          (row: SupabaseFlexibleRow) =>
            (row.date || row.entry_date || row.log_date) === dateToFetch,
        );
        const localActivity = getLocalActivity(user.id, dateToFetch);
        const activityPending = isSidePending(
          user.id,
          "activity_entries",
          dateToFetch,
        );
        if (activityErr) {
          hadFetchError = true;
          if (localActivity) {
            setActivityActs(
              canonicalizeSelectionList(
                parseStringArray(localActivity.activities),
                ACTIVITIES,
              ),
            );
            setActivityDuration(localActivity.duration);
            setActivityIntensity(localActivity.intensity);
            foundSideData = true;
          }
        } else if (activityPending && localActivity) {
          setActivityActs(
            canonicalizeSelectionList(
              parseStringArray(localActivity.activities),
              ACTIVITIES,
            ),
          );
          setActivityDuration(localActivity.duration);
          setActivityIntensity(localActivity.intensity);
          foundSideData = true;
        } else if (activityRows.length > 0) {
          const parsed = parseActivityRows(activityRows);
          setActivityActs(parsed.activities);
          setActivityDuration(parsed.duration);
          setActivityIntensity(parsed.intensity);
          saveLocalActivity(user.id, dateToFetch, parsed);
          if (
            parsed.activities.length > 0 ||
            parsed.duration !== "" ||
            parsed.intensity !== ""
          ) {
            foundSideData = true;
          }
        } else {
          saveLocalActivity(user.id, dateToFetch, null);
        }

        const hNote = (allHNotes || []).find(
          (row: SupabaseFlexibleRow) =>
            (row.date || row.entry_date || row.log_date) === dateToFetch,
        );
        const localPartnerText = getLocalPartnerNote(user.id, dateToFetch);
        const notePending = isSidePending(
          user.id,
          "husband_notes",
          dateToFetch,
        );
        if (hNotesErr) {
          hadFetchError = true;
          setHusbandNote(localPartnerText || "");
          if (stripHtmlToPlainText(localPartnerText || "")) {
            foundSideData = true;
          }
        } else if (notePending && localPartnerText) {
          setHusbandNote(localPartnerText);
          if (stripHtmlToPlainText(localPartnerText)) {
            foundSideData = true;
          }
        } else if (hNote?.content) {
          setHusbandNote(hNote.content);
          if (stripHtmlToPlainText(hNote.content)) {
            foundSideData = true;
            saveLocalPartnerNote(user.id, dateToFetch, hNote.content);
          } else {
            saveLocalPartnerNote(user.id, dateToFetch, "");
          }
        } else {
          saveLocalPartnerNote(user.id, dateToFetch, "");
          setHusbandNote("");
        }
      }

      try {
        const localDraft = await getLocalDraft(`daily_logs_${dateToFetch}`);
        if (seq !== fetchSeqRef.current) return;
        const draftMatchesUser =
          !user || !localDraft?.userId || localDraft.userId === user.id;
        if (
          localDraft &&
          draftMatchesUser &&
          !localDraft.synced &&
          localDraft.payload
        ) {
          applyRecordToState(localDraft.payload);
          setIsExistingLog(true);
          setLoading(false);
          return;
        }
      } catch {
        // Ignore IndexedDB lookup errors
      }

      if (!user) {
        setLoading(false);
        return;
      }

      // 5. Hydrate daily_logs from Supabase

      const { data: logRows, error: logErr } = await supabase
        .from("daily_logs")
        .select("*")
        .eq("user_id", user.id)
        .eq("log_date", dateToFetch)
        .order("updated_at", { ascending: false })
        .limit(1);

      if (seq !== fetchSeqRef.current) return;

      if (logErr) {
        hadFetchError = true;
        if (foundSideData) {
          setIsExistingLog(true);
        }
        setMessage("Unable to load saved log from cloud. Please check your connection.");
        setLoading(false);
        return;
      }

      const log = logRows?.[0];

      if (log || foundSideData) {
        setIsExistingLog(true);
        if (log) {
          applyRecordToState(log);
        } else {
          resetDailyLogFields();
        }
      } else {
        setIsExistingLog(false);
        resetForm();
      }
      if (hadFetchError) {
        setMessage("Some sections could not sync from cloud; showing local copies.");
      }
      setLoading(false);
    },
    [supabase, applyRecordToState, resetDailyLogFields, resetForm],
  );

  useEffect(() => {
    async function init() {
      const params = new URLSearchParams(window.location.search);
      const targetDate =
        parseValidDateParam(params.get("date")) ||
        format(new Date(), "yyyy-MM-dd");
      selectedDateRef.current = targetDate;
      setSelectedDate(targetDate);

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        setActiveUserId(user.id);
        const { data } = await supabase
          .from("profiles")
          .select("private_mode_enabled")
          .eq("id", user.id)
          .maybeSingle();
        setIsPrivateMode(Boolean(data?.private_mode_enabled));
      } else {
        setIsPrivateMode(false);
      }

      fetchExistingLog(targetDate);
    }
    init();
  }, [supabase, fetchExistingLog]);

  const navigateToDate = async (targetDate: string) => {
    if (redirectTimerRef.current) {
      clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }
    pendingTargetDateRef.current = targetDate;
    await flushAllPendingSaves();
    if (pendingTargetDateRef.current !== targetDate) return;
    pendingTargetDateRef.current = null;
    selectedDateRef.current = targetDate;
    setSelectedDate(targetDate);
    fetchExistingLog(targetDate);
  };

  const handleDateScroll = async (days: number) => {
    const baseDate = pendingTargetDateRef.current || selectedDateRef.current;
    if (!baseDate) return;
    const newDate = format(addDays(parseISO(baseDate), days), "yyyy-MM-dd");
    await navigateToDate(newDate);
  };

  const handleDirectDateSelect = async (dateStr: string) => {
    const valid = parseValidDateParam(dateStr);
    if (!valid) return;
    const currentTarget =
      pendingTargetDateRef.current || selectedDateRef.current;
    if (valid === currentTarget) return;
    await navigateToDate(valid);
  };

  const handleJumpToToday = async () => {
    const todayStr = format(new Date(), "yyyy-MM-dd");
    await navigateToDate(todayStr);
  };

  const sevenDayStrip = useMemo(() => {
    if (!selectedDate) return [];
    const base = parseISO(selectedDate);
    if (Number.isNaN(base.getTime())) return [];
    const todayStr = format(new Date(), "yyyy-MM-dd");
    return [-3, -2, -1, 0, 1, 2, 3].map((offset) => {
      const d = addDays(base, offset);
      const dateStr = format(d, "yyyy-MM-dd");
      return {
        dateStr,
        dayShort: format(d, "EEE"),
        dayNum: format(d, "dd"),
        isSelected: offset === 0,
        isToday: dateStr === todayStr,
      };
    });
  }, [selectedDate]);

  const handleCopyYesterday = async () => {
    const copyDate = selectedDateRef.current;
    if (!copyDate) return;
    const copySeq = fetchSeqRef.current;
    const isStale = () =>
      fetchSeqRef.current !== copySeq || selectedDateRef.current !== copyDate;

    setLoading(true);
    setMessage("");

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (isStale()) return;
      if (!user) {
        setLoading(false);
        return;
      }

      const yesterday = format(subDays(parseISO(copyDate), 1), "yyyy-MM-dd");

      const [
        { data: logRows },
        { data: allActivities },
        { data: allIntimacy },
        { data: allHNotes },
      ] = await Promise.all([
        supabase
          .from("daily_logs")
          .select("*")
          .eq("user_id", user.id)
          .eq("log_date", yesterday)
          .order("updated_at", { ascending: false })
          .limit(1),
        supabase.from("activity_entries").select("*").eq("user_id", user.id),
        supabase.from("intimacy_entries").select("*").eq("user_id", user.id),
        supabase.from("husband_notes").select("*").eq("user_id", user.id),
      ]);

      if (isStale()) return;

      let yLog: DailyLogRecord | null =
        (logRows?.[0] as DailyLogRecord | undefined) || null;

      if (!yLog) {
        try {
          const yDraft = await getLocalDraft(`daily_logs_${yesterday}`);
          if (isStale()) return;
          if (
            yDraft?.payload &&
            (!yDraft.userId || yDraft.userId === user.id)
          ) {
            yLog = yDraft.payload as DailyLogRecord;
          }
        } catch {
          // Ignore IndexedDB errors
        }
      }

      const yActivityRows = (allActivities || []).filter(
        (row: SupabaseFlexibleRow) =>
          (row.date || row.entry_date || row.log_date) === yesterday,
      );
      const yActivity: LocalActivityRecord | null =
        yActivityRows.length > 0
          ? parseActivityRows(yActivityRows)
          : getLocalActivity(user.id, yesterday);

      const yIntimacyRows = (allIntimacy || []).filter(
        (row: SupabaseFlexibleRow) =>
          (row.entry_date || row.date || row.log_date) === yesterday,
      );
      const yIntimacy: LocalIntimacyRecord | null =
        yIntimacyRows.length > 0
          ? parseIntimacyRows(yIntimacyRows)
          : getLocalIntimacy(user.id, yesterday);

      const yHNoteRow = (allHNotes || []).find(
        (row: SupabaseFlexibleRow) =>
          (row.date || row.entry_date || row.log_date) === yesterday,
      );
      const yPartnerNote =
        yHNoteRow?.content || getLocalPartnerNote(user.id, yesterday) || "";

      const hasYActivity = Boolean(
        yActivity &&
        (yActivity.activities.length > 0 ||
          yActivity.duration !== "" ||
          yActivity.intensity !== ""),
      );
      const hasYIntimacy = Boolean(
        yIntimacy &&
        (yIntimacy.activities.length > 0 ||
          yIntimacy.libido !== "" ||
          yIntimacy.orgasm !== null),
      );
      const hasYPartnerNote = Boolean(
        !isPrivateMode && stripHtmlToPlainText(yPartnerNote),
      );

      if (!yLog && !hasYActivity && !hasYIntimacy && !hasYPartnerNote) {
        setMessage("No log found for yesterday.");
        setLoading(false);
        return;
      }

      const nextOpen: Record<string, boolean> = { ...openSections };
      const failedSections: string[] = [];

      if (yLog) {
        // Intentionally do NOT copy is_period_start / is_period_end so cycle boundaries stay accurate
        let copiedFlow = yLog.flow || "";
        let copiedSpotting = Boolean(yLog.is_spotting);
        if (copiedSpotting && !copiedFlow) {
          copiedFlow = "Spotting";
        } else if (copiedFlow && copiedFlow !== "Spotting") {
          copiedSpotting = false;
        }

        const copiedMoods = canonicalizeSelectionList(
          parseStringArray(yLog.mood),
          MOODS,
          ["Fine"],
        );
        const copiedSymptoms = canonicalizeSelectionList(
          parseStringArray(yLog.symptoms),
          ALL_SYMPTOMS_FLAT,
          ["None"],
        );

        setSelectedFlow(copiedFlow);
        setIsSpotting(copiedSpotting);
        setPeriodColor({
          name: yLog.period_color || "",
          hex: yLog.period_color_hex || "",
        });
        setSelectedMoods(copiedMoods);
        setSelectedSymptoms(copiedSymptoms);
        setDischargeType(yLog.discharge || "");
        setDischargeConsistency(yLog.discharge_consistency || "");
        setDischargeAmount(yLog.discharge_amount || "");
        setDischargeOdor(yLog.discharge_odor || "");
        setCravingText(yLog.cravings || "");
        setWhatYouNeed(yLog.what_you_need_note || "");
        setGeneralNote(yLog.note || "");

        const timestamps = buildSyncTimestamps({
          created_at: currentRecordCreatedAt || draftCreatedAtRef.current,
          updated_at: currentRecordUpdatedAt,
        });
        if (!draftCreatedAtRef.current) {
          draftCreatedAtRef.current = timestamps.created_at;
        }

        const copiedPayload = {
          is_period_start: isPeriodStart,
          is_period_end: isPeriodEnd,
          is_spotting: copiedSpotting,
          flow: copiedFlow || null,
          period_color: yLog.period_color || null,
          period_color_hex: yLog.period_color_hex || null,
          mood: copiedMoods.length > 0 ? copiedMoods.join(", ") : null,
          symptoms: copiedSymptoms,
          discharge: yLog.discharge || null,
          discharge_consistency: yLog.discharge_consistency || null,
          discharge_amount: yLog.discharge_amount || null,
          discharge_odor: yLog.discharge_odor || null,
          cravings: normalizeRichHtml(yLog.cravings || ""),
          what_you_need_note: normalizeRichHtml(yLog.what_you_need_note || ""),
          note: normalizeRichHtml(yLog.note || ""),
          created_at: timestamps.created_at,
          updated_at: timestamps.updated_at,
        };

        const ok = await saveEntry(
          copiedPayload,
          typeof navigator === "undefined" ? true : navigator.onLine,
        );
        if (isStale()) return;
        if (!ok) failedSections.push("daily log");

        if (copiedFlow || copiedSpotting || yLog.period_color)
          nextOpen.period = true;
        if (copiedMoods.length > 0) nextOpen.moods = true;
        if (copiedSymptoms.length > 0) nextOpen.symptoms = true;
        if (
          yLog.discharge ||
          yLog.discharge_consistency ||
          yLog.discharge_amount ||
          yLog.discharge_odor
        ) {
          nextOpen.discharge = true;
        }
        if (stripHtmlToPlainText(yLog.cravings || "")) nextOpen.cravings = true;
        if (
          stripHtmlToPlainText(yLog.what_you_need_note || "") ||
          stripHtmlToPlainText(yLog.note || "")
        ) {
          nextOpen.notes = true;
        }
      }

      if (hasYActivity && yActivity) {
        setActivityActs(yActivity.activities);
        setActivityDuration(yActivity.duration);
        setActivityIntensity(yActivity.intensity);
        nextOpen.activity = true;
        const res = await syncActivityToDb(copyDate, yActivity);
        if (isStale()) return;
        if (!res.ok) failedSections.push("activity");
      }

      if (hasYIntimacy && yIntimacy) {
        setIntimacyActs(yIntimacy.activities);
        setLibido(yIntimacy.libido);
        setOrgasm(yIntimacy.orgasm);
        nextOpen.intimacy = true;
        const res = await syncIntimacyToDb(copyDate, yIntimacy);
        if (isStale()) return;
        if (!res.ok) failedSections.push("intimacy");
      }

      if (hasYPartnerNote) {
        setHusbandNote(yPartnerNote);
        nextOpen.notes = true;
        const res = await syncPartnerNoteToDb(copyDate, yPartnerNote);
        if (isStale()) return;
        if (!res.ok) failedSections.push("partner note");
      }

      setIsExistingLog(true);
      setOpenSections(nextOpen);
      setMessage(
        failedSections.length > 0
          ? `Copied yesterday's log locally, but failed to sync: ${failedSections.join(", ")}.`
          : "Yesterday's full log copied across all sections and saved. ✨",
      );
    } finally {
      if (!isStale()) {
        setLoading(false);
      }
    }
  };

  const toggleSection = (section: string) =>
    setOpenSections((prev) => ({ ...prev, [section]: !prev[section] }));

  const allSectionsOpen = Object.values(openSections).every(Boolean);
  const toggleAllSections = () => {
    const nextState = !allSectionsOpen;
    setOpenSections({
      period: nextState,
      moods: nextState,
      symptoms: nextState,
      cravings: nextState,
      discharge: nextState,
      intimacy: nextState,
      activity: nextState,
      notes: nextState,
    });
  };

  const toggleArrayItem = (
    item: string,
    array: string[],
    setter: (val: string[]) => void,
  ) => {
    markEdited();
    if (array.includes(item)) {
      setter(array.filter((i) => i !== item));
    } else {
      setter([...array, item]);
    }
  };

  const toggleCraving = (item: string) => {
    markEdited();
    const existing = parseCravingItems(cravingText);
    const alreadyExists = existing.some(
      (s) => s.toLowerCase() === item.toLowerCase(),
    );
    if (alreadyExists) {
      setCravingText((prev) => removeItemFromCravingHtml(prev, item));
    } else {
      setCravingText((prev) => appendItemToRichHtml(prev, item));
    }
  };

  const handleDelete = async () => {
    if (
      !confirm(
        "Are you sure you want to completely delete the log for this date?",
      )
    )
      return;
    const targetDate = selectedDateRef.current;
    if (!targetDate) return;

    setLoading(true);
    setMessage("");
    if (redirectTimerRef.current) {
      clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }
    if (partnerNoteTimerRef.current) {
      clearTimeout(partnerNoteTimerRef.current);
      partnerNoteTimerRef.current = null;
    }
    if (activityTimerRef.current) {
      clearTimeout(activityTimerRef.current);
      activityTimerRef.current = null;
    }
    if (intimacyTimerRef.current) {
      clearTimeout(intimacyTimerRef.current);
      intimacyTimerRef.current = null;
    }
    cancelPendingAutosave();
    sideDirtyRef.current = { partnerNote: false, activity: false, intimacy: false };

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setMessage("Unable to delete: please sign in again.");
        return;
      }

      const deleteErrors: string[] = [];

      const { error: dailyErr } = await supabase
        .from("daily_logs")
        .delete()
        .eq("user_id", user.id)
        .eq("log_date", targetDate);
      if (dailyErr) deleteErrors.push("daily log");

      const [
        { data: allIntimacy, error: intReadErr },
        { data: allActivities, error: actReadErr },
        { data: allNotes, error: noteReadErr },
      ] = await Promise.all([
        supabase.from("intimacy_entries").select("*").eq("user_id", user.id),
        supabase.from("activity_entries").select("*").eq("user_id", user.id),
        supabase.from("husband_notes").select("*").eq("user_id", user.id),
      ]);

      if (intReadErr) {
        deleteErrors.push("intimacy");
      } else {
        for (const row of allIntimacy || []) {
          if (
            (row.entry_date || row.date || row.log_date) === targetDate &&
            row.id
          ) {
            const { error } = await supabase
              .from("intimacy_entries")
              .delete()
              .eq("id", row.id);
            if (error) deleteErrors.push("intimacy");
          }
        }
      }

      if (actReadErr) {
        deleteErrors.push("activity");
      } else {
        for (const row of allActivities || []) {
          if (
            (row.date || row.entry_date || row.log_date) === targetDate &&
            row.id
          ) {
            const { error } = await supabase
              .from("activity_entries")
              .delete()
              .eq("id", row.id);
            if (error) deleteErrors.push("activity");
          }
        }
      }

      if (noteReadErr) {
        deleteErrors.push("partner note");
      } else {
        for (const row of allNotes || []) {
          if (
            (row.date || row.entry_date || row.log_date) === targetDate &&
            row.id
          ) {
            const { error } = await supabase
              .from("husband_notes")
              .delete()
              .eq("id", row.id);
            if (error) deleteErrors.push("partner note");
          }
        }
      }

      if (deleteErrors.length > 0) {
        const uniqueErrs = Array.from(new Set(deleteErrors));
        setMessage(
          `Could not fully delete: ${uniqueErrs.join(", ")}. Please check your connection and try again.`,
        );
        return;
      }

      await clearDraft();
      saveLocalPartnerNote(user.id, targetDate, "");
      saveLocalActivity(user.id, targetDate, null);
      saveLocalIntimacy(user.id, targetDate, null);
      setSidePending(user.id, "husband_notes", targetDate, false);
      setSidePending(user.id, "activity_entries", targetDate, false);
      setSidePending(user.id, "intimacy_entries", targetDate, false);

      setMessage("Log deleted successfully. ✨");
      setIsExistingLog(false);
      resetForm();
      router.refresh();
      redirectTimerRef.current = setTimeout(() => {
        redirectTimerRef.current = null;
        router.push("/calendar");
      }, 800);
    } catch (err) {
      setMessage(
        `Error deleting log: ${err instanceof Error ? err.message : "Please try again."}`,
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetDate = selectedDateRef.current;
    if (!targetDate) return;

    setLoading(true);
    setMessage("");
    if (redirectTimerRef.current) {
      clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }

    const needPartnerSync =
      sideDirtyRef.current.partnerNote || Boolean(partnerNoteTimerRef.current);
    const needActivitySync =
      sideDirtyRef.current.activity || Boolean(activityTimerRef.current);
    const needIntimacySync =
      sideDirtyRef.current.intimacy || Boolean(intimacyTimerRef.current);

    if (partnerNoteTimerRef.current) {
      clearTimeout(partnerNoteTimerRef.current);
      partnerNoteTimerRef.current = null;
    }
    if (activityTimerRef.current) {
      clearTimeout(activityTimerRef.current);
      activityTimerRef.current = null;
    }
    if (intimacyTimerRef.current) {
      clearTimeout(intimacyTimerRef.current);
      intimacyTimerRef.current = null;
    }

    try {
      const success = await saveEntry(generatePayload(), true);

      const sideResults = await Promise.all([
        needPartnerSync
          ? syncPartnerNoteToDb(targetDate, husbandNote).then((r) => ({
              label: "partner note",
              res: r,
            }))
          : Promise.resolve({
              label: "partner note",
              res: { ok: true } as SideSyncResult,
            }),
        needActivitySync
          ? syncActivityToDb(targetDate, {
              activities: activityActs,
              duration: activityDuration,
              intensity: activityIntensity,
            }).then((r) => ({ label: "activity", res: r }))
          : Promise.resolve({
              label: "activity",
              res: { ok: true } as SideSyncResult,
            }),
        needIntimacySync
          ? syncIntimacyToDb(targetDate, {
              activities: intimacyActs,
              libido,
              orgasm,
            }).then((r) => ({ label: "intimacy", res: r }))
          : Promise.resolve({
              label: "intimacy",
              res: { ok: true } as SideSyncResult,
            }),
      ]);

      const failedSides: string[] = [];
      for (const item of sideResults) {
        if (!item.res.ok) {
          failedSides.push(item.label);
        } else if (!item.res.offline) {
          if (item.label === "partner note") sideDirtyRef.current.partnerNote = false;
          if (item.label === "activity") sideDirtyRef.current.activity = false;
          if (item.label === "intimacy") sideDirtyRef.current.intimacy = false;
        }
      }

      if (success && !isOnline) {
        setMessage("Saved safely to device! Will sync when reconnected.");
      } else if (!success && conflict) {
        setMessage("Conflict detected. Please resolve above.");
      } else if (!success) {
        setMessage(
          `Error syncing to cloud: ${syncError || "Please check your connection."}`,
        );
      } else if (failedSides.length > 0) {
        setMessage(
          `Daily log saved, but failed to sync: ${failedSides.join(", ")}. Local copy preserved.`,
        );
      } else {
        userEditedRef.current = false;
        setMessage(
          isExistingLog
            ? "MoonDay log updated successfully! ✨"
            : "MoonDay log saved successfully! ✨",
        );
        setIsExistingLog(true);
        router.refresh();
        redirectTimerRef.current = setTimeout(() => {
          redirectTimerRef.current = null;
          router.push("/calendar");
        }, 800);
      }
    } catch (err) {
      setMessage(
        `Error saving log: ${err instanceof Error ? err.message : "Please try again."}`,
      );
    } finally {
      setLoading(false);
    }
  };

  const parsedSelectedDate = selectedDate ? parseISO(selectedDate) : null;
  const hasValidSelectedDate = Boolean(
    parsedSelectedDate && !Number.isNaN(parsedSelectedDate.getTime()),
  );
  const isTodaySelected =
    hasValidSelectedDate &&
    format(parsedSelectedDate!, "yyyy-MM-dd") ===
      format(new Date(), "yyyy-MM-dd");

  const periodSummaryBadge = [
    isPeriodStart ? "Start Day" : isPeriodEnd ? "End Day" : null,
    selectedFlow || (isSpotting ? "Spotting" : null),
    periodColor.name || null,
  ]
    .filter(Boolean)
    .join(" • ");

  const safeMoodList = canonicalizeSelectionList(
    parseStringArray(selectedMoods),
    MOODS,
    ["Fine"],
  );
  const safeSymptomList = canonicalizeSelectionList(
    parseStringArray(selectedSymptoms),
    ALL_SYMPTOMS_FLAT,
    ["None"],
  );
  const safeActivityList = canonicalizeSelectionList(
    parseStringArray(activityActs),
    ACTIVITIES,
  );
  const safeIntimacyList = canonicalizeSelectionList(
    parseStringArray(intimacyActs),
    INTIMACY_ACTS,
  );
  const customMoods = safeMoodList.filter(
    (m) => m !== "Fine" && !MOODS.includes(m),
  );
  const customActivities = safeActivityList.filter(
    (a) => !ACTIVITIES.includes(a),
  );
  const customIntimacyActs = safeIntimacyList.filter(
    (a) => !INTIMACY_ACTS.includes(a),
  );
  const moodSummaryBadge = safeMoodList.includes("Fine")
    ? "Everything is fine"
    : safeMoodList.length > 0
      ? `${safeMoodList.length} selected`
      : undefined;
  const symptomSummaryBadge = safeSymptomList.includes("None")
    ? "None"
    : safeSymptomList.length > 0
      ? `${safeSymptomList.length} logged`
      : undefined;
  const safeActivityDuration = (() => {
    const trimmed = activityDuration.trim();
    if (!trimmed) return "";
    const n = Number(trimmed);
    return Number.isFinite(n) ? String(Math.max(0, Math.round(n))) : "";
  })();
  const activitySummaryBadge = [
    safeActivityList.includes("Didn't exercise")
      ? "Didn't exercise"
      : safeActivityList.length > 0
        ? `${safeActivityList.length} selected`
        : null,
    safeActivityDuration ? `${safeActivityDuration}m` : null,
    activityIntensity || null,
  ]
    .filter(Boolean)
    .join(" • ");
  const intimacySummaryBadge = [
    safeIntimacyList.includes("Didn't have sex")
      ? "Didn't have sex"
      : safeIntimacyList.length > 0
        ? `${safeIntimacyList.length} selected`
        : null,
    libido ? `Libido: ${libido}` : null,
    orgasm !== null ? (orgasm ? "Orgasm: Yes" : "Orgasm: No") : null,
  ]
    .filter(Boolean)
    .join(" • ");
  const cravingPlainText = stripHtmlToPlainText(cravingText);
  const cravingItems = parseCravingItems(cravingText);
  const cravingSummaryBadge =
    cravingItems.length > 0
      ? `${cravingItems.length} logged`
      : cravingPlainText
        ? "Logged"
        : undefined;
  const hasAnyNotes = Boolean(
    stripHtmlToPlainText(whatYouNeed) ||
    (!isPrivateMode && stripHtmlToPlainText(husbandNote)) ||
    stripHtmlToPlainText(generalNote),
  );

  return (
    <div className="animate-in fade-in duration-300 max-w-[820px] mx-auto pb-14 text-ink">
      <NetworkStatusBanner
        isOnline={isOnline}
        conflict={conflict}
        syncError={syncError}
        onKeepLocal={resolveKeepLocal}
        onKeepServer={resolveKeepServer}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#a55f78] mb-1">
            <Sparkles className="w-3.5 h-3.5 text-[#d990a8]" />
            <span>Daily Wellness & Cycle Check-In</span>
          </div>
          <h2 className="text-[24px] sm:text-[26px] font-bold text-ink tracking-tight leading-tight">
            Log your MoonDay
          </h2>
        </div>
        <div className="self-start sm:self-auto">
          <SaveStatusBadge status={status} lastSavedAt={lastSavedAt} />
        </div>
      </div>

      <div className="bg-white border border-line rounded-2xl p-3.5 sm:p-4 shadow-soft mb-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => handleDateScroll(-1)}
            aria-label="Previous day"
            className="w-10 h-10 rounded-xl border border-line bg-slate-50 hover:bg-[#fff0f3] hover:border-[#d990a8] hover:text-[#a55f78] text-muted flex items-center justify-center transition-all active:scale-95 shrink-0 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div
            onClick={() => router.push("/calendar")}
            className="flex-1 text-center group py-2 px-3 rounded-xl hover:bg-[#fff0f3]/40 transition-all border border-transparent hover:border-[#d990a8]/50 cursor-pointer"
            title="Click to open Calendar view"
          >
            <div className="flex items-center justify-center gap-2">
              <CalendarIcon className="w-4 h-4 text-[#d990a8] shrink-0" />
              <h3 className="text-[15px] sm:text-[17px] font-bold text-ink tracking-tight tabular-nums group-hover:text-[#a55f78] transition-colors">
                {hasValidSelectedDate
                  ? format(parsedSelectedDate!, "EEEE, MMMM do, yyyy")
                  : "Loading..."}
              </h3>
            </div>

            <div className="flex items-center justify-center gap-2 mt-1">
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  isTodaySelected
                    ? "bg-[#fff0f3] text-[#a55f78] border border-[#f4c2c2]"
                    : "bg-slate-100 text-muted"
                }`}
              >
                {isTodaySelected
                  ? "Today • Click to open Calendar"
                  : "Custom Date • Click to open Calendar"}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleDateScroll(1)}
            aria-label="Next day"
            className="w-10 h-10 rounded-xl border border-line bg-slate-50 hover:bg-[#fff0f3] hover:border-[#d990a8] hover:text-[#a55f78] text-muted flex items-center justify-center transition-all active:scale-95 shrink-0 cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {sevenDayStrip.length > 0 && (
          <div className="grid grid-cols-7 gap-1.5 mt-3 pt-3 border-t border-line/60">
            {sevenDayStrip.map((d) => (
              <button
                key={d.dateStr}
                type="button"
                onClick={() => handleDirectDateSelect(d.dateStr)}
                className={`py-2 px-1 rounded-xl flex flex-col items-center justify-center transition-all border tabular-nums cursor-pointer ${
                  d.isSelected
                    ? "bg-[#a55f78] text-white border-[#a55f78] shadow-soft scale-[1.02]"
                    : d.isToday
                      ? "bg-[#fff0f3] text-[#a55f78] border-[#f4c2c2] font-bold"
                      : "bg-slate-50 text-muted border-line hover:border-[#d990a8] hover:bg-white"
                }`}
              >
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider ${
                    d.isSelected ? "text-white/85" : "text-muted"
                  }`}
                >
                  {d.dayShort}
                </span>
                <span className="text-[13px] sm:text-[14px] font-extrabold mt-0.5">
                  {d.dayNum}
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="mt-3 pt-3 border-t border-line/70 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {!isTodaySelected && selectedDate && (
              <button
                type="button"
                onClick={handleJumpToToday}
                className="px-3 py-1.5 rounded-lg bg-[#fff0f3] border border-[#f4c2c2] text-[#a55f78] text-[11px] font-bold hover:brightness-95 transition-all cursor-pointer"
              >
                Return to Today
              </button>
            )}
            <button
              type="button"
              onClick={toggleAllSections}
              className="px-3 py-1.5 rounded-lg bg-slate-50 border border-line text-[11px] font-bold text-muted hover:text-ink hover:bg-slate-100 transition-colors cursor-pointer"
            >
              {allSectionsOpen
                ? "Collapse All Sections"
                : "Expand All Sections"}
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopyYesterday}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-white border border-line rounded-lg text-[12px] font-bold text-muted hover:text-[#a55f78] hover:border-[#d990a8] hover:bg-[#fff8fa] transition-all shadow-soft active:scale-[0.98] cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5 text-[#d990a8]" />
            <span>Copy Yesterday&apos;s Log</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-[78px] rounded-2xl bg-slate-50 animate-pulse border border-line"
            />
          ))}
        </div>
      ) : (
        <form onSubmit={handleSave}>
          <Accordion
            title="Moonday Details"
            subtitle="Cycle boundaries, flow volume & color palette"
            badge={periodSummaryBadge || undefined}
            icon={Droplet}
            iconColor="text-[#d990a8]"
            isOpen={openSections.period}
            onToggle={() => toggleSection("period")}
          >
            <div className="space-y-6 pt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <button
                  type="button"
                  onClick={() => {
                    markEdited();
                    setIsPeriodStart(!isPeriodStart);
                    if (isPeriodEnd) setIsPeriodEnd(false);
                  }}
                  className={`py-3.5 px-4 rounded-xl border font-bold text-[13px] transition-all flex items-center justify-between group cursor-pointer ${
                    isPeriodStart
                      ? "bg-[#fff0f3] border-[#d990a8] text-[#a55f78] shadow-soft"
                      : "bg-slate-50 border-line text-muted hover:border-[#eadfe4] hover:bg-white"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                        isPeriodStart
                          ? "border-[#a55f78] bg-[#a55f78] text-white"
                          : "border-line bg-white"
                      }`}
                    >
                      {isPeriodStart && <Check className="w-2.5 h-2.5" />}
                    </span>
                    <span>Confirmed Start Day</span>
                  </span>
                  {isPeriodStart && (
                    <CheckCircle2 className="w-4 h-4 text-[#a55f78]" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    markEdited();
                    setIsPeriodEnd(!isPeriodEnd);
                    if (isPeriodStart) setIsPeriodStart(false);
                  }}
                  className={`py-3.5 px-4 rounded-xl border font-bold text-[13px] transition-all flex items-center justify-between group cursor-pointer ${
                    isPeriodEnd
                      ? "bg-[#fff0f3] border-[#d990a8] text-[#a55f78] shadow-soft"
                      : "bg-slate-50 border-line text-muted hover:border-[#eadfe4] hover:bg-white"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                        isPeriodEnd
                          ? "border-[#a55f78] bg-[#a55f78] text-white"
                          : "border-line bg-white"
                      }`}
                    >
                      {isPeriodEnd && <Check className="w-2.5 h-2.5" />}
                    </span>
                    <span>Confirmed End Day</span>
                  </span>
                  {isPeriodEnd && (
                    <CheckCircle2 className="w-4 h-4 text-[#a55f78]" />
                  )}
                </button>
              </div>

              <div className="pt-5 border-t border-line">
                <label className="block text-[11px] font-bold text-muted mb-3 uppercase tracking-[0.12em]">
                  Flow Intensity
                </label>
                <div className="flex flex-wrap gap-2">
                  {[
                    "Very heavy",
                    "Heavy",
                    "Medium",
                    "Low",
                    "Spotting",
                    "No bleeding",
                  ].map((f) => (
                    <Chip
                      key={f}
                      label={f}
                      selected={
                        selectedFlow === f || (f === "Spotting" && isSpotting)
                      }
                      onClick={() => {
                        markEdited();
                        if (f === "Spotting") {
                          const nextSpotting = !isSpotting;
                          setIsSpotting(nextSpotting);
                          setSelectedFlow(nextSpotting ? f : "");
                        } else {
                          setSelectedFlow(f === selectedFlow ? "" : f);
                          setIsSpotting(false);
                        }
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="pt-5 border-t border-line">
                <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
                  <div className="flex items-center gap-2.5">
                    <label className="block text-[11px] font-bold text-muted uppercase tracking-[0.12em]">
                      Moonday Color
                    </label>
                    {periodColor.name && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#fff0f3] border border-[#f4c2c2] text-[11px] font-bold text-[#a55f78]">
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-line"
                          style={{ backgroundColor: periodColor.hex }}
                        />
                        {periodColor.name}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowCustomColor(!showCustomColor)}
                    className="inline-flex items-center gap-1 text-[11px] text-[#a35f78] hover:underline font-bold cursor-pointer"
                  >
                    <Palette className="w-3.5 h-3.5" />
                    <span>
                      {showCustomColor ? "Hide Picker" : "Custom Picker"}
                    </span>
                  </button>
                </div>

                {showCustomColor && (
                  <div className="flex items-center gap-3 mb-3 p-3.5 bg-slate-50 rounded-xl border border-line">
                    <input
                      type="color"
                      aria-label="Custom color picker"
                      value={periodColor.hex || "#000000"}
                      onChange={(e) => {
                        markEdited();
                        setPeriodColor({ name: "Custom", hex: e.target.value });
                      }}
                      className="w-[42px] h-[42px] rounded-lg cursor-pointer border border-line bg-white p-0.5"
                    />
                    <div>
                      <div className="text-[13px] font-bold text-ink">
                        {periodColor.hex || "Select a custom shade"}
                      </div>
                      <div className="text-[11px] text-muted">
                        Tap the swatch box to open your device color wheel
                      </div>
                    </div>
                  </div>
                )}

                <div className="h-[200px] overflow-y-auto border border-line rounded-xl p-2.5 bg-slate-50 grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {COLORS.map((c) => {
                    const isSelected = periodColor.name === c.name;
                    return (
                      <button
                        type="button"
                        key={c.name}
                        onClick={() => {
                          markEdited();
                          setPeriodColor(
                            isSelected ? { name: "", hex: "" } : c,
                          );
                        }}
                        className={`flex items-center gap-2.5 p-2 rounded-lg border transition-all text-left cursor-pointer ${
                          isSelected
                            ? "bg-white border-[#d990a8] ring-2 ring-[#d990a8]/25 shadow-soft"
                            : "border-transparent hover:bg-white hover:border-line"
                        }`}
                      >
                        <span
                          className="w-5 h-5 rounded-full shrink-0 border border-line shadow-soft"
                          style={{ backgroundColor: c.hex }}
                        />
                        <span className="text-[11px] leading-tight text-ink font-semibold truncate">
                          {c.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </Accordion>

          <Accordion
            title="Mood & Feelings"
            subtitle="Emotional reflections & affective state"
            badge={moodSummaryBadge}
            icon={Smile}
            iconColor="text-[#d990a8]"
            isOpen={openSections.moods}
            onToggle={() => toggleSection("moods")}
          >
            <div className="pt-4 space-y-4">
              <div className="pb-3 border-b border-line/60">
                <Chip
                  label="Everything is fine"
                  selected={safeMoodList.includes("Fine")}
                  onClick={() => {
                    markEdited();
                    setSelectedMoods(
                      safeMoodList.includes("Fine") ? [] : ["Fine"],
                    );
                  }}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                {MOODS.map((m) => (
                  <Chip
                    key={m}
                    label={m}
                    selected={safeMoodList.includes(m)}
                    onClick={() => {
                      const current = safeMoodList.filter((x) => x !== "Fine");
                      toggleArrayItem(m, current, setSelectedMoods);
                    }}
                  />
                ))}
              </div>
            {customMoods.length > 0 && (
                <div className="pt-3 border-t border-line/60 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted mr-1">
                    Other logged:
                  </span>
                  {customMoods.map((m) => (
                    <Chip
                      key={m}
                      label={m}
                      selected
                      onClick={() => toggleArrayItem(m, safeMoodList, setSelectedMoods)}
                    />
                  ))}
                </div>
              )}
            </div>
          </Accordion>

          <Accordion
            title="Physical Symptoms"
            subtitle="9 clinical categories • Instant search & filter"
            badge={symptomSummaryBadge}
            icon={Activity}
            iconColor="text-[#d990a8]"
            isOpen={openSections.symptoms}
            onToggle={() => toggleSection("symptoms")}
          >
            <div className="pt-4 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2">
                <Chip
                  label="No symptoms / Everything is fine"
                  selected={safeSymptomList.includes("None")}
                  onClick={() => {
                    markEdited();
                    setSelectedSymptoms(
                      safeSymptomList.includes("None") ? [] : ["None"],
                    );
                  }}
                />

                <div className="relative flex-1 max-w-[340px]">
                  <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={symptomSearch}
                    onChange={(e) => setSymptomSearch(e.target.value)}
                    placeholder={`Quick search ${ALL_SYMPTOMS_FLAT.length} symptoms...`}
                    aria-label="Quick search symptoms"
                    className="w-full pl-8 pr-8 py-2 bg-slate-50 border border-line rounded-xl text-[12px] text-ink outline-none focus:bg-white focus:border-[#d990a8] transition-colors"
                  />
                  {symptomSearch && (
                    <button
                      type="button"
                      onClick={() => setSymptomSearch("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {safeSymptomList.length > 0 && !safeSymptomList.includes("None") && (
                <div className="p-3.5 rounded-xl bg-[#fff8fa] border border-[#f4c2c2] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#a55f78]">
                      Selected Symptoms ({safeSymptomList.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        markEdited();
                        setSelectedSymptoms([]);
                      }}
                      className="text-[11px] font-bold text-muted hover:text-[#a55f78] transition-colors cursor-pointer"
                    >
                      Clear all
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {safeSymptomList.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() =>
                          toggleArrayItem(s, safeSymptomList, setSelectedSymptoms)
                        }
                        title={`Remove ${s}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-bold bg-[#a55f78] text-white hover:brightness-95 transition-all cursor-pointer"
                      >
                        <span>{s}</span>
                        <X className="w-3 h-3" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="grid grid-cols-1 gap-3.5">
                {Object.entries(SYMPTOMS).map(([category, items]) => {
                  const filteredItems = symptomSearch.trim()
                    ? items.filter((i) =>
                        i.toLowerCase().includes(symptomSearch.toLowerCase()),
                      )
                    : items;

                  if (filteredItems.length === 0) return null;

                  const countInCategory = items.filter((i) =>
                    safeSymptomList.includes(i),
                  ).length;

                  return (
                    <div
                      key={category}
                      className="p-4 rounded-xl bg-slate-50 border border-[#eadfe4]"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <label className="block text-[11px] font-bold text-[#a55f78] uppercase tracking-[0.12em]">
                          {category}
                        </label>
                        {countInCategory > 0 && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#fff0f3] text-[#a55f78] border border-[#f4c2c2] tabular-nums">
                            {countInCategory} active
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {filteredItems.map((s) => (
                          <Chip
                            key={s}
                            label={s}
                            selected={safeSymptomList.includes(s)}
                            onClick={() => {
                              const current = safeSymptomList.filter(
                                (x) => x !== "None",
                              );
                              toggleArrayItem(s, current, setSelectedSymptoms);
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </Accordion>

          <Accordion
            title="Vaginal Discharge"
            subtitle="Cervical fluid observation, consistency, amount & odor"
            badge={
              [
                dischargeType,
                dischargeConsistency,
                dischargeAmount,
                dischargeOdor,
              ]
                .filter(Boolean)
                .join(" • ") || undefined
            }
            icon={Droplet}
            iconColor="text-blue-400"
            isOpen={openSections.discharge}
            onToggle={() => toggleSection("discharge")}
          >
            <div className="pt-4 space-y-6">
              <div>
                <label className="block text-[11px] font-bold text-muted mb-3 uppercase tracking-[0.12em]">
                  Observation
                </label>
                <div className="flex flex-wrap gap-2">
                  {DISCHARGE_TYPES.map((d) => (
                    <Chip
                      key={d}
                      label={d}
                      selected={dischargeType === d}
                      onClick={() => {
                        markEdited();
                        setDischargeType(d === dischargeType ? "" : d);
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-line">
                <div>
                  <label className="block text-[11px] font-bold text-muted mb-1.5">
                    Consistency
                  </label>
                  <select
                    value={dischargeConsistency}
                    aria-label="Discharge Consistency"
                    onChange={(e) => {
                      markEdited();
                      setDischargeConsistency(e.target.value);
                    }}
                    className="w-full p-2.5 border border-line rounded-xl text-[12px] font-medium text-ink bg-slate-50 outline-none focus:bg-white focus:border-[#d990a8] transition-colors cursor-pointer"
                  >
                    <option value="">Not noted</option>
                    <option value="Thick">Thick</option>
                    <option value="Thin">Thin</option>
                    <option value="Stretchy">Stretchy</option>
                    <option value="Sticky">Sticky</option>
                    <option value="Watery">Watery</option>
                    <option value="Jelly-like">Jelly-like</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-muted mb-1.5">
                    Amount
                  </label>
                  <select
                    value={dischargeAmount}
                    aria-label="Discharge Amount"
                    onChange={(e) => {
                      markEdited();
                      setDischargeAmount(e.target.value);
                    }}
                    className="w-full p-2.5 border border-line rounded-xl text-[12px] font-medium text-ink bg-slate-50 outline-none focus:bg-white focus:border-[#d990a8] transition-colors cursor-pointer"
                  >
                    <option value="">Not noted</option>
                    <option value="Light">Light</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Heavy">Heavy</option>
                    <option value="Excessive">Excessive</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-muted mb-1.5">
                    Odor
                  </label>
                  <select
                    value={dischargeOdor}
                    aria-label="Discharge Odor"
                    onChange={(e) => {
                      markEdited();
                      setDischargeOdor(e.target.value);
                    }}
                    className="w-full p-2.5 border border-line rounded-xl text-[12px] font-medium text-ink bg-slate-50 outline-none focus:bg-white focus:border-[#d990a8] transition-colors cursor-pointer"
                  >
                    <option value="">None / Normal</option>
                    <option value="Unusual odor">Unusual odor</option>
                    <option value="Strong odor">Strong odor</option>
                    <option value="Fishy">Fishy</option>
                    <option value="Metallic">Metallic</option>
                    <option value="Sweet">Sweet</option>
                  </select>
                </div>
              </div>
            </div>
          </Accordion>

          <Accordion
            title="Food Cravings"
            subtitle="Metabolic & taste preferences today"
            badge={cravingSummaryBadge}
            icon={Coffee}
            iconColor="text-[#a56c81]"
            isOpen={openSections.cravings}
            onToggle={() => toggleSection("cravings")}
          >
            <div className="pt-4">
              <p className="text-[12px] text-muted mb-3">
                Tap any preset chip below to append it, or write and format your
                cravings directly below.
              </p>
              <div className="flex flex-wrap gap-2 mb-4 p-3.5 rounded-xl bg-slate-50 border border-line">
                {CRAVINGS.map((c) => {
                  const isAdded = cravingItems.some(
                    (s) => s.toLowerCase() === c.toLowerCase(),
                  );
                  return (
                    <button
                      type="button"
                      key={c}
                      onClick={() => toggleCraving(c)}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1 transition-all border cursor-pointer ${
                        isAdded
                          ? "bg-[#fff0f3] border-[#d990a8] text-[#a55f78]"
                          : "bg-white border-line text-muted hover:bg-[#fff0f3] hover:border-[#d990a8] hover:text-[#9e5872]"
                      }`}
                    >
                      {isAdded ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <Plus className="w-3 h-3" />
                      )}{" "}
                      {c}
                    </button>
                  );
                })}
              </div>
              <RichTextEditor
                value={cravingText}
                onChange={(html) => {
                  markEdited();
                  setCravingText(html);
                }}
                minHeightClass="min-h-[100px]"
                placeholder="E.g., Sweet, Chocolate, Ice cream, Pizza, warm soups..."
              />
            </div>
          </Accordion>

          <Accordion
            title="Physical Activity"
            subtitle="Movement, workouts & restorative rest"
            badge={activitySummaryBadge || undefined}
            icon={Wind}
            iconColor="text-muted"
            isOpen={openSections.activity}
            onToggle={() => toggleSection("activity")}
          >
            <div className="pt-4 space-y-5">
              <div className="flex flex-wrap gap-2">
                {ACTIVITIES.map((a) => (
                  <Chip
                    key={a}
                    label={a}
                    selected={activityActs.includes(a)}
                    onClick={() => handleActivityToggle(a)}
                  />
                ))}
              </div>
              {customActivities.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted mr-1">
                    Other logged:
                  </span>
                  {customActivities.map((a) => (
                    <Chip
                      key={a}
                      label={a}
                      selected
                      onClick={() => handleActivityToggle(a)}
                    />
                  ))}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-line">
                <div>
                  <label className="block text-[11px] font-bold text-muted mb-1.5">
                    Duration (minutes)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={activityDuration}
                    onChange={(e) =>
                      handleActivityDurationChange(e.target.value)
                    }
                    placeholder="e.g. 45"
                    className="w-full p-2.5 border border-line rounded-xl text-[12px] font-medium text-ink bg-slate-50 outline-none focus:bg-white focus:border-[#d990a8] transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-muted mb-1.5">
                    Intensity
                  </label>
                  <select
                    value={activityIntensity}
                    aria-label="Activity Intensity"
                    onChange={(e) =>
                      handleActivityIntensityChange(e.target.value)
                    }
                    className="w-full p-2.5 border border-line rounded-xl text-[12px] font-medium text-ink bg-slate-50 outline-none focus:bg-white focus:border-[#d990a8] transition-colors cursor-pointer"
                  >
                    <option value="">Not specified</option>
                    <option value="Very Low">Very Low</option>
                    <option value="Low">Low</option>
                    <option value="Moderate">Moderate</option>
                    <option value="High">High</option>
                    <option value="Maximum Effort">Maximum Effort</option>
                  </select>
                </div>
              </div>
            </div>
          </Accordion>

          <Accordion
            title="Sex & Sex Drive"
            subtitle="Strictly private • Excluded from clinical & dashboard exports"
            badge={intimacySummaryBadge || undefined}
            icon={Heart}
            iconColor="text-[#d990a8]"
            isOpen={openSections.intimacy}
            onToggle={() => toggleSection("intimacy")}
          >
            <div className="pt-4 space-y-6">
              <div className="text-[12px] text-[#a55f78] bg-[#fff0f3] border border-[#f4c2c2] px-3.5 py-2.5 rounded-xl flex items-center gap-2.5 font-medium">
                <Lock className="w-4 h-4 shrink-0 text-[#a55f78]" />
                <span>
                  This section is completely private and hidden from your
                  dashboard summaries and medical reports.
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-muted mb-3 uppercase tracking-[0.12em]">
                  Activity
                </label>
                <div className="flex flex-wrap gap-2">
                  {INTIMACY_ACTS.map((a) => (
                    <Chip
                      key={a}
                      label={a}
                      selected={intimacyActs.includes(a)}
                      onClick={() => handleIntimacyActToggle(a)}
                    />
                  ))}
                </div>
                {customIntimacyActs.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-3">
                    <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted mr-1">
                      Other logged:
                    </span>
                    {customIntimacyActs.map((a) => (
                      <Chip
                        key={a}
                        label={a}
                        selected
                        onClick={() => handleIntimacyActToggle(a)}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-line">
                <div>
                  <label className="block text-[11px] font-bold text-muted mb-2.5 uppercase tracking-[0.12em]">
                    Libido / Sex Drive
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {["Low", "Neutral", "High", "Very High"].map((l) => (
                      <Chip
                        key={l}
                        label={l}
                        selected={libido === l}
                        onClick={() => handleLibidoToggle(l)}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-muted mb-2.5 uppercase tracking-[0.12em]">
                    Orgasm reached?
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <Chip
                      label="Yes"
                      selected={orgasm === true}
                      onClick={() => handleOrgasmToggle(true)}
                    />
                    <Chip
                      label="No"
                      selected={orgasm === false}
                      onClick={() => handleOrgasmToggle(false)}
                    />
                  </div>
                </div>
              </div>
            </div>
          </Accordion>

          {/* PERSONAL NOTES SECTION */}
          
          <Accordion
            title="Personal Notes"
            subtitle="Self-care needs, private partner notes & daily reflections"
            badge={hasAnyNotes ? "Written" : undefined}
            icon={AlignLeft}
            iconColor="text-ink"
            isOpen={openSections.notes}
            onToggle={() => toggleSection("notes")}
          >
            <div className="pt-4 space-y-6">
              <div className="p-4 rounded-xl bg-slate-50 border border-line space-y-2">
                <div>
                  <label className="block text-[13px] font-bold text-ink mb-0.5">
                    What you need right now
                  </label>
                  <p className="text-[11px] text-muted mb-2">
                    E.g., Reassurance, a heating pad, quiet time, a hug. Format
                    text or add links below.
                  </p>
                </div>
                <RichTextEditor
                  value={whatYouNeed}
                  onChange={(html) => {
                    markEdited();
                    setWhatYouNeed(html);
                  }}
                  placeholder="Write what would bring you comfort today..."
                />
              </div>

              {!isPrivateMode && (
                <div className="p-4 rounded-xl bg-[#fff8fa] border border-[#f4c2c2] space-y-2">
                  <div>
                    <label className="block text-[13px] font-bold text-[#a55f78] mb-0.5">
                      Notes for Your Partner 💌
                    </label>
                    <p className="text-[11px] text-muted mb-2">
                      Saved securely and privately. Style text or insert links.
                    </p>
                  </div>
                  <RichTextEditor
                    value={husbandNote}
                    onChange={(html) => {
                      handleHusbandNoteChange(html);
                    }}
                    placeholder="Share how you're feeling or how your partner can support you..."
                  />
                </div>
              )}

              <div className="p-4 rounded-xl bg-slate-50 border border-line space-y-2">
                <div>
                  <label className="block text-[13px] font-bold text-ink mb-0.5">
                    General daily note
                  </label>
                  <p className="text-[11px] text-muted mb-2">
                    Any additional context for your cycle history or medical
                    chart.
                  </p>
                </div>
                <RichTextEditor
                  value={generalNote}
                  onChange={(html) => {
                    markEdited();
                    setGeneralNote(html);
                  }}
                  placeholder="Add any extra notes about your day..."
                />
              </div>
            </div>
          </Accordion>

          {message && (
            <div className="mb-5 p-3.5 rounded-xl text-center font-bold text-[13px] bg-[#fff0f3] text-[#a55f78] border border-[#f4c2c2] shadow-soft animate-in fade-in duration-200">
              {message}
            </div>
          )}

          <div className="mt-6 bg-white border border-line rounded-2xl p-3.5 sm:p-4 shadow-soft flex flex-col sm:flex-row gap-3">
            {isExistingLog && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={loading}
                className="sm:flex-1 py-3.5 px-5 bg-white border border-red-200 text-red-500 font-bold text-[13px] sm:text-[14px] rounded-xl hover:bg-red-50 transition-all flex justify-center items-center gap-2 active:scale-[0.99] cursor-pointer"
              >
                <Trash2 className="w-4 h-4" /> Delete Log
              </button>
            )}

            <button
              type="submit"
              disabled={loading}
              className="sm:flex-[2.5] py-3.5 px-6 bg-ink text-white font-bold text-[14px] rounded-xl hover:bg-black transition-all shadow-soft flex justify-center items-center gap-2 disabled:opacity-70 active:scale-[0.99] cursor-pointer"
            >
              {loading ? (
                "Saving..."
              ) : (
                <>
                  <Check className="w-4 h-4" />{" "}
                  {isExistingLog ? "Update MoonDay Log" : "Save MoonDay Log"}
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
