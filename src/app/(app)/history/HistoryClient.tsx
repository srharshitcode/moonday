"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import SanctuaryLoading from "@/app/(app)/loading";
import { createClient } from "@/utils/supabase/client";
import { format, parseISO } from "date-fns";
import {
  Loader2,
  Search,
  LayoutGrid,
  List,
  ExternalLink,
  Activity,
  Coffee,
  Droplet,
  AlignLeft,
  X,
} from "lucide-react";

interface LocalActivityRecord {
  activities: string[];
  duration: string;
  intensity: string;
}

interface HistoryEntry {
  id: string;
  log_date: string;
  is_period_start: boolean;
  is_period_end: boolean;
  is_spotting: boolean;
  flow: string | null;
  period_color: string | null;
  period_color_hex: string | null;
  mood: unknown;
  symptoms: unknown;
  discharge: string | null;
  discharge_consistency: string | null;
  discharge_amount: string | null;
  discharge_odor: string | null;
  cravings_text: string;
  what_you_need_text: string;
  note_text: string;
  activity_summary: string;
}

const LOCAL_ACTIVITY_KEY = "moonday_activity_entries";

function stripHtmlToText(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) return "";
  return value
    .replace(/<\/(?:p|div|li|h[1-6]|tr)>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\u200B/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseStringArray(val: unknown): string[] {
  if (Array.isArray(val)) {
    return val
      .map((item) => String(item).trim())
      .filter((item) => Boolean(item) && item !== "[]");
  }
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed || trimmed === "[]" || trimmed === '["[]"]') return [];

    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed
            .map((item) => String(item).trim())
            .filter((item) => Boolean(item) && item !== "[]");
        }
      } catch {

        // Fall through to comma split
        
      }
    }

    return trimmed
      .replace(/^\{|\}$/g, "")
      .split(",")
      .map((s) => s.replace(/^["']|["']$/g, "").trim())
      .filter((item) => Boolean(item) && item !== "[]");
  }
  return [];
}

function formatArrayData(data: unknown): string {
  if (!data) return "—";
  if (typeof data === "string" && data.includes("<")) {
    const clean = stripHtmlToText(data);
    return clean || "—";
  }
  const items = parseStringArray(data);
  return items.length > 0 ? items.join(", ") : "—";
}

function formatActivitySummary(record: LocalActivityRecord | null): string {
  if (!record) return "";
  const parts: string[] = [];
  const acts = parseStringArray(record.activities);
  const duration = String(record.duration ?? "").trim();
  const intensity = String(record.intensity ?? "").trim();

  if (acts.length > 0) parts.push(acts.join(", "));
  if (duration) parts.push(`${duration} min`);
  if (intensity) parts.push(intensity);
  return parts.join(" • ");
}

function getAllLocalActivities(
  userId: string,
): Record<string, LocalActivityRecord> {
  if (typeof window === "undefined" || !userId) return {};
  try {
    const raw = localStorage.getItem(`${LOCAL_ACTIVITY_KEY}_${userId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function formatSafeDate(dateStr: string, pattern: string): string {
  try {
    const parsed = parseISO(dateStr);
    if (Number.isNaN(parsed.getTime())) return dateStr;
    return format(parsed, pattern);
  } catch {
    return dateStr;
  }
}

export default function HistoryClient() {
  const [logs, setLogs] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [searchTerm, setSearchTerm] = useState("");

  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    let active = true;

    async function fetchHistory() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          return;
        }

        const [{ data: dailyRows }, { data: activityRows }] = await Promise.all(
          [
            supabase
              .from("daily_logs")
              .select("*")
              .eq("user_id", user.id)
              .order("log_date", { ascending: false }),
            supabase
              .from("activity_entries")
              .select("*")
              .eq("user_id", user.id),
          ],
        );

        if (!active) return;

        const activityByDate = new Map<string, LocalActivityRecord>();

        for (const row of activityRows || []) {
          const dateKey = row.date || row.entry_date || row.log_date;
          if (!dateKey) continue;

          const existing = activityByDate.get(dateKey) || {
            activities: [],
            duration: "",
            intensity: "",
          };

          const rowActs = Array.isArray(row.activities)
            ? parseStringArray(row.activities)
            : parseStringArray(row.activity_type).filter(
                (a) => a !== "Activity logged",
              );

          const mergedActs = Array.from(
            new Set([...existing.activities, ...rowActs]),
          );

          const duration =
            existing.duration ||
            (row.duration_minutes !== null && row.duration_minutes !== undefined
              ? String(row.duration_minutes)
              : "");
          const intensity =
            existing.intensity ||
            row.perceived_intensity ||
            row.intensity ||
            "";

          activityByDate.set(dateKey, {
            activities: mergedActs,
            duration,
            intensity,
          });
        }

        const localActivities = getAllLocalActivities(user.id);
        for (const [dateKey, rec] of Object.entries(localActivities)) {
          if (!activityByDate.has(dateKey) && rec) {
            activityByDate.set(dateKey, {
              activities: parseStringArray(rec.activities),
              duration: String(rec.duration ?? ""),
              intensity: String(rec.intensity ?? ""),
            });
          }
        }

        // Merge daily_logs + activity-only dates into one sorted timeline
        
        const entriesByDate = new Map<string, HistoryEntry>();

        for (const row of dailyRows || []) {
          const dateKey = row.log_date;
          if (!dateKey || entriesByDate.has(dateKey)) continue;

          entriesByDate.set(dateKey, {
            id: row.id || `log-${dateKey}`,
            log_date: dateKey,
            is_period_start: Boolean(row.is_period_start),
            is_period_end: Boolean(row.is_period_end),
            is_spotting: Boolean(row.is_spotting),
            flow: row.flow && row.flow !== "[]" ? row.flow : null,
            period_color:
              row.period_color && row.period_color !== "[]"
                ? row.period_color
                : null,
            period_color_hex: row.period_color_hex || null,
            mood: row.mood,
            symptoms: row.symptoms,
            discharge: row.discharge || null,
            discharge_consistency: row.discharge_consistency || null,
            discharge_amount: row.discharge_amount || null,
            discharge_odor: row.discharge_odor || null,
            cravings_text: stripHtmlToText(row.cravings),
            what_you_need_text: stripHtmlToText(row.what_you_need_note),
            note_text: stripHtmlToText(row.note),
            activity_summary: formatActivitySummary(
              activityByDate.get(dateKey) || null,
            ),
          });
        }

        for (const [dateKey, rec] of activityByDate.entries()) {
          const summary = formatActivitySummary(rec);
          if (!entriesByDate.has(dateKey) && summary) {
            entriesByDate.set(dateKey, {
              id: `act-${dateKey}`,
              log_date: dateKey,
              is_period_start: false,
              is_period_end: false,
              is_spotting: false,
              flow: null,
              period_color: null,
              period_color_hex: null,
              mood: null,
              symptoms: null,
              discharge: null,
              discharge_consistency: null,
              discharge_amount: null,
              discharge_odor: null,
              cravings_text: "",
              what_you_need_text: "",
              note_text: "",
              activity_summary: summary,
            });
          }
        }

        const sorted = Array.from(entriesByDate.values()).sort((a, b) =>
          b.log_date.localeCompare(a.log_date),
        );

        setLogs(sorted);
      } catch (err) {
        console.error("Failed to load history logs:", err);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchHistory();
    return () => {
      active = false;
    };
  }, [supabase]);

  const filteredLogs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return logs;

    return logs.filter((log) => {
      const searchable = [
        log.log_date,
        formatSafeDate(log.log_date, "EEEE, MMMM d, yyyy"),
        log.flow || "",
        log.period_color || "",
        formatArrayData(log.symptoms),
        formatArrayData(log.mood),
        log.discharge || "",
        log.discharge_consistency || "",
        log.discharge_amount || "",
        log.discharge_odor || "",
        log.cravings_text,
        log.activity_summary,
        log.what_you_need_text,
        log.note_text,
      ]
        .join(" ")
        .toLowerCase();

      return searchable.includes(q);
    });
  }, [logs, searchTerm]);

 if (loading) {
   return <SanctuaryLoading />;
 }

  return (
    <div className="animate-in fade-in duration-300 max-w-[1040px] mx-auto pb-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-[30px]">
        <div>
          <h2 className="text-[24px] font-bold text-ink mb-1">
            History &amp; Search
          </h2>
          <p className="text-[13px] text-muted">
            Review and filter your past logs, cravings, activity, and daily
            notes.
          </p>
        </div>

        <div className="flex gap-3">
          <div className="relative flex-1 md:flex-initial">
            <Search className="w-4 h-4 text-muted absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              placeholder="Search symptoms, moods, cravings, activity..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 pr-8 py-2 border border-[#eadfe4] rounded-[12px] bg-white outline-none focus:border-[#d990a8] text-[13px] w-full md:w-[290px]"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-2.5 text-muted hover:text-ink cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="flex bg-white border border-[#eadfe4] rounded-[12px] p-1 shadow-sm shrink-0">
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              aria-label="Card view"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === "cards"
                  ? "bg-[#fff0f3] text-[#a55f78]"
                  : "text-muted hover:text-ink"
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-label="Table view"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === "table"
                  ? "bg-[#fff0f3] text-[#a55f78]"
                  : "text-muted hover:text-ink"
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {filteredLogs.length === 0 ? (
        <div className="bg-white border border-[#fbeaf0] rounded-[24px] p-[40px] text-center shadow-sm">
          <p className="text-[14px] text-muted font-medium">
            No logs found matching your criteria.
          </p>
        </div>
      ) : (
        <>
          {viewMode === "cards" ? (
            <div className="space-y-4">
              {filteredLogs.map((log) => {
                const dischargeSummary = [
                  log.discharge,
                  log.discharge_consistency,
                  log.discharge_amount,
                  log.discharge_odor,
                ]
                  .filter(Boolean)
                  .join(" • ");

                const hasSecondaryRow = Boolean(
                  dischargeSummary || log.cravings_text || log.activity_summary,
                );
                const hasNotesRow = Boolean(
                  log.what_you_need_text || log.note_text,
                );

                return (
                  <div
                    key={log.id}
                    className="moonday-cv-card bg-white border border-[#fbeaf0] rounded-[20px] p-5 shadow-sm hover:shadow-md transition-shadow"
                  >
                    <div className="flex flex-wrap justify-between items-center gap-2 mb-4 border-b border-[#fbeaf0] pb-3">
                      <h3 className="text-[15px] font-bold text-ink flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[#d990a8]" />
                        {formatSafeDate(log.log_date, "EEEE, MMMM d, yyyy")}
                      </h3>

                      <div className="flex items-center gap-2">
                        {log.is_period_start && (
                          <span className="text-[10px] font-extrabold text-[#841617] bg-[#fff0f3] border border-[#f4c2c2] px-2 py-1 rounded-md tracking-wide">
                            Moonday Start
                          </span>
                        )}
                        {log.is_period_end && (
                          <span className="text-[10px] font-extrabold text-[#a55f78] bg-[#fff0f3] border border-[#f4c2c2] px-2 py-1 rounded-md tracking-wide">
                            Moonday End
                          </span>
                        )}
                        {log.is_spotting && !log.is_period_start && (
                          <span className="text-[10px] font-extrabold text-[#a55f78] bg-[#fcf9fa] border border-[#eadfe4] px-2 py-1 rounded-md tracking-wide">
                            Spotting
                          </span>
                        )}
                        <Link
                          href={`/log?date=${log.log_date}`}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#a55f78] hover:underline px-2 py-1 rounded-md hover:bg-[#fff0f3]"
                        >
                          <span>Edit</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div>
                        <p className="text-[11px] font-bold text-[#765f6b] uppercase tracking-wider mb-1">
                          Flow / Color
                        </p>
                        <p className="text-[13px] text-ink font-medium flex items-center gap-1.5 flex-wrap">
                          <span>{log.flow || "—"}</span>
                          {log.period_color && (
                            <>
                              <span className="text-muted">/</span>
                              {log.period_color_hex && (
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-line inline-block shrink-0"
                                  style={{
                                    backgroundColor: log.period_color_hex,
                                  }}
                                />
                              )}
                              <span>{formatArrayData(log.period_color)}</span>
                            </>
                          )}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-bold text-[#765f6b] uppercase tracking-wider mb-1">
                          Moods
                        </p>
                        <p className="text-[13px] text-ink font-medium capitalize leading-relaxed">
                          {formatArrayData(log.mood)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-bold text-[#765f6b] uppercase tracking-wider mb-1">
                          Symptoms
                        </p>
                        <p className="text-[13px] text-ink font-medium capitalize leading-relaxed">
                          {formatArrayData(log.symptoms)}
                        </p>
                      </div>
                    </div>

                    {hasSecondaryRow && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-4 pt-4 border-t border-[#fbeaf0]/80">
                        <div>
                          <p className="text-[11px] font-bold text-[#765f6b] uppercase tracking-wider mb-1 flex items-center gap-1.5">
                            <Droplet className="w-3 h-3 text-blue-400" />
                            <span>Discharge</span>
                          </p>
                          <p className="text-[13px] text-ink font-medium leading-relaxed">
                            {dischargeSummary || "—"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] font-bold text-[#765f6b] uppercase tracking-wider mb-1 flex items-center gap-1.5">
                            <Coffee className="w-3 h-3 text-[#a56c81]" />
                            <span>Cravings</span>
                          </p>
                          <p className="text-[13px] text-ink font-medium leading-relaxed">
                            {log.cravings_text || "—"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] font-bold text-[#765f6b] uppercase tracking-wider mb-1 flex items-center gap-1.5">
                            <Activity className="w-3 h-3 text-[#a55f78]" />
                            <span>Physical Activity</span>
                          </p>
                          <p className="text-[13px] text-ink font-medium leading-relaxed">
                            {log.activity_summary || "—"}
                          </p>
                        </div>
                      </div>
                    )}

                    {hasNotesRow && (
                      <div className="mt-4 pt-4 border-t border-[#fbeaf0]/80 grid grid-cols-1 md:grid-cols-2 gap-4">
                        {log.what_you_need_text && (
                          <div className="p-3 rounded-xl bg-[#fcf9fa] border border-[#eadfe4]/80">
                            <p className="text-[10.5px] font-bold text-[#a55f78] uppercase tracking-wider mb-1 flex items-center gap-1.5">
                              <AlignLeft className="w-3 h-3" />
                              <span>What You Needed</span>
                            </p>
                            <p className="text-[12.5px] text-ink leading-relaxed">
                              {log.what_you_need_text}
                            </p>
                          </div>
                        )}
                        {log.note_text && (
                          <div className="p-3 rounded-xl bg-[#fcf9fa] border border-[#eadfe4]/80">
                            <p className="text-[10.5px] font-bold text-[#765f6b] uppercase tracking-wider mb-1 flex items-center gap-1.5">
                              <AlignLeft className="w-3 h-3" />
                              <span>Daily Note</span>
                            </p>
                            <p className="text-[12.5px] text-ink leading-relaxed">
                              {log.note_text}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-white border border-[#fbeaf0] rounded-[24px] overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-[#eadfe4]">
                      <th className="p-4 text-[12px] font-bold text-[#765f6b] uppercase tracking-wider">
                        Date
                      </th>
                      <th className="p-4 text-[12px] font-bold text-[#765f6b] uppercase tracking-wider">
                        Bleeding
                      </th>
                      <th className="p-4 text-[12px] font-bold text-[#765f6b] uppercase tracking-wider">
                        Flow / Color
                      </th>
                      <th className="p-4 text-[12px] font-bold text-[#765f6b] uppercase tracking-wider">
                        Symptoms
                      </th>
                      <th className="p-4 text-[12px] font-bold text-[#765f6b] uppercase tracking-wider">
                        Moods
                      </th>
                      <th className="p-4 text-[12px] font-bold text-[#765f6b] uppercase tracking-wider">
                        Cravings
                      </th>
                      <th className="p-4 text-[12px] font-bold text-[#765f6b] uppercase tracking-wider">
                        Activity
                      </th>
                      <th className="p-4 text-[12px] font-bold text-[#765f6b] uppercase tracking-wider">
                        Notes
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLogs.map((log) => {
                      const combinedNotes = [
                        log.what_you_need_text,
                        log.note_text,
                      ]
                        .filter(Boolean)
                        .join(" — ");

                      return (
                        <tr
                          key={log.id}
                          className="border-b border-[#fbeaf0] hover:bg-slate-50/50 transition-colors"
                        >
                          <td className="p-4 text-[13px] font-bold text-ink whitespace-nowrap">
                            <Link
                              href={`/log?date=${log.log_date}`}
                              className="hover:text-[#a55f78] hover:underline"
                            >
                              {formatSafeDate(log.log_date, "MMM d, yyyy")}
                            </Link>
                          </td>
                          <td className="p-4 text-[13px] font-medium text-ink whitespace-nowrap">
                            {log.is_period_start
                              ? "Start"
                              : log.is_period_end
                                ? "End"
                                : log.is_spotting
                                  ? "Spotting"
                                  : "—"}
                          </td>
                          <td className="p-4 text-[13px] font-medium text-ink capitalize">
                            {log.flow || "—"}
                            {log.period_color
                              ? ` / ${formatArrayData(log.period_color)}`
                              : ""}
                          </td>
                          <td className="p-4 text-[13px] font-medium text-ink capitalize max-w-[200px]">
                            {formatArrayData(log.symptoms)}
                          </td>
                          <td className="p-4 text-[13px] font-medium text-ink capitalize max-w-[180px]">
                            {formatArrayData(log.mood)}
                          </td>
                          <td className="p-4 text-[13px] font-medium text-ink max-w-[180px]">
                            {log.cravings_text || "—"}
                          </td>
                          <td className="p-4 text-[13px] font-medium text-ink max-w-[180px]">
                            {log.activity_summary || "—"}
                          </td>
                          <td className="p-4 text-[12.5px] text-muted max-w-[220px]">
                            {combinedNotes || "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
