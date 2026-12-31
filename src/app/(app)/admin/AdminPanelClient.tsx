"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { track as trackVercelEvent } from "@vercel/analytics";
import { createClient } from "@/utils/supabase/client";
import {
  ShieldCheck,
  Radio,
  BookOpen,
  Users,
  Laptop,
  Smartphone,
  Tablet,
  Globe,
  Clock,
  Copy,
  Check,
  Download,
  Trash2,
  RefreshCw,
  Search,
  Eye,
  PenLine,
  Save,
  Pin,
  Star,
  Printer,
  Maximize2,
  Minimize2,
  History,
  MapPin,
  LogOut,
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Lock,
  UserCheck,
  Activity,
  FilePlus2,
  Sparkles,
  BarChart3,
  Pause,
  Play,
  X,
  ExternalLink,
  Wifi,
  Crosshair,
  Database,
  Server,
  FileSpreadsheet,
  SlidersHorizontal,
  ChevronRight,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import type {
  AdminDirectoryUser,
  AdminHealthCheck,
  AdminOverviewPayload,
  AdminUserDeepStats,
  JournalActivityLogRow,
  LoginActivityEventRow,
  LoginDeviceSessionRow,
  UserActivitySummaryRow,
} from "@/types/admin";

type AdminTab = "overview" | "journal" | "users" | "devices" | "account";
type JournalFilter =
  | "all"
  | "old_edits"
  | "reader_open"
  | "expand"
  | "edit"
  | "saves"
  | "copy"
  | "download"
  | "pin_star"
  | "delete";
type AccountScope = "all" | "admin" | "member";
type UserPresenceFilter = "all" | "online" | "offline";
type UserSortKey = "last_active" | "newest" | "journals" | "visits";

const SAME_TAB_CHANNEL = "moonday_admin_journal_live";
const DEVICE_CONTROL_BC = "moonday_device_control";
const STALE_CONNECTED_MS = 30 * 60_000;
const IDLE_THRESHOLD_MS = 2 * 60_000;

const CHART_COLORS = [
  "#ba748c",
  "#dfa0b5",
  "#38bdf8",
  "#f59e0b",
  "#10b981",
  "#a78bfa",
  "#fb7185",
];

const ACTION_META: Record<
  string,
  {
    label: string;
    badgeClass: string;
    accentClass: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  reader_open: {
    label: "Opened Sanctuary Reader",
    badgeClass:
      "bg-[#fff0f3] text-[#a55f78] border-[#f4c2c2] dark:bg-[#3b2730] dark:text-[#efb8ca] dark:border-[#573a47]",
    accentClass: "border-l-[#ba748c]",
    icon: Eye,
  },
  expand_inline: {
    label: "Expanded Inline",
    badgeClass:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60",
    accentClass: "border-l-sky-500",
    icon: Maximize2,
  },
  collapse_inline: {
    label: "Collapsed Preview",
    badgeClass:
      "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800/50 dark:text-slate-300 dark:border-slate-700",
    accentClass: "border-l-slate-400",
    icon: Minimize2,
  },
  copy: {
    label: "Copied Entry",
    badgeClass:
      "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/60",
    accentClass: "border-l-indigo-500",
    icon: Copy,
  },
  download_md: {
    label: "Downloaded .MD",
    badgeClass:
      "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800/60",
    accentClass: "border-l-teal-500",
    icon: Download,
  },
  export_anthology: {
    label: "Exported Anthology",
    badgeClass:
      "bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/50 dark:text-cyan-300 dark:border-cyan-800/60",
    accentClass: "border-l-cyan-500",
    icon: Download,
  },
  print: {
    label: "Printed Entry",
    badgeClass:
      "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800/60",
    accentClass: "border-l-violet-500",
    icon: Printer,
  },
  edit_open: {
    label: "Clicked Edit",
    badgeClass:
      "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60",
    accentClass: "border-l-amber-500",
    icon: PenLine,
  },
  edit_save: {
    label: "Saved Edit",
    badgeClass:
      "bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800/60",
    accentClass: "border-l-orange-500",
    icon: Save,
  },
  create_save: {
    label: "Created Journal",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60",
    accentClass: "border-l-emerald-500",
    icon: FilePlus2,
  },
  delete: {
    label: "Deleted Journal",
    badgeClass:
      "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800/60",
    accentClass: "border-l-red-500",
    icon: Trash2,
  },
  pin: {
    label: "Pinned",
    badgeClass:
      "bg-[#fff0f3] text-[#a55f78] border-[#d990a8] dark:bg-[#3b2730] dark:text-[#efb8ca] dark:border-[#8c586d]",
    accentClass: "border-l-[#a55f78]",
    icon: Pin,
  },
  unpin: {
    label: "Unpinned",
    badgeClass:
      "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800/50 dark:text-slate-300 dark:border-slate-700",
    accentClass: "border-l-slate-400",
    icon: Pin,
  },
  star: {
    label: "Starred",
    badgeClass:
      "bg-yellow-50 text-yellow-800 border-yellow-200 dark:bg-yellow-950/50 dark:text-yellow-300 dark:border-yellow-800/60",
    accentClass: "border-l-yellow-500",
    icon: Star,
  },
  unstar: {
    label: "Unstarred",
    badgeClass:
      "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800/50 dark:text-slate-300 dark:border-slate-700",
    accentClass: "border-l-slate-400",
    icon: Star,
  },
};

const LOGIN_EVENT_META: Record<string, { label: string; badgeClass: string }> = {
  sign_in: {
    label: "Sign In",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60",
  },
  new_device_sign_in: {
    label: "New Device Sign In",
    badgeClass:
      "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60",
  },
  new_device_detected: {
    label: "New Device Session",
    badgeClass:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60",
  },
  location_updated: {
    label: "GPS Captured",
    badgeClass:
      "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800/60",
  },
  sign_out: {
    label: "Signed Out",
    badgeClass:
      "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800/50 dark:text-slate-300 dark:border-slate-700",
  },
  device_revoked: {
    label: "Revoked Remotely",
    badgeClass:
      "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800/60",
  },
  device_removed: {
    label: "Device Removed",
    badgeClass:
      "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800/60",
  },
};

interface ChartTooltipPayloadItem {
  name?: string;
  value?: number | string;
  color?: string;
}

function SanctuaryChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: ChartTooltipPayloadItem[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div
      style={{
        backgroundColor: "var(--surface)",
        borderColor: "var(--line)",
        color: "var(--ink)",
      }}
      className="rounded-2xl border px-3.5 py-2.5 shadow-xl text-[12px] min-w-[140px]"
    >
      {label && (
        <div
          style={{ color: "var(--ink)" }}
          className="font-extrabold text-[11.5px] mb-1.5"
        >
          {label}
        </div>
      )}
      <div className="space-y-1">
        {payload.map((item, idx) => (
          <div
            key={`${item.name ?? "metric"}-${idx}`}
            className="flex items-center justify-between gap-4 tabular-nums"
          >
            <span className="inline-flex items-center gap-1.5 text-[11.5px] text-muted">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: item.color || "#ba748c" }}
              />
              <span>{item.name}</span>
            </span>
            <span
              style={{ color: "var(--ink)" }}
              className="font-extrabold text-[12px]"
            >
              {item.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function toLocalDateKey(msOrIso: number | string): string {
  const d = new Date(msOrIso);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatFullTimestamp(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatRelativeTime(
  iso: string | null | undefined,
  nowMs: number,
): string {
  if (!iso) return "never";
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "—";
  const diffSec = Math.max(0, Math.floor((nowMs - ms) / 1000));
  if (diffSec < 10) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(ms).toLocaleDateString();
}

function formatClockTime(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatDuration(totalSeconds: number): string {
  const sec = Math.max(0, Math.round(totalSeconds));
  if (sec < 60) return `${sec}s`;
  const mins = Math.floor(sec / 60);
  const remSec = sec % 60;
  if (mins < 60) return remSec > 0 ? `${mins}m ${remSec}s` : `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hrs}h ${remMins}m`;
}

function renderDeviceIcon(deviceType?: string | null, className = "w-4 h-4") {
  if (deviceType === "mobile") return <Smartphone className={className} />;
  if (deviceType === "tablet") return <Tablet className={className} />;
  if (deviceType === "desktop") return <Laptop className={className} />;
  return <Globe className={className} />;
}

function formatGeoSourceBadge(
  source?: string | null,
  accuracyM?: number | null,
): { label: string; className: string } {
  if (source === "browser_gps") {
    return {
      label:
        typeof accuracyM === "number"
          ? `GPS ±${Math.round(accuracyM)}m`
          : "GPS Exact",
      className:
        "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60",
    };
  }
  if (source === "cdn_headers") {
    return {
      label: "Edge Geo",
      className:
        "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60",
    };
  }
  if (source === "ipwho_is" || source === "ipapi_co") {
    return {
      label: "IP Geolocation",
      className:
        "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60",
    };
  }
  return {
    label: "Timezone Only",
    className:
      "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800/50 dark:text-slate-300 dark:border-slate-700",
  };
}

function isUserCurrentlyOnline(
  row: UserActivitySummaryRow | undefined,
  nowMs: number,
): boolean {
  if (!row || !row.is_connected || row.last_action === "sign_out") return false;
  const lastMs = Date.parse(row.last_activity_at);
  return !Number.isNaN(lastMs) && nowMs - lastMs <= STALE_CONNECTED_MS;
}

function isUserIdle(
  row: UserActivitySummaryRow | undefined,
  nowMs: number,
): boolean {
  if (!isUserCurrentlyOnline(row, nowMs) || !row) return false;
  if (row.last_action === "tab_background" || row.last_action === "idle") {
    return true;
  }
  const lastMs = Date.parse(row.last_activity_at);
  return !Number.isNaN(lastMs) && nowMs - lastMs > IDLE_THRESHOLD_MS;
}

function isDeviceActiveNow(
  row: LoginDeviceSessionRow,
  nowMs: number,
): boolean {
  if (row.revoked_at || !row.is_active || row.last_event === "sign_out") {
    return false;
  }
  const lastMs = Date.parse(row.last_seen_at);
  return !Number.isNaN(lastMs) && nowMs - lastMs <= STALE_CONNECTED_MS;
}

function isDeviceIdle(row: LoginDeviceSessionRow, nowMs: number): boolean {
  if (!isDeviceActiveNow(row, nowMs)) return false;
  if (row.last_event === "idle" || row.last_event === "tab_background") {
    return true;
  }
  const lastMs = Date.parse(row.last_seen_at);
  return !Number.isNaN(lastMs) && nowMs - lastMs > IDLE_THRESHOLD_MS;
}

function buildJournalDeepLink(journalId: string): string {
  return `/journal?entry=${encodeURIComponent(journalId)}&mode=read`;
}

function csvEscape(val: unknown): string {
  const s = val === null || val === undefined ? "" : String(val);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function downloadBlob(content: string, filename: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

interface MergedUserRecord {
  userId: string;
  email: string;
  displayName: string;
  isAdmin: boolean;
  provider: string;
  appLockEnabled: boolean;
  privateModeEnabled: boolean;
  cycleLength: number | null;
  periodLength: number | null;
  lutealPhaseLength: number | null;
  createdAt: string | null;
  lastSignInAt: string | null;
  emailConfirmedAt: string | null;
  activity: UserActivitySummaryRow | undefined;
  stats: AdminUserDeepStats | undefined;
  devices: LoginDeviceSessionRow[];
  loginEvents: LoginActivityEventRow[];
  latestJournalLog: JournalActivityLogRow | null;
  online: boolean;
  idle: boolean;
  lastActiveMs: number;
  lastSeenIso: string | null;
  latestLocation: string | null;
  latestIp: string | null;
  latestIsp: string | null;
  latestGeoSource: string | null;
  latestAccuracyM: number | null;
  latestLat: number | null;
  latestLon: number | null;
  latestTimezone: string | null;
  totalTrackedSeconds: number;
}

export default function AdminPanelClient({
  initialData,
}: {
  initialData: AdminOverviewPayload;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [adminAccount, setAdminAccount] = useState(initialData.adminAccount);
  const [currentDeviceId, setCurrentDeviceId] = useState<string | null>(
    initialData.currentDeviceId,
  );
  const [journalLogs, setJournalLogs] = useState<JournalActivityLogRow[]>(
    initialData.journalLogs,
  );
  const [userActivities, setUserActivities] = useState<
    UserActivitySummaryRow[]
  >(initialData.userActivities);
  const [directory, setDirectory] = useState<AdminDirectoryUser[]>(
    initialData.directory,
  );
  const [deepStats, setDeepStats] = useState<AdminUserDeepStats[]>(
    initialData.deepStats || [],
  );
  const [deviceSessions, setDeviceSessions] = useState<LoginDeviceSessionRow[]>(
    initialData.deviceSessions,
  );
  const [loginEvents, setLoginEvents] = useState<LoginActivityEventRow[]>(
    initialData.loginEvents,
  );
  const [health, setHealth] = useState<AdminHealthCheck[]>(
    initialData.health || [],
  );
  const [migrationMissing, setMigrationMissing] = useState(
    Boolean(initialData.migrationMissing),
  );
  const [v2MigrationMissing, setV2MigrationMissing] = useState(
    Boolean(initialData.v2MigrationMissing),
  );

  const [realtimeStatus, setRealtimeStatus] = useState<
    "connecting" | "live" | "offline"
  >("connecting");
  const [realtimeError, setRealtimeError] = useState<string | null>(null);
  const [pulseStatus, setPulseStatus] = useState<string>("connecting");
  const [tokenSynced, setTokenSynced] = useState(false);
  const [liveEventsReceived, setLiveEventsReceived] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>(
    initialData.fetchedAt,
  );
  const [autoSyncPaused, setAutoSyncPaused] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [nowMs, setNowMs] = useState<number>(
    () => Date.parse(initialData.fetchedAt) || 0,
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [capturingGps, setCapturingGps] = useState(false);

  const [journalFilter, setJournalFilter] = useState<JournalFilter>("all");
  const [journalScope, setJournalScope] = useState<AccountScope>("all");
  const [journalUserFilter, setJournalUserFilter] = useState<string>("all");
  const [journalSearch, setJournalSearch] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState<AccountScope>("all");
  const [userPresenceFilter, setUserPresenceFilter] =
    useState<UserPresenceFilter>("all");
  const [userSort, setUserSort] = useState<UserSortKey>("last_active");
  const [inspectedUserId, setInspectedUserId] = useState<string | null>(null);
  const [deviceScope, setDeviceScope] = useState<AccountScope>("all");
  const [deviceSearch, setDeviceSearch] = useState("");
  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(
    null,
  );
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  const isRefreshingRef = useRef(false);
  const debounceSyncTimerRef = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const controlChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(
    null,
  );
  const autoSyncPausedRef = useRef(autoSyncPaused);
  useEffect(() => {
    autoSyncPausedRef.current = autoSyncPaused;
  }, [autoSyncPaused]);

  useEffect(() => {
    trackVercelEvent("admin_panel_opened");
  }, []);

  const handleSwitchTab = useCallback((tab: AdminTab) => {
    setActiveTab(tab);
    trackVercelEvent("admin_tab_viewed", { tab });
  }, []);

  const showBanner = useCallback((text: string) => {
    setActionBanner(text);
    window.setTimeout(() => {
      setActionBanner((prev) => (prev === text ? null : prev));
    }, 4500);
  }, []);

  const refreshAll = useCallback(async (silent = false) => {
    if (isRefreshingRef.current) return;
    isRefreshingRef.current = true;
    if (!silent) setRefreshing(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (!res.ok) return;
      const payload = (await res.json()) as AdminOverviewPayload;
      setAdminAccount(payload.adminAccount);
      setCurrentDeviceId(payload.currentDeviceId);
      setJournalLogs(payload.journalLogs);
      setUserActivities(payload.userActivities);
      setDirectory(payload.directory);
      setDeepStats(payload.deepStats || []);
      setDeviceSessions(payload.deviceSessions);
      setLoginEvents(payload.loginEvents);
      setHealth(payload.health || []);
      setMigrationMissing(Boolean(payload.migrationMissing));
      setV2MigrationMissing(Boolean(payload.v2MigrationMissing));
      setLastSyncedAt(payload.fetchedAt || new Date().toISOString());
      setNowMs(Date.now());
    } catch {
    } finally {
      isRefreshingRef.current = false;
      if (!silent) setRefreshing(false);
    }
  }, []);

  const scheduleFastSync = useCallback(() => {
    if (autoSyncPausedRef.current) return;
    if (debounceSyncTimerRef.current) {
      window.clearTimeout(debounceSyncTimerRef.current);
    }
    debounceSyncTimerRef.current = window.setTimeout(() => {
      void refreshAll(true);
    }, 220);
  }, [refreshAll]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 5_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && inspectedUserId) {
        setInspectedUserId(null);
        return;
      }
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "/") {
        if (searchInputRef.current) {
          e.preventDefault();
          searchInputRef.current.focus();
        }
      } else if (e.key.toLowerCase() === "r") {
        e.preventDefault();
        void refreshAll(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [inspectedUserId, refreshAll]);

  useEffect(() => {
    let disposed = false;
    let activeChannel: ReturnType<typeof supabase.channel> | null = null;
    let pulseChannel: ReturnType<typeof supabase.channel> | null = null;
    let controlChannel: ReturnType<typeof supabase.channel> | null = null;

    const setupRealtime = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session?.access_token) {
          supabase.realtime.setAuth(session.access_token);
          if (!disposed) setTokenSynced(true);
        }
      } catch {}

      if (disposed) return;

      activeChannel = supabase
        .channel(`moonday-admin-live-watch-${Date.now()}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "journal_activity_logs" },
          (payload) => {
            if (autoSyncPausedRef.current) return;
            setLiveEventsReceived((c) => c + 1);
            setLastSyncedAt(new Date().toISOString());
            setNowMs(Date.now());
            if (payload.eventType === "INSERT" && payload.new) {
              const incoming = payload.new as JournalActivityLogRow;
              setJournalLogs((prev) => {
                if (prev.some((r) => r.id === incoming.id)) return prev;
                return [incoming, ...prev].slice(0, 300);
              });
            } else if (payload.eventType === "DELETE" && payload.old?.id) {
              const deletedId = String(payload.old.id);
              setJournalLogs((prev) => prev.filter((r) => r.id !== deletedId));
            } else {
              scheduleFastSync();
            }
          },
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "user_activity_summary" },
          (payload) => {
            if (autoSyncPausedRef.current) return;
            setLiveEventsReceived((c) => c + 1);
            setLastSyncedAt(new Date().toISOString());
            setNowMs(Date.now());
            if (
              (payload.eventType === "INSERT" ||
                payload.eventType === "UPDATE") &&
              payload.new
            ) {
              const incoming = payload.new as UserActivitySummaryRow;
              setUserActivities((prev) => {
                const idx = prev.findIndex(
                  (u) => u.user_id === incoming.user_id,
                );
                const next =
                  idx === -1
                    ? [incoming, ...prev]
                    : prev.map((u, i) => (i === idx ? incoming : u));
                return next.sort(
                  (a, b) =>
                    Date.parse(b.last_activity_at) -
                    Date.parse(a.last_activity_at),
                );
              });
            } else {
              scheduleFastSync();
            }
          },
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "login_device_sessions" },
          (payload) => {
            if (autoSyncPausedRef.current) return;
            setLiveEventsReceived((c) => c + 1);
            setLastSyncedAt(new Date().toISOString());
            setNowMs(Date.now());
            if (
              (payload.eventType === "INSERT" ||
                payload.eventType === "UPDATE") &&
              payload.new
            ) {
              const incoming = payload.new as LoginDeviceSessionRow;
              setDeviceSessions((prev) => {
                const idx = prev.findIndex((d) => d.id === incoming.id);
                const next =
                  idx === -1
                    ? [incoming, ...prev]
                    : prev.map((d, i) => (i === idx ? incoming : d));
                return next.sort(
                  (a, b) =>
                    Date.parse(b.last_seen_at) - Date.parse(a.last_seen_at),
                );
              });
            } else if (payload.eventType === "DELETE" && payload.old?.id) {
              const delId = String(payload.old.id);
              setDeviceSessions((prev) => prev.filter((d) => d.id !== delId));
            }
          },
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "login_activity_events" },
          (payload) => {
            if (autoSyncPausedRef.current) return;
            setLiveEventsReceived((c) => c + 1);
            setLastSyncedAt(new Date().toISOString());
            setNowMs(Date.now());
            if (payload.eventType === "INSERT" && payload.new) {
              const incoming = payload.new as LoginActivityEventRow;
              setLoginEvents((prev) => {
                if (prev.some((e) => e.id === incoming.id)) return prev;
                return [incoming, ...prev].slice(0, 250);
              });
            } else if (payload.eventType === "DELETE") {
              scheduleFastSync();
            }
          },
        )
        .subscribe((status, err) => {
          if (disposed) return;
          if (status === "SUBSCRIBED") {
            setRealtimeStatus("live");
            setRealtimeError(null);
            void refreshAll(true);
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            setRealtimeStatus("offline");
            setRealtimeError(err?.message || `Channel status: ${status}`);
          } else if (status === "CLOSED") {
            setRealtimeStatus("connecting");
          }
        });

      pulseChannel = supabase
        .channel("moonday-admin-pulse", {
          config: { broadcast: { self: false } },
        })
        .on("broadcast", { event: "pulse" }, () => {
          if (autoSyncPausedRef.current) return;
          setLiveEventsReceived((c) => c + 1);
          scheduleFastSync();
        })
        .subscribe((status) => {
          if (!disposed) setPulseStatus(status);
        });

      controlChannel = supabase
        .channel("moonday-device-control", {
          config: { broadcast: { self: false } },
        })
        .subscribe();
      controlChannelRef.current = controlChannel;
    };

    void setupRealtime();

    const {
      data: { subscription: authSub },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.access_token) {
        supabase.realtime.setAuth(session.access_token);
        setTokenSynced(true);
      }
    });

    let bc: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        bc = new BroadcastChannel(SAME_TAB_CHANNEL);
        bc.onmessage = () => {
          if (autoSyncPausedRef.current) return;
          setLiveEventsReceived((c) => c + 1);
          scheduleFastSync();
        };
      }
    } catch {}

    const onVisibility = () => {
      if (document.visibilityState === "visible" && !autoSyncPausedRef.current) {
        void refreshAll(true);
      }
    };
    const onOnline = () => {
      if (!autoSyncPausedRef.current) void refreshAll(true);
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", onOnline);

    return () => {
      disposed = true;
      if (debounceSyncTimerRef.current) {
        window.clearTimeout(debounceSyncTimerRef.current);
      }
      authSub.unsubscribe();
      bc?.close();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onOnline);
      if (activeChannel) void supabase.removeChannel(activeChannel);
      if (pulseChannel) void supabase.removeChannel(pulseChannel);
      controlChannelRef.current = null;
      if (controlChannel) void supabase.removeChannel(controlChannel);
    };
  }, [supabase, refreshAll, scheduleFastSync]);

  useEffect(() => {
    if (autoSyncPaused) return;
    const intervalMs = realtimeStatus === "live" ? 8_000 : 3_000;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshAll(true);
      }
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [autoSyncPaused, realtimeStatus, refreshAll]);

  const mergedUsers = useMemo<MergedUserRecord[]>(() => {
    const activityMap = new Map<string, UserActivitySummaryRow>();
    for (const a of userActivities) activityMap.set(a.user_id, a);

    const statsMap = new Map<string, AdminUserDeepStats>();
    for (const s of deepStats) statsMap.set(s.user_id, s);

    const devicesByUser = new Map<string, LoginDeviceSessionRow[]>();
    for (const d of deviceSessions) {
      const list = devicesByUser.get(d.user_id) || [];
      list.push(d);
      devicesByUser.set(d.user_id, list);
    }
    for (const list of devicesByUser.values()) {
      list.sort((a, b) => Date.parse(b.last_seen_at) - Date.parse(a.last_seen_at));
    }

    const eventsByUser = new Map<string, LoginActivityEventRow[]>();
    for (const e of loginEvents) {
      const list = eventsByUser.get(e.user_id) || [];
      list.push(e);
      eventsByUser.set(e.user_id, list);
    }
    for (const list of eventsByUser.values()) {
      list.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    }

    const journalsByUser = new Map<string, JournalActivityLogRow[]>();
    for (const j of journalLogs) {
      const list = journalsByUser.get(j.user_id) || [];
      list.push(j);
      journalsByUser.set(j.user_id, list);
    }
    for (const list of journalsByUser.values()) {
      list.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    }

    const allIds = new Set<string>();
    directory.forEach((u) => allIds.add(u.user_id));
    userActivities.forEach((a) => allIds.add(a.user_id));
    deviceSessions.forEach((d) => allIds.add(d.user_id));
    journalLogs.forEach((j) => allIds.add(j.user_id));

    const dirMap = new Map<string, AdminDirectoryUser>();
    directory.forEach((u) => dirMap.set(u.user_id, u));

    const list: MergedUserRecord[] = [];
    for (const userId of allIds) {
      const dir = dirMap.get(userId);
      const activity = activityMap.get(userId);
      const stats = statsMap.get(userId);
      const devices = devicesByUser.get(userId) || [];
      const events = eventsByUser.get(userId) || [];
      const uJournals = journalsByUser.get(userId) || [];
      const totalTrackedSeconds = Object.values(
        activity?.page_times_seconds || {},
      ).reduce((acc, s) => acc + (Number(s) || 0), 0);

      const devWithLoc = devices.find((d) => Boolean(d.location?.trim()));
      const evWithLoc = events.find((e) => Boolean(e.location?.trim()));
      const jWithLoc = uJournals.find((j) => Boolean(j.location?.trim()));
      const devWithIp = devices.find((d) => Boolean(d.ip_address?.trim()));
      const evWithIp = events.find((e) => Boolean(e.ip_address?.trim()));
      const jWithIp = uJournals.find((j) => Boolean(j.ip_address?.trim()));
      const devWithIsp = devices.find((d) => Boolean(d.isp?.trim()));
      const evWithIsp = events.find((e) => Boolean(e.isp?.trim()));
      const jWithIsp = uJournals.find((j) => Boolean(j.isp?.trim()));
      const devWithCoords = devices.find(
        (d) => typeof d.latitude === "number" && typeof d.longitude === "number",
      );
      const evWithCoords = events.find(
        (e) => typeof e.latitude === "number" && typeof e.longitude === "number",
      );
      const jWithCoords = uJournals.find(
        (j) => typeof j.latitude === "number" && typeof j.longitude === "number",
      );
      const devWithTz = devices.find((d) => Boolean(d.timezone?.trim()));
      const evWithTz = events.find((e) => Boolean(e.timezone?.trim()));

      const candidateTimestamps = [
        activity?.last_activity_at,
        devices[0]?.last_seen_at,
        events[0]?.created_at,
        uJournals[0]?.created_at,
        dir?.last_sign_in_at,
        userId === adminAccount.id ? adminAccount.lastSignInAt : null,
      ].filter(
        (ts): ts is string =>
          typeof ts === "string" &&
          ts.length > 0 &&
          !Number.isNaN(Date.parse(ts)),
      );
      candidateTimestamps.sort((a, b) => Date.parse(b) - Date.parse(a));
      const lastSeenIso = candidateTimestamps[0] || null;
      const lastActiveMs = lastSeenIso ? Date.parse(lastSeenIso) || 0 : 0;

      const isSelfAdmin = userId === adminAccount.id;
      list.push({
        userId,
        email: dir?.email || (isSelfAdmin ? adminAccount.email : userId),
        displayName:
          dir?.display_name ||
          (isSelfAdmin ? adminAccount.displayName : "MoonDay User"),
        isAdmin: dir?.is_admin ?? isSelfAdmin,
        provider:
          dir?.provider || (isSelfAdmin ? adminAccount.provider : "email"),
        appLockEnabled:
          dir?.app_lock_enabled ??
          (isSelfAdmin ? adminAccount.appLockEnabled : false),
        privateModeEnabled:
          dir?.private_mode_enabled ??
          (isSelfAdmin ? adminAccount.privateModeEnabled : false),
        cycleLength:
          dir?.cycle_length ?? (isSelfAdmin ? adminAccount.cycleLength : null),
        periodLength:
          dir?.period_length ??
          (isSelfAdmin ? adminAccount.periodLength : null),
        lutealPhaseLength: dir?.luteal_phase_length ?? null,
        createdAt:
          dir?.created_at || (isSelfAdmin ? adminAccount.createdAt : null),
        lastSignInAt:
          dir?.last_sign_in_at ||
          (isSelfAdmin ? adminAccount.lastSignInAt : null),
        emailConfirmedAt:
          dir?.email_confirmed_at ||
          (isSelfAdmin ? adminAccount.emailConfirmedAt : null),
        activity,
        stats,
        devices,
        loginEvents: events,
        latestJournalLog: uJournals[0] || null,
        online: isUserCurrentlyOnline(activity, nowMs),
        idle: isUserIdle(activity, nowMs),
        lastActiveMs,
        lastSeenIso,
        latestLocation:
          devWithLoc?.location ||
          evWithLoc?.location ||
          jWithLoc?.location ||
          null,
        latestIp:
          devWithIp?.ip_address ||
          evWithIp?.ip_address ||
          jWithIp?.ip_address ||
          null,
        latestIsp:
          devWithIsp?.isp || evWithIsp?.isp || jWithIsp?.isp || null,
        latestGeoSource:
          devWithLoc?.geo_source ||
          evWithLoc?.geo_source ||
          jWithLoc?.geo_source ||
          null,
        latestAccuracyM:
          devWithLoc?.accuracy_m ?? evWithLoc?.accuracy_m ?? null,
        latestLat:
          devWithCoords?.latitude ??
          evWithCoords?.latitude ??
          jWithCoords?.latitude ??
          null,
        latestLon:
          devWithCoords?.longitude ??
          evWithCoords?.longitude ??
          jWithCoords?.longitude ??
          null,
        latestTimezone: devWithTz?.timezone || evWithTz?.timezone || null,
        totalTrackedSeconds,
      });
    }

    return list;
  }, [
    directory,
    userActivities,
    deepStats,
    deviceSessions,
    loginEvents,
    journalLogs,
    adminAccount,
    nowMs,
  ]);

  const userLookupMap = useMemo(() => {
    const map = new Map<string, MergedUserRecord>();
    mergedUsers.forEach((u) => map.set(u.userId, u));
    return map;
  }, [mergedUsers]);

  const inspectedUser = inspectedUserId
    ? userLookupMap.get(inspectedUserId) || null
    : null;

  const inspectedUserJournalLogs = useMemo(() => {
    if (!inspectedUserId) return [];
    return journalLogs
      .filter((l) => l.user_id === inspectedUserId)
      .slice(0, 20);
  }, [inspectedUserId, journalLogs]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    const list = mergedUsers.filter((u) => {
      if (userRoleFilter === "admin" && !u.isAdmin) return false;
      if (userRoleFilter === "member" && u.isAdmin) return false;
      if (userPresenceFilter === "online" && !u.online) return false;
      if (userPresenceFilter === "offline" && u.online) return false;
      if (q) {
        const hay = `${u.displayName} ${u.email} ${u.userId} ${u.activity?.last_page_name || ""} ${u.activity?.last_page_path || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (userSort === "newest") {
        return (
          (b.createdAt ? Date.parse(b.createdAt) : 0) -
          (a.createdAt ? Date.parse(a.createdAt) : 0)
        );
      }
      if (userSort === "journals") {
        return (b.stats?.journals_count ?? 0) - (a.stats?.journals_count ?? 0);
      }
      if (userSort === "visits") {
        return (b.activity?.total_visits ?? 0) - (a.activity?.total_visits ?? 0);
      }
      if (a.online !== b.online) return a.online ? -1 : 1;
      return b.lastActiveMs - a.lastActiveMs;
    });
  }, [mergedUsers, userSearch, userRoleFilter, userPresenceFilter, userSort]);

  const filteredJournalLogs = useMemo(() => {
    const q = journalSearch.trim().toLowerCase();
    return journalLogs.filter((log) => {
      const owner = userLookupMap.get(log.user_id);
      if (journalScope === "admin" && !owner?.isAdmin) return false;
      if (journalScope === "member" && owner?.isAdmin) return false;
      if (journalUserFilter !== "all" && log.user_id !== journalUserFilter) {
        return false;
      }

      if (journalFilter === "old_edits") {
        if (
          !(
            log.is_old_journal &&
            (log.action === "edit_open" ||
              log.action === "edit_save" ||
              log.action === "delete")
          )
        ) {
          return false;
        }
      } else if (journalFilter === "reader_open") {
        if (log.action !== "reader_open") return false;
      } else if (journalFilter === "expand") {
        if (log.action !== "expand_inline" && log.action !== "collapse_inline") {
          return false;
        }
      } else if (journalFilter === "edit") {
        if (log.action !== "edit_open" && log.action !== "edit_save") {
          return false;
        }
      } else if (journalFilter === "saves") {
        if (log.action !== "edit_save" && log.action !== "create_save") {
          return false;
        }
      } else if (journalFilter === "copy") {
        if (log.action !== "copy") return false;
      } else if (journalFilter === "download") {
        if (
          log.action !== "download_md" &&
          log.action !== "export_anthology" &&
          log.action !== "print"
        ) {
          return false;
        }
      } else if (journalFilter === "pin_star") {
        if (
          log.action !== "pin" &&
          log.action !== "unpin" &&
          log.action !== "star" &&
          log.action !== "unstar"
        ) {
          return false;
        }
      } else if (journalFilter === "delete") {
        if (log.action !== "delete") return false;
      }

      if (q) {
        const hay = `${log.journal_title} ${log.previous_title || ""} ${log.entry_date || ""} ${log.action} ${log.device_name || ""} ${log.ip_address || ""} ${log.location || ""} ${log.isp || ""} ${owner?.displayName || ""} ${owner?.email || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    journalLogs,
    journalFilter,
    journalScope,
    journalUserFilter,
    journalSearch,
    userLookupMap,
  ]);

  const scopedDeviceSessions = useMemo(() => {
    const q = deviceSearch.trim().toLowerCase();
    return deviceSessions.filter((d) => {
      const owner = userLookupMap.get(d.user_id);
      if (deviceScope === "admin" && !owner?.isAdmin) return false;
      if (deviceScope === "member" && owner?.isAdmin) return false;
      if (q) {
        const hay = `${d.device_name} ${d.browser} ${d.os} ${d.ip_address || ""} ${d.raw_ip || ""} ${d.location || ""} ${d.isp || ""} ${owner?.displayName || ""} ${owner?.email || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [deviceSessions, deviceScope, deviceSearch, userLookupMap]);

  const scopedLoginEvents = useMemo(() => {
    const q = deviceSearch.trim().toLowerCase();
    return loginEvents.filter((e) => {
      const owner = userLookupMap.get(e.user_id);
      if (deviceScope === "admin" && !owner?.isAdmin) return false;
      if (deviceScope === "member" && owner?.isAdmin) return false;
      if (q) {
        const hay = `${e.event_type} ${e.device_name || ""} ${e.ip_address || ""} ${e.location || ""} ${e.isp || ""} ${owner?.displayName || ""} ${owner?.email || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [loginEvents, deviceScope, deviceSearch, userLookupMap]);

  const currentDeviceSession = useMemo(() => {
    if (!currentDeviceId) return null;
    return (
      deviceSessions.find(
        (d) => d.user_id === adminAccount.id && d.device_id === currentDeviceId,
      ) || null
    );
  }, [deviceSessions, adminAccount.id, currentDeviceId]);

  const kpis = useMemo(() => {
    const todayLocal = toLocalDateKey(nowMs);
    const eventsToday = journalLogs.filter(
      (l) => toLocalDateKey(l.created_at) === todayLocal,
    ).length;
    const oldJournalEdits = journalLogs.filter(
      (l) =>
        l.is_old_journal &&
        (l.action === "edit_open" ||
          l.action === "edit_save" ||
          l.action === "delete"),
    ).length;
    const onlineUsers = mergedUsers.filter((u) => u.online).length;
    const adminCount = mergedUsers.filter((u) => u.isAdmin).length;
    const nonAdminCount = mergedUsers.filter((u) => !u.isAdmin).length;
    const activeDevices = deviceSessions.filter((d) =>
      isDeviceActiveNow(d, nowMs),
    ).length;
    const platformJournals = deepStats.reduce(
      (acc, s) => acc + (Number(s.journals_count) || 0),
      0,
    );
    return {
      eventsToday,
      oldJournalEdits,
      onlineUsers,
      adminCount,
      nonAdminCount,
      activeDevices,
      platformJournals:
        deepStats.length > 0 ? platformJournals : adminAccount.totalJournals,
    };
  }, [
    journalLogs,
    mergedUsers,
    deviceSessions,
    deepStats,
    adminAccount.totalJournals,
    nowMs,
  ]);

  const chartData = useMemo(() => {
    const days: Array<{
      key: string;
      label: string;
      journal: number;
      logins: number;
    }> = [];
    for (let i = 13; i >= 0; i--) {
      const ms = nowMs - i * 86_400_000;
      const d = new Date(ms);
      days.push({
        key: toLocalDateKey(ms),
        label: d.toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        }),
        journal: 0,
        logins: 0,
      });
    }
    const dayIdx = new Map(days.map((d, idx) => [d.key, idx]));
    for (const log of journalLogs) {
      const idx = dayIdx.get(toLocalDateKey(log.created_at));
      if (idx !== undefined) days[idx].journal += 1;
    }
    for (const ev of loginEvents) {
      const idx = dayIdx.get(toLocalDateKey(ev.created_at));
      if (idx !== undefined) days[idx].logins += 1;
    }

    const actionCounts = new Map<string, number>();
    for (const log of journalLogs) {
      const label = ACTION_META[log.action]?.label || log.action;
      actionCounts.set(label, (actionCounts.get(label) || 0) + 1);
    }
    const topActions = Array.from(actionCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 7);

    const pageTotals = new Map<string, number>();
    for (const u of userActivities) {
      for (const [pageName, secs] of Object.entries(
        u.page_times_seconds || {},
      )) {
        pageTotals.set(
          pageName,
          (pageTotals.get(pageName) || 0) + (Number(secs) || 0),
        );
      }
    }
    const topPages = Array.from(pageTotals.entries())
      .map(([page, seconds]) => ({
        page,
        minutes: Number((seconds / 60).toFixed(1)),
      }))
      .sort((a, b) => b.minutes - a.minutes)
      .slice(0, 8);

    const deviceTypes = new Map<string, number>();
    for (const d of deviceSessions) {
      const label = d.device_type
        ? d.device_type.charAt(0).toUpperCase() + d.device_type.slice(1)
        : "Unknown";
      deviceTypes.set(label, (deviceTypes.get(label) || 0) + 1);
    }
    const deviceSplit = Array.from(deviceTypes.entries()).map(
      ([name, value]) => ({ name, value }),
    );

    const touchedJournals = new Map<
      string,
      {
        title: string;
        ownerName: string;
        count: number;
        edits: number;
        deletes: number;
        lastAt: string;
      }
    >();
    for (const log of journalLogs) {
      const key = `${log.user_id}:${log.journal_id || log.journal_title}`;
      const owner = userLookupMap.get(log.user_id);
      const cur = touchedJournals.get(key) || {
        title: log.journal_title,
        ownerName: owner?.displayName || "User",
        count: 0,
        edits: 0,
        deletes: 0,
        lastAt: log.created_at,
      };
      cur.count += 1;
      if (log.action === "edit_open" || log.action === "edit_save") {
        cur.edits += 1;
      }
      if (log.action === "delete") cur.deletes += 1;
      if (log.created_at > cur.lastAt) cur.lastAt = log.created_at;
      touchedJournals.set(key, cur);
    }
    const topJournals = Array.from(touchedJournals.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return { days, topActions, topPages, deviceSplit, topJournals };
  }, [
    journalLogs,
    loginEvents,
    userActivities,
    deviceSessions,
    userLookupMap,
    nowMs,
  ]);

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {}
  };

  const handleCopyPrivateJournalLink = async (log: JournalActivityLogRow) => {
    if (!log.journal_id || typeof window === "undefined") return;
    const nextPath = buildJournalDeepLink(log.journal_id);
    const loginUrl = `${window.location.origin}/login?next=${encodeURIComponent(nextPath)}`;
    try {
      await navigator.clipboard.writeText(loginUrl);
      setCopiedKey(`priv-${log.id}`);
      window.setTimeout(() => setCopiedKey(null), 2000);
      showBanner(
        "Private login link copied — paste into an Incognito/Private window to sign in and open this journal.",
      );
    } catch {
      showBanner("Unable to copy link.");
    }
  };

  const handleCapturePreciseGps = () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      showBanner("Geolocation is not supported in this browser.");
      return;
    }
    setCapturingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch("/api/devices/location", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracyMeters: pos.coords.accuracy,
              deviceId: currentDeviceId || undefined,
            }),
          });
          const data = (await res.json().catch(() => ({}))) as {
            ok?: boolean;
            location?: string;
            accuracyMeters?: number;
            error?: string;
          };
          if (!res.ok || !data.ok) {
            showBanner(data.error || "Unable to save GPS location.");
          } else {
            trackVercelEvent("admin_gps_captured");
            showBanner(
              `Precise location saved: ${data.location || "updated"}${
                typeof data.accuracyMeters === "number"
                  ? ` (±${data.accuracyMeters}m)`
                  : ""
              }`,
            );
            await refreshAll(true);
          }
        } finally {
          setCapturingGps(false);
        }
      },
      (err) => {
        setCapturingGps(false);
        showBanner(
          err.code === err.PERMISSION_DENIED
            ? "Location permission denied. IP geolocation remains active."
            : `Could not capture GPS: ${err.message}`,
        );
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 },
    );
  };

  const handleRevokeDevice = async (
    session: LoginDeviceSessionRow,
    remove = false,
  ) => {
    const promptMsg = remove
      ? `Remove "${session.device_name}" from the device list?`
      : `Sign out "${session.device_name}" remotely right now?`;
    if (!window.confirm(promptMsg)) return;

    const prevSessions = deviceSessions;
    const optimisticAt = new Date().toISOString();
    setDeviceSessions((prev) =>
      remove
        ? prev.filter((d) => d.id !== session.id)
        : prev.map((d) =>
            d.id === session.id
              ? {
                  ...d,
                  revoked_at: optimisticAt,
                  is_active: false,
                  last_event: "device_revoked",
                  last_signed_out_at: optimisticAt,
                }
              : d,
          ),
    );

    setRevokingSessionId(session.id);
    try {
      const res = await fetch("/api/admin/devices/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: session.id, remove }),
      });
      if (!res.ok) {
        setDeviceSessions(prevSessions);
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        showBanner(err.error || "Unable to update device session.");
        return;
      }

      if (!remove) {
        const signal = {
          userId: session.user_id,
          deviceId: session.device_id,
          sessionId: session.id,
          ts: Date.now(),
        };
        try {
          const ch = controlChannelRef.current;
          if (ch) {
            void ch.send({
              type: "broadcast",
              event: "force_sign_out",
              payload: signal,
            });
          }
        } catch {}
        try {
          if (typeof BroadcastChannel !== "undefined") {
            const bc = new BroadcastChannel(DEVICE_CONTROL_BC);
            bc.postMessage(signal);
            bc.close();
          }
        } catch {}
      }

      showBanner(
        remove
          ? `Removed ${session.device_name}.`
          : `Signed out ${session.device_name} immediately.`,
      );
      trackVercelEvent(
        remove ? "admin_device_removed" : "admin_device_revoked",
      );
      scheduleFastSync();
    } finally {
      setRevokingSessionId(null);
    }
  };

  const handleClearLogs = async (scope: "journal" | "login") => {
    const label =
      scope === "journal"
        ? "all journal activity logs"
        : "all login activity history";
    if (!window.confirm(`Permanently clear ${label}?`)) return;
    const res = await fetch(`/api/admin/logs?scope=${scope}`, {
      method: "DELETE",
    });
    if (res.ok) {
      if (scope === "journal") setJournalLogs([]);
      else setLoginEvents([]);
      showBanner(`Cleared ${label}.`);
    }
  };

  const handleExportAuditJson = () => {
    downloadBlob(
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          adminAccount,
          users: mergedUsers,
          journalLogs,
          userActivities,
          deviceSessions,
          loginEvents,
          health,
        },
        null,
        2,
      ),
      `moonday_admin_audit_${toLocalDateKey(nowMs)}.json`,
      "application/json",
    );
  };

  const handleExportUsersCsv = () => {
    const headers = [
      "User ID",
      "Display Name",
      "Email",
      "Role",
      "Verified",
      "Provider",
      "Online",
      "Current Page",
      "Last Action",
      "Last Seen",
      "Location",
      "IP Address",
      "ISP",
      "Total Visits",
      "Journals",
      "Daily Logs",
      "Moods",
      "Symptoms",
      "Activities",
      "Intimacy",
      "Partner Notes",
      "Reminders",
      "Pomodoro Tasks",
      "Known Devices",
      "Active Devices",
      "PIN Lock",
      "Private Mode",
      "Created At",
    ];
    const rows = mergedUsers.map((u) => [
      u.userId,
      u.displayName,
      u.email,
      u.isAdmin ? "Admin" : "Member",
      u.emailConfirmedAt ? "Yes" : "No",
      u.provider,
      u.online ? "Online" : "Offline",
      u.activity?.last_page_name || "",
      u.activity?.last_action || "",
      u.lastSeenIso || "",
      u.latestLocation || u.latestTimezone || "",
      u.latestIp || "",
      u.latestIsp || "",
      u.activity?.total_visits ?? 0,
      u.stats?.journals_count ?? 0,
      u.stats?.daily_logs_count ?? 0,
      u.stats?.mood_entries_count ?? 0,
      u.stats?.symptom_entries_count ?? 0,
      u.stats?.activity_entries_count ?? 0,
      u.stats?.intimacy_entries_count ?? 0,
      u.stats?.partner_notes_count ?? 0,
      u.stats?.reminders_count ?? 0,
      u.stats?.pomodoro_tasks_count ?? 0,
      u.devices.length,
      u.devices.filter((d) => isDeviceActiveNow(d, nowMs)).length,
      u.appLockEnabled ? "On" : "Off",
      u.privateModeEnabled ? "On" : "Off",
      u.createdAt || "",
    ]);
    const csv = [headers, ...rows]
      .map((line) => line.map(csvEscape).join(","))
      .join("\n");
    downloadBlob(
      csv,
      `moonday_users_report_${toLocalDateKey(nowMs)}.csv`,
      "text/csv;charset=utf-8;",
    );
  };

  const handleExportJournalCsv = () => {
    const headers = [
      "Timestamp",
      "Account",
      "Email",
      "Role",
      "Action",
      "Source",
      "Journal Title",
      "Previous Title",
      "Entry Date",
      "Old Journal",
      "Age Days",
      "Device",
      "Browser",
      "OS",
      "IP Address",
      "Location",
      "ISP",
    ];
    const rows = filteredJournalLogs.map((l) => {
      const owner = userLookupMap.get(l.user_id);
      return [
        l.created_at,
        owner?.displayName || "",
        owner?.email || l.user_id,
        owner?.isAdmin ? "Admin" : "Member",
        l.action,
        l.action_source,
        l.journal_title,
        l.previous_title || "",
        l.entry_date || "",
        l.is_old_journal ? "Yes" : "No",
        l.entry_age_days ?? "",
        l.device_name || "",
        l.browser || "",
        l.os || "",
        l.ip_address || "",
        l.location || "",
        l.isp || "",
      ];
    });
    const csv = [headers, ...rows]
      .map((line) => line.map(csvEscape).join(","))
      .join("\n");
    downloadBlob(
      csv,
      `moonday_journal_audit_${toLocalDateKey(nowMs)}.csv`,
      "text/csv;charset=utf-8;",
    );
  };

  const failingHealthChecks = health.filter((h) => !h.ok);

  const filterChips: Array<{ id: JournalFilter; label: string }> = [
    { id: "all", label: "All Events" },
    { id: "old_edits", label: "Old Journal Edits" },
    { id: "reader_open", label: "Sanctuary Reader" },
    { id: "expand", label: "Expand Inline" },
    { id: "edit", label: "Edit Open / Save" },
    { id: "saves", label: "Saved Edits" },
    { id: "copy", label: "Copy" },
    { id: "download", label: "Download / Print" },
    { id: "pin_star", label: "Pin / Star" },
    { id: "delete", label: "Deleted" },
  ];

  const kpiCards = [
    {
      label: "Online Now",
      value: kpis.onlineUsers,
      sub: `of ${mergedUsers.length} accounts`,
      icon: Radio,
      tone: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 border-emerald-200 dark:bg-emerald-950/50 dark:border-emerald-800/60",
    },
    {
      label: "Journal Today",
      value: kpis.eventsToday,
      sub: `${journalLogs.length} events logged`,
      icon: BookOpen,
      tone: "text-[#a55f78] bg-[#fff0f3] border-[#f4c2c2] dark:bg-[#3b2730] dark:border-[#573a47]",
    },
    {
      label: "Old Edits",
      value: kpis.oldJournalEdits,
      sub: "Entries 2+ days old",
      icon: History,
      tone: "text-amber-700 dark:text-amber-300 bg-amber-50 border-amber-200 dark:bg-amber-950/50 dark:border-amber-800/60",
    },
    {
      label: "All Accounts",
      value: mergedUsers.length,
      sub: `${kpis.adminCount} admin · ${kpis.nonAdminCount} member`,
      icon: Users,
      tone: "text-sky-700 dark:text-sky-300 bg-sky-50 border-sky-200 dark:bg-sky-950/50 dark:border-sky-800/60",
    },
    {
      label: "Active Devices",
      value: kpis.activeDevices,
      sub: `${deviceSessions.length} known sessions`,
      icon: Laptop,
      tone: "text-[#a55f78] bg-[#fff8fa] border-[#f4c2c2] dark:bg-[#33222a] dark:border-[#573a47]",
    },
    {
      label: "Total Journals",
      value: kpis.platformJournals,
      sub: `Admin owns ${adminAccount.totalJournals}`,
      icon: Database,
      tone: "text-violet-700 dark:text-violet-300 bg-violet-50 border-violet-200 dark:bg-violet-950/50 dark:border-violet-800/60",
    },
  ];

  return (
    <div className="max-w-[1440px] mx-auto space-y-6 pb-14">
      <header className="relative overflow-hidden bg-white border border-line rounded-[28px] p-5 sm:p-7 shadow-soft">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#ba748c] via-[#dfa0b5] to-[#ba748c] opacity-80"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#d990a8]/14 blur-3xl"
        />
        <div className="relative flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5">
          <div className="flex items-start gap-4 min-w-0">
            <div className="w-13 h-13 rounded-2xl bg-[#fff0f3] border border-[#f4c2c2] flex items-center justify-center shrink-0 shadow-2xs">
              <ShieldCheck className="w-6.5 h-6.5 text-[#a55f78]" />
            </div>
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[21px] sm:text-[24px] font-extrabold text-ink tracking-tight leading-tight">
                  Admin Command &amp; Security Sanctuary
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold uppercase tracking-wider border ${
                    autoSyncPaused
                      ? "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/60 dark:text-slate-300 dark:border-slate-700"
                      : realtimeStatus === "live"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60"
                        : "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60"
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      autoSyncPaused
                        ? "bg-slate-400"
                        : realtimeStatus === "live"
                          ? "bg-emerald-500 animate-pulse"
                          : "bg-amber-500 animate-pulse"
                    }`}
                  />
                  {autoSyncPaused
                    ? "Paused"
                    : realtimeStatus === "live"
                      ? "Realtime Live"
                      : "3s Auto-Sync"}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-[#fcf9fa] border border-line text-muted tabular-nums">
                  <Wifi className="w-3 h-3 text-[#a55f78]" />
                  <span>
                    Synced {formatRelativeTime(lastSyncedAt, nowMs)} ·{" "}
                    {formatClockTime(lastSyncedAt)}
                  </span>
                  {liveEventsReceived > 0 && (
                    <span className="text-[#a55f78]">
                      · {liveEventsReceived} live
                    </span>
                  )}
                </span>
              </div>
              <p className="text-[12.5px] sm:text-[13px] text-muted leading-relaxed">
                Monitoring <strong className="text-ink">all accounts</strong>{" "}
                (admin &amp; members) in real time — journal actions, live page
                presence, devices, IP &amp; location. Signed in as{" "}
                <strong className="text-ink break-all">
                  {adminAccount.email}
                </strong>
                .{" "}
                <span className="hidden sm:inline text-[11.5px] opacity-80">
                  Press{" "}
                  <kbd className="px-1.5 py-0.5 rounded bg-[#fcf9fa] border border-line font-mono text-[10px]">
                    /
                  </kbd>{" "}
                  to search ·{" "}
                  <kbd className="px-1.5 py-0.5 rounded bg-[#fcf9fa] border border-line font-mono text-[10px]">
                    R
                  </kbd>{" "}
                  to refresh.
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAutoSyncPaused((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#fcf9fa] border border-line hover:border-[#d990a8] text-[12px] font-bold text-ink transition-colors cursor-pointer"
            >
              {autoSyncPaused ? (
                <>
                  <Play className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5 text-[#a55f78]" />
                  <span>Pause</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowDiagnostics((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-[12px] font-bold transition-colors cursor-pointer ${
                failingHealthChecks.length > 0 || realtimeError
                  ? "bg-amber-50 border-amber-300 text-amber-800 dark:bg-amber-950/50 dark:border-amber-800 dark:text-amber-300"
                  : "bg-[#fcf9fa] border-line text-ink hover:border-[#d990a8]"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Diagnostics</span>
              {failingHealthChecks.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-200 text-amber-900 text-[10px] font-extrabold">
                  {failingHealthChecks.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => void refreshAll(false)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#fcf9fa] border border-line hover:border-[#d990a8] text-[12px] font-bold text-ink transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleExportAuditJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#a55f78] text-white text-[12px] font-bold hover:brightness-95 transition-all cursor-pointer shadow-2xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>
          </div>
        </div>
      </header>

      {(migrationMissing || v2MigrationMissing) && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded-2xl p-4 flex items-start gap-3 text-[12.5px] text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1 min-w-0">
            <p className="font-extrabold">Database migration required</p>
            <p className="leading-relaxed break-words">
              Run{" "}
              {migrationMissing && (
                <>
                  <code className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 font-mono text-[11px]">
                    20261231_admin_panel_and_activity.sql
                  </code>
                  ,{" "}
                </>
              )}
              <code className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 font-mono text-[11px]">
                20261231_admin_panel_and_activity_v2.sql
              </code>
              , and{" "}
              <code className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 font-mono text-[11px]">
                20261231_admin_panel_v3_all_accounts.sql
              </code>
              , and{" "}
              <code className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 font-mono text-[11px]">
                20261231_admin_panel_v4_final_fixes.sql
              </code>{" "}
              in Supabase SQL Editor to enable full all-account monitoring,
              realtime replication, city/ISP/GPS lookup, and deep user stats.
            </p>
          </div>
        </div>
      )}

      {showDiagnostics && (
        <div className="bg-white border border-line rounded-3xl p-5 shadow-soft space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[14px] font-extrabold text-ink flex items-center gap-2">
              <Server className="w-4 h-4 text-[#a55f78]" />
              <span>Live Sync &amp; Database Diagnostics</span>
            </h3>
            <button
              type="button"
              onClick={() => setShowDiagnostics(false)}
              className="p-1.5 rounded-xl bg-[#fcf9fa] border border-line text-muted hover:text-ink cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[12px]">
            <div className="p-3.5 rounded-2xl bg-[#fcf9fa] border border-line min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted">
                Postgres Changes Channel
              </div>
              <div className="font-bold text-ink mt-1 capitalize">
                {realtimeStatus}
                {realtimeError && (
                  <span className="block text-red-500 text-[11px] mt-0.5 font-normal break-words">
                    {realtimeError}
                  </span>
                )}
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#fcf9fa] border border-line min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted">
                Broadcast Wake-Up Channel
              </div>
              <div className="font-bold text-ink mt-1">{pulseStatus}</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#fcf9fa] border border-line min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted">
                JWT Socket Auth
              </div>
              <div className="font-bold text-ink mt-1">
                {tokenSynced ? "Authenticated JWT attached" : "Pending token"}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-[11.5px]">
            {health.map((item) => (
              <div
                key={item.name}
                className={`p-3 rounded-2xl border flex items-start justify-between gap-2 min-w-0 ${
                  item.ok
                    ? "bg-emerald-50/50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/35 dark:border-emerald-800/60 dark:text-emerald-200"
                    : "bg-red-50/60 border-red-200 text-red-800 dark:bg-red-950/35 dark:border-red-800/60 dark:text-red-200"
                }`}
              >
                <div className="min-w-0">
                  <div className="font-mono font-bold text-[11px] truncate">
                    {item.name}
                  </div>
                  {!item.ok && (
                    <div className="text-[10.5px] mt-0.5 break-words">
                      {item.code ? `[${item.code}] ` : ""}
                      {item.message}
                    </div>
                  )}
                </div>
                <span className="text-[10px] font-extrabold uppercase shrink-0">
                  {item.ok ? "OK" : "ERR"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {actionBanner && (
        <div className="bg-[#fff0f3] border border-[#f4c2c2] text-[#a55f78] rounded-2xl px-4 py-3 text-[12.5px] font-bold flex items-center gap-2 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span className="break-words">{actionBanner}</span>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white border border-line hover:border-[#d990a8] rounded-2xl p-4 shadow-soft transition-colors flex flex-col justify-between gap-2.5 min-w-0"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-muted truncate">
                  {card.label}
                </span>
                <span
                  className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${card.tone}`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-[26px] font-extrabold text-ink leading-none tabular-nums">
                  {card.value}
                </div>
                <div className="text-[11px] text-muted mt-1.5 truncate">
                  {card.sub}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <nav className="flex gap-1.5 overflow-x-auto bg-white border border-line rounded-2xl p-1.5 shadow-2xs">
        {(
          [
            { id: "overview", label: "Command Overview", icon: BarChart3 },
            {
              id: "journal",
              label: "Journal Watch (All)",
              icon: BookOpen,
              count: journalLogs.length,
            },
            {
              id: "users",
              label: "Users & Details",
              icon: Users,
              count: mergedUsers.length,
            },
            {
              id: "devices",
              label: "Devices, IP & Location",
              icon: Laptop,
              count: deviceSessions.length,
            },
            {
              id: "account",
              label: "Account & Health",
              icon: UserCheck,
            },
          ] as Array<{
            id: AdminTab;
            label: string;
            icon: React.ComponentType<{ className?: string }>;
            count?: number;
          }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSwitchTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-[12.5px] font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
                active
                  ? "bg-[#fff0f3] text-[#a55f78] border-[#f4c2c2] shadow-2xs"
                  : "text-muted hover:text-ink hover:bg-[#fcf9fa] border-transparent"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
              {typeof tab.count === "number" && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums ${
                    active
                      ? "bg-white text-[#a55f78]"
                      : "bg-[#fcf9fa] text-muted border border-line"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {activeTab === "overview" && (
        <div className="space-y-5">
          {kpis.onlineUsers > 0 && (
            <div className="bg-white border border-line rounded-2xl p-3.5 sm:px-5 shadow-soft flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 shrink-0">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Live Right Now</span>
              </span>
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                {mergedUsers
                  .filter((u) => u.online)
                  .slice(0, 8)
                  .map((u) => (
                    <button
                      key={u.userId}
                      type="button"
                      onClick={() => setInspectedUserId(u.userId)}
                      className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#fcf9fa] border border-line hover:border-[#d990a8] text-[11.5px] font-bold text-ink cursor-pointer transition-colors"
                    >
                      <span className="w-5 h-5 rounded-full bg-[#fff0f3] border border-[#f4c2c2] text-[#a55f78] text-[10px] font-extrabold flex items-center justify-center shrink-0">
                        {u.displayName.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="truncate max-w-[140px]">
                        {u.displayName}
                      </span>
                      <span className="text-[10.5px] font-semibold text-[#a55f78]">
                        {u.activity?.last_page_name || "/"}
                      </span>
                    </button>
                  ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-8 bg-white border border-line rounded-3xl p-5 sm:p-6 shadow-soft min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-[15.5px] font-extrabold text-ink">
                    14-Day Activity Volume
                  </h2>
                  <p className="text-[11.5px] text-muted mt-0.5">
                    Journal interactions vs. login events across all accounts
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-bold text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#ba748c]" />
                    Journals
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#38bdf8]" />
                    Logins
                  </span>
                </div>
              </div>
              <div className="h-[250px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={chartData.days}
                    margin={{ top: 6, right: 12, left: -12, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="jGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop
                          offset="5%"
                          stopColor="#ba748c"
                          stopOpacity={0.35}
                        />
                        <stop
                          offset="95%"
                          stopColor="#ba748c"
                          stopOpacity={0}
                        />
                      </linearGradient>
                      <linearGradient id="lGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop
                          offset="5%"
                          stopColor="#38bdf8"
                          stopOpacity={0.28}
                        />
                        <stop
                          offset="95%"
                          stopColor="#38bdf8"
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="var(--line)"
                      strokeOpacity={0.65}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "var(--muted)" }}
                      axisLine={{ stroke: "var(--line)" }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: "var(--muted)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      content={<SanctuaryChartTooltip />}
                      cursor={{
                        stroke: "var(--pink)",
                        strokeWidth: 1.5,
                        strokeDasharray: "4 4",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="journal"
                      name="Journal Events"
                      stroke="#ba748c"
                      fill="url(#jGrad)"
                      strokeWidth={2.2}
                      activeDot={{ r: 5, fill: "#ba748c", stroke: "var(--surface)", strokeWidth: 2 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="logins"
                      name="Login Events"
                      stroke="#38bdf8"
                      fill="url(#lGrad)"
                      strokeWidth={2.2}
                      activeDot={{ r: 5, fill: "#38bdf8", stroke: "var(--surface)", strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="xl:col-span-4 bg-white border border-line rounded-3xl p-5 sm:p-6 shadow-soft flex flex-col min-w-0">
              <h2 className="text-[15.5px] font-extrabold text-ink">
                Device Breakdown
              </h2>
              <p className="text-[11.5px] text-muted mt-0.5 mb-3">
                Sessions across desktop, mobile, and tablet
              </p>
              {chartData.deviceSplit.length === 0 ? (
                <div className="flex-1 min-h-[200px] flex items-center justify-center text-[12px] text-muted border border-dashed border-line rounded-2xl">
                  No device records yet.
                </div>
              ) : (
                <div className="h-[215px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartData.deviceSplit}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={54}
                        outerRadius={84}
                        paddingAngle={4}
                        stroke="var(--surface)"
                        strokeWidth={2}
                      >
                        {chartData.deviceSplit.map((entry, idx) => (
                          <Cell
                            key={entry.name}
                            fill={CHART_COLORS[idx % CHART_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip content={<SanctuaryChartTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
              <div className="flex flex-wrap gap-2 mt-3">
                {chartData.deviceSplit.map((entry, idx) => (
                  <span
                    key={entry.name}
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#fcf9fa] border border-line text-ink tabular-nums"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: CHART_COLORS[idx % CHART_COLORS.length],
                      }}
                    />
                    <span>
                      {entry.name}: {entry.value}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-6 bg-white border border-line rounded-3xl p-5 sm:p-6 shadow-soft min-w-0">
              <h2 className="text-[15.5px] font-extrabold text-ink">
                Time Spent by Page (All Users)
              </h2>
              <p className="text-[11.5px] text-muted mt-0.5 mb-3">
                Cumulative active minutes across admin &amp; non-admin accounts
              </p>
              {chartData.topPages.length === 0 ? (
                <div className="h-[240px] flex items-center justify-center text-[12px] text-muted border border-dashed border-line rounded-2xl">
                  No page timing data yet.
                </div>
              ) : (
                <div className="h-[250px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartData.topPages}
                      layout="vertical"
                      margin={{ top: 4, left: 10, right: 20, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--line)"
                        strokeOpacity={0.65}
                        horizontal={false}
                      />
                      <XAxis
                        type="number"
                        tick={{ fontSize: 11, fill: "var(--muted)" }}
                        axisLine={{ stroke: "var(--line)" }}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="page"
                        width={120}
                        tick={{ fontSize: 11, fill: "var(--muted)" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        content={<SanctuaryChartTooltip />}
                        cursor={{ fill: "rgba(217, 144, 168, 0.14)" }}
                      />
                      <Bar
                        dataKey="minutes"
                        name="Minutes"
                        fill="#dfa0b5"
                        radius={[0, 8, 8, 0]}
                        activeBar={{ fill: "#ba748c" }}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="xl:col-span-6 bg-white border border-line rounded-3xl p-5 sm:p-6 shadow-soft min-w-0">
              <h2 className="text-[15.5px] font-extrabold text-ink">
                Journal Action Breakdown
              </h2>
              <p className="text-[11.5px] text-muted mt-0.5 mb-3">
                Most frequent journal actions across all monitored accounts
              </p>
              {chartData.topActions.length === 0 ? (
                <div className="h-[240px] flex items-center justify-center text-[12px] text-muted border border-dashed border-line rounded-2xl">
                  No journal events yet.
                </div>
              ) : (
                <div className="h-[250px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartData.topActions}
                      layout="vertical"
                      margin={{ top: 4, left: 10, right: 20, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--line)"
                        strokeOpacity={0.65}
                        horizontal={false}
                      />
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: "var(--muted)" }}
                        axisLine={{ stroke: "var(--line)" }}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={150}
                        tick={{ fontSize: 11, fill: "var(--muted)" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        content={<SanctuaryChartTooltip />}
                        cursor={{ fill: "rgba(217, 144, 168, 0.14)" }}
                      />
                      <Bar
                        dataKey="count"
                        name="Events"
                        fill="#ba748c"
                        radius={[0, 8, 8, 0]}
                        activeBar={{ fill: "#dfa0b5" }}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white border border-line rounded-3xl p-5 sm:p-6 shadow-soft space-y-3.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[15px] font-extrabold text-ink">
                  Latest Users Snapshot
                </h3>
                <button
                  type="button"
                  onClick={() => handleSwitchTab("users")}
                  className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[#a55f78] hover:underline cursor-pointer"
                >
                  <span>View all</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="space-y-2.5">
                {mergedUsers.slice(0, 5).map((u) => (
                  <button
                    key={u.userId}
                    type="button"
                    onClick={() => setInspectedUserId(u.userId)}
                    className="w-full text-left p-3.5 rounded-2xl border border-line hover:border-[#d990a8] bg-[#fcf9fa]/70 flex items-center justify-between gap-3 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-9 h-9 rounded-xl bg-[#fff0f3] border border-[#f4c2c2] flex items-center justify-center text-[13px] font-extrabold text-[#a55f78] shrink-0">
                        {u.displayName.slice(0, 1).toUpperCase()}
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                            u.online ? "bg-emerald-500" : "bg-slate-400"
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold text-ink truncate flex items-center gap-1.5">
                          <span className="truncate">{u.displayName}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase border shrink-0 ${
                              u.isAdmin
                                ? "bg-[#fff0f3] text-[#a55f78] border-[#f4c2c2]"
                                : "bg-slate-50 text-slate-600 border-slate-200"
                            }`}
                          >
                            {u.isAdmin ? "Admin" : "Member"}
                          </span>
                        </div>
                        <div className="text-[11px] text-muted truncate mt-0.5">
                          {u.email} · {u.activity?.last_page_name || "No visit"}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-muted mt-0.5">
                          <span className="inline-flex items-center gap-1 text-ink font-medium">
                            <MapPin className="w-3 h-3 text-[#a55f78] shrink-0" />
                            <span className="truncate max-w-[180px]">
                              {u.latestLocation ||
                                u.latestTimezone ||
                                "Location pending sync"}
                            </span>
                          </span>
                          {u.latestIp && (
                            <span className="font-mono text-[10px]">
                              {u.latestIp}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0 text-[11px] tabular-nums">
                      <div className="font-bold text-ink">
                        {u.stats?.journals_count ?? 0} journals
                      </div>
                      <div className="text-ink font-semibold mt-0.5 whitespace-nowrap">
                        {u.lastSeenIso
                          ? `${formatRelativeTime(u.lastSeenIso, nowMs)} · ${formatClockTime(u.lastSeenIso)}`
                          : "never"}
                      </div>
                      <div className="text-[10px] text-muted whitespace-nowrap">
                        {u.lastSeenIso
                          ? formatFullTimestamp(u.lastSeenIso)
                          : "—"}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white border border-line rounded-3xl p-5 sm:p-6 shadow-soft space-y-3.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[15px] font-extrabold text-ink">
                  Latest Journal Watch Events
                </h3>
                <button
                  type="button"
                  onClick={() => handleSwitchTab("journal")}
                  className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[#a55f78] hover:underline cursor-pointer"
                >
                  <span>Open live feed</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {journalLogs.length === 0 ? (
                <div className="text-[12px] text-muted p-8 text-center border border-dashed border-line rounded-2xl">
                  No journal events yet. Activity from any account will appear
                  here in real time.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {journalLogs.slice(0, 5).map((log) => {
                    const meta = ACTION_META[log.action] || {
                      label: log.action,
                      badgeClass:
                        "bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700",
                      accentClass: "border-l-slate-400",
                      icon: Sparkles,
                    };
                    const Icon = meta.icon;
                    const owner = userLookupMap.get(log.user_id);
                    return (
                      <div
                        key={log.id}
                        className={`p-3.5 rounded-2xl border border-l-[3px] border-line ${meta.accentClass} bg-[#fcf9fa]/70 flex items-center justify-between gap-3`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${meta.badgeClass}`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-bold text-ink truncate">
                              {log.journal_title}
                            </div>
                            <div className="text-[10.5px] text-muted truncate mt-0.5">
                              {owner?.displayName || "User"} · {meta.label}
                              {log.is_old_journal
                                ? ` · Old (${log.entry_age_days ?? "?"}d)`
                                : ""}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0 tabular-nums whitespace-nowrap">
                          <div className="text-[11px] font-bold text-ink">
                            {formatRelativeTime(log.created_at, nowMs)} ·{" "}
                            {formatClockTime(log.created_at)}
                          </div>
                          <div className="text-[10px] text-muted">
                            {formatFullTimestamp(log.created_at)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === "journal" && (
        <section className="space-y-5">
          {chartData.topJournals.length > 0 && (
            <div className="bg-white border border-line rounded-3xl p-5 shadow-soft">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-muted mb-3">
                Most Active Journals (All Accounts)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {chartData.topJournals.map((j) => (
                  <div
                    key={`${j.title}-${j.lastAt}`}
                    className="p-3.5 rounded-2xl bg-[#fff8fa] border border-[#f4c2c2]/80 min-w-0"
                  >
                    <div className="text-[12.5px] font-extrabold text-ink truncate">
                      {j.title}
                    </div>
                    <div className="text-[10.5px] text-[#a55f78] font-semibold truncate mt-0.5">
                      {j.ownerName}
                    </div>
                    <div className="text-[11px] text-muted mt-1.5 tabular-nums">
                      <strong className="text-ink">{j.count}</strong> events ·{" "}
                      {j.edits} edits · {j.deletes} del
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white border border-line rounded-3xl p-5 sm:p-6 shadow-soft space-y-4">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-extrabold text-ink flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#a55f78]" />
                  <span>Real-Time Journal Watch (All Accounts)</span>
                </h2>
                <p className="text-[12px] text-muted mt-0.5">
                  Tracks Sanctuary Reader opens, inline expands, copies,
                  downloads, prints, edits (including old journals &amp;
                  autosaves), pins, stars, and deletes across every account.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleExportJournalCsv}
                  disabled={filteredJournalLogs.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#fcf9fa] border border-line text-ink text-[11.5px] font-bold hover:border-[#d990a8] disabled:opacity-40 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#a55f78]" />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleClearLogs("journal")}
                  disabled={journalLogs.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50/70 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-red-600 dark:text-red-300 text-[11.5px] font-bold hover:bg-red-50 disabled:opacity-40 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear Feed</span>
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={journalSearch}
                    onChange={(e) => setJournalSearch(e.target.value)}
                    placeholder="Filter by title, user, email, device, city, ISP, or IP..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-line bg-[#fcf9fa] text-[12.5px] text-ink outline-none focus:border-[#d990a8]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-xl bg-[#fcf9fa] border border-line p-0.5">
                    {(["all", "admin", "member"] as AccountScope[]).map(
                      (scope) => (
                        <button
                          key={scope}
                          type="button"
                          onClick={() => setJournalScope(scope)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                            journalScope === scope
                              ? "bg-white text-[#a55f78] shadow-2xs"
                              : "text-muted hover:text-ink"
                          }`}
                        >
                          {scope === "all"
                            ? "All Accounts"
                            : scope === "admin"
                              ? "Admins"
                              : "Members"}
                        </button>
                      ),
                    )}
                  </div>

                  <select
                    value={journalUserFilter}
                    onChange={(e) => setJournalUserFilter(e.target.value)}
                    aria-label="Filter by account"
                    className="px-2.5 py-1.5 rounded-xl bg-[#fcf9fa] border border-line text-[11.5px] font-bold text-ink outline-none cursor-pointer max-w-[220px]"
                  >
                    <option value="all">Every User</option>
                    {mergedUsers.map((u) => (
                      <option key={u.userId} value={u.userId}>
                        {u.displayName} ({u.isAdmin ? "Admin" : "Member"})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {filterChips.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setJournalFilter(chip.id)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                      journalFilter === chip.id
                        ? "bg-[#a55f78] text-white border-[#a55f78]"
                        : "bg-[#fcf9fa] text-muted border-line hover:text-ink hover:border-[#d990a8]"
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredJournalLogs.length === 0 ? (
              <div className="border border-dashed border-line rounded-2xl p-10 text-center text-muted text-[13px]">
                No matching journal events yet. Open a journal in Sanctuary
                Reader, expand, copy, download, pin, star, edit, or delete an
                entry from any account to watch it appear live.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredJournalLogs.map((log) => {
                  const meta = ACTION_META[log.action] || {
                    label: log.action,
                    badgeClass:
                      "bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700",
                    accentClass: "border-l-slate-400",
                    icon: Sparkles,
                  };
                  const Icon = meta.icon;
                  const owner = userLookupMap.get(log.user_id);
                  const wordDelta =
                    typeof log.metadata?.word_delta === "number"
                      ? log.metadata.word_delta
                      : null;
                  const wordCount =
                    typeof log.metadata?.word_count === "number"
                      ? log.metadata.word_count
                      : null;
                  const isDbTrigger = log.action_source === "db_trigger";

                  return (
                    <div
                      key={log.id}
                      className={`p-4 rounded-2xl border border-l-[3px] border-line ${meta.accentClass} flex flex-col md:flex-row md:items-start md:justify-between gap-3 transition-colors hover:border-[#d990a8] ${
                        log.is_old_journal &&
                        (log.action === "edit_open" ||
                          log.action === "edit_save" ||
                          log.action === "delete")
                          ? "bg-amber-50/40 dark:bg-amber-950/20"
                          : "bg-[#fcf9fa]/60"
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div
                          className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${meta.badgeClass}`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide border ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </span>

                            <button
                              type="button"
                              onClick={() => setInspectedUserId(log.user_id)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-white border border-line text-ink hover:border-[#d990a8] cursor-pointer"
                            >
                              <span>{owner?.displayName || "User"}</span>
                              <span
                                className={
                                  owner?.isAdmin
                                    ? "text-[#a55f78]"
                                    : "text-muted"
                                }
                              >
                                {owner?.isAdmin ? "· Admin" : "· Member"}
                              </span>
                            </button>

                            {log.is_old_journal && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/70">
                                <History className="w-3 h-3" />
                                <span>
                                  Old
                                  {typeof log.entry_age_days === "number"
                                    ? ` · ${log.entry_age_days}d`
                                    : ""}
                                </span>
                              </span>
                            )}

                            {isDbTrigger && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800/60">
                                Auto-save / DB
                              </span>
                            )}
                          </div>

                          <div className="text-[14px] font-extrabold text-ink break-words leading-snug">
                            {log.previous_title &&
                            log.previous_title !== log.journal_title ? (
                              <span>
                                <span className="line-through text-muted font-semibold mr-1.5">
                                  {log.previous_title}
                                </span>
                                <span className="text-[#a55f78] mr-1.5">→</span>
                                <span>{log.journal_title}</span>
                              </span>
                            ) : (
                              log.journal_title
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-muted">
                            {owner?.email && (
                              <span className="break-all">{owner.email}</span>
                            )}
                            {log.entry_date && (
                              <span className="tabular-nums">
                                Entry:{" "}
                                <strong className="text-ink">
                                  {log.entry_date}
                                </strong>
                              </span>
                            )}
                            {log.action_source && !isDbTrigger && (
                              <span>
                                Trigger:{" "}
                                <strong className="text-ink">
                                  {log.action_source.replace(/_/g, " ")}
                                </strong>
                              </span>
                            )}
                            {wordDelta !== null && (
                              <span
                                className={`font-bold tabular-nums ${
                                  wordDelta > 0
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : wordDelta < 0
                                      ? "text-red-500 dark:text-red-400"
                                      : "text-muted"
                                }`}
                              >
                                {wordDelta >= 0 ? `+${wordDelta}` : wordDelta}{" "}
                                words
                              </span>
                            )}
                            {wordDelta === null && wordCount !== null && (
                              <span className="tabular-nums">
                                {wordCount} words
                              </span>
                            )}
                            {log.device_name ? (
                              <span className="inline-flex items-center gap-1">
                                {renderDeviceIcon(log.device_type, "w-3 h-3")}
                                <span>{log.device_name}</span>
                              </span>
                            ) : isDbTrigger ? (
                              <span className="inline-flex items-center gap-1">
                                <Database className="w-3 h-3 text-purple-500" />
                                <span>Server / DB Trigger</span>
                              </span>
                            ) : null}
                            {log.ip_address && (
                              <span className="font-mono text-[10.5px] break-all">
                                {log.ip_address}
                              </span>
                            )}
                            {log.location && (
                              <span className="inline-flex items-center gap-1 text-ink font-medium">
                                <MapPin className="w-3 h-3 text-[#a55f78] shrink-0" />
                                <span>{log.location}</span>
                              </span>
                            )}
                            {log.isp && (
                              <span className="text-[10.5px]">{log.isp}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="md:text-right shrink-0 pl-12 md:pl-0 md:min-w-[185px] flex flex-col md:items-end gap-2">
                        <div>
                          <div className="text-[12px] font-extrabold text-ink tabular-nums whitespace-nowrap">
                            {formatRelativeTime(log.created_at, nowMs)} ·{" "}
                            {formatClockTime(log.created_at)}
                          </div>
                          <div className="text-[11px] text-muted tabular-nums flex md:justify-end items-center gap-1 mt-0.5 whitespace-nowrap">
                            <Clock className="w-3 h-3 shrink-0" />
                            <span>{formatFullTimestamp(log.created_at)}</span>
                          </div>
                        </div>
                        {log.journal_id && log.action !== "delete" && (
                          <div className="flex flex-wrap items-center md:justify-end gap-1.5">
                            <a
                              href={buildJournalDeepLink(log.journal_id)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#fff0f3] border border-[#f4c2c2] text-[#a55f78] text-[10.5px] font-bold hover:brightness-95"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>Open</span>
                            </a>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyPrivateJournalLink(log)
                              }
                              title="Copy /login link redirecting to this journal (paste into a Private/Incognito window)"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-line text-ink text-[10.5px] font-bold hover:border-[#d990a8] cursor-pointer"
                            >
                              {copiedKey === `priv-${log.id}` ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-500" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3 text-[#a55f78]" />
                                  <span>Private Link</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {activeTab === "users" && (
        <section className="bg-white border border-line rounded-3xl p-5 sm:p-6 shadow-soft space-y-5">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-extrabold text-ink flex items-center gap-2">
                <Users className="w-4 h-4 text-[#a55f78]" />
                <span>All Accounts — Admin &amp; Member Directory</span>
              </h2>
              <p className="text-[12px] text-muted mt-0.5">
                Every registered user&apos;s live page, devices, IP/location,
                journal activity, security flags, and record counts.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportUsersCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#fcf9fa] border border-line text-ink text-[11.5px] font-bold hover:border-[#d990a8] cursor-pointer self-start"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#a55f78]" />
              <span>Export Users CSV</span>
            </button>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#fcf9fa] border border-line space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-bold">
              <span className="text-ink">
                Account Role Split ({mergedUsers.length} total)
              </span>
              <span className="text-muted tabular-nums">
                <strong className="text-[#a55f78]">{kpis.adminCount}</strong>{" "}
                admin ·{" "}
                <strong className="text-ink">{kpis.nonAdminCount}</strong>{" "}
                member
              </span>
            </div>
            <div className="h-2 rounded-full bg-white border border-line overflow-hidden flex">
              <div
                className="h-full bg-[#ba748c] transition-all"
                style={{
                  width: `${
                    mergedUsers.length > 0
                      ? Math.round((kpis.adminCount / mergedUsers.length) * 100)
                      : 0
                  }%`,
                }}
              />
              <div
                className="h-full bg-sky-400/80 transition-all"
                style={{
                  width: `${
                    mergedUsers.length > 0
                      ? Math.round(
                          (kpis.nonAdminCount / mergedUsers.length) * 100,
                        )
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>

          <div className="flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search by name, email, UUID, or current page..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-line bg-[#fcf9fa] text-[12.5px] text-ink outline-none focus:border-[#d990a8]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl bg-[#fcf9fa] border border-line p-0.5">
                {(["all", "admin", "member"] as AccountScope[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setUserRoleFilter(r)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      userRoleFilter === r
                        ? "bg-white text-[#a55f78] shadow-2xs"
                        : "text-muted hover:text-ink"
                    }`}
                  >
                    {r === "all"
                      ? "All Roles"
                      : r === "admin"
                        ? "Admins"
                        : "Members"}
                  </button>
                ))}
              </div>
              <div className="inline-flex rounded-xl bg-[#fcf9fa] border border-line p-0.5">
                {(["all", "online", "offline"] as UserPresenceFilter[]).map(
                  (p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setUserPresenceFilter(p)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer capitalize ${
                        userPresenceFilter === p
                          ? "bg-white text-[#a55f78] shadow-2xs"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      {p}
                    </button>
                  ),
                )}
              </div>
              <select
                value={userSort}
                onChange={(e) => setUserSort(e.target.value as UserSortKey)}
                aria-label="Sort users"
                className="px-2.5 py-1.5 rounded-xl bg-[#fcf9fa] border border-line text-[11.5px] font-bold text-ink outline-none cursor-pointer"
              >
                <option value="last_active">Sort: Last Active</option>
                <option value="newest">Sort: Newest Signup</option>
                <option value="journals">Sort: Most Journals</option>
                <option value="visits">Sort: Most Visits</option>
              </select>
            </div>
          </div>

          {filteredUsers.length === 0 ? (
            <div className="border border-dashed border-line rounded-2xl p-10 text-center text-muted text-[13px]">
              No users match the selected filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredUsers.map((u) => {
                const activeDevCount = u.devices.filter((d) =>
                  isDeviceActiveNow(d, nowMs),
                ).length;
                const geoBadge = formatGeoSourceBadge(
                  u.latestGeoSource,
                  u.latestAccuracyM,
                );
                return (
                  <div
                    key={u.userId}
                    className="border border-line hover:border-[#d990a8] rounded-2xl p-4 sm:p-5 bg-[#fcf9fa]/55 transition-all flex flex-col justify-between gap-3.5 min-w-0"
                  >
                    <div className="space-y-3 min-w-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="relative w-11 h-11 rounded-2xl bg-[#fff0f3] border border-[#f4c2c2] flex items-center justify-center text-[15px] font-extrabold text-[#a55f78] shrink-0">
                            {u.displayName.slice(0, 1).toUpperCase()}
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white ${
                                u.online ? "bg-emerald-500" : "bg-slate-400"
                              }`}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[14.5px] font-extrabold text-ink truncate">
                                {u.displayName}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase border ${
                                  u.isAdmin
                                    ? "bg-[#fff0f3] text-[#a55f78] border-[#f4c2c2]"
                                    : "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
                                }`}
                              >
                                {u.isAdmin ? "Admin" : "Member"}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase border ${
                                  u.online
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60"
                                    : "bg-slate-50 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
                                }`}
                              >
                                {u.online
                                  ? u.idle
                                    ? "Online · Idle"
                                    : "Online Now"
                                  : "Offline"}
                              </span>
                            </div>
                            <div className="text-[11.5px] text-muted break-all mt-0.5">
                              {u.email}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-muted mt-1">
                              <span className="capitalize">{u.provider}</span>
                              <span>·</span>
                              <span
                                className={
                                  u.emailConfirmedAt
                                    ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                                    : "text-amber-600 dark:text-amber-400 font-semibold"
                                }
                              >
                                {u.emailConfirmedAt ? "Verified" : "Unverified"}
                              </span>
                              <span>·</span>
                              <span>PIN: {u.appLockEnabled ? "On" : "Off"}</span>
                              <span>·</span>
                              <span>
                                Private: {u.privateModeEnabled ? "On" : "Off"}
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setInspectedUserId(u.userId)}
                          className="px-3 py-1.5 rounded-xl bg-[#fff0f3] border border-[#f4c2c2] text-[#a55f78] text-[11.5px] font-bold hover:brightness-95 cursor-pointer shrink-0"
                        >
                          Inspect
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                        <div className="p-2.5 rounded-xl bg-white border border-line/80 min-w-0">
                          <span className="block text-[9.5px] uppercase font-bold text-muted">
                            Journals
                          </span>
                          <span className="text-[15px] font-extrabold text-ink tabular-nums">
                            {u.stats?.journals_count ?? 0}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-white border border-line/80 min-w-0">
                          <span className="block text-[9.5px] uppercase font-bold text-muted">
                            Daily Logs
                          </span>
                          <span className="text-[15px] font-extrabold text-ink tabular-nums">
                            {u.stats?.daily_logs_count ?? 0}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-white border border-line/80 min-w-0">
                          <span className="block text-[9.5px] uppercase font-bold text-muted">
                            Visits / Time
                          </span>
                          <span className="text-[12.5px] font-extrabold text-ink tabular-nums block truncate">
                            {u.activity?.total_visits ?? 0} ·{" "}
                            {formatDuration(u.totalTrackedSeconds)}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-white border border-line/80 min-w-0">
                          <span className="block text-[9.5px] uppercase font-bold text-muted">
                            Devices
                          </span>
                          <span className="text-[12.5px] font-extrabold text-ink tabular-nums block truncate">
                            {activeDevCount}/{u.devices.length} active
                          </span>
                        </div>
                      </div>

                      <div className="text-[11.5px] text-muted flex flex-col gap-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                          <span>
                            Page:{" "}
                            <strong className="text-[#a55f78]">
                              {u.activity?.last_page_name || "—"}
                            </strong>
                          </span>
                          {u.activity?.last_action && (
                            <span className="break-words">
                              Action:{" "}
                              <strong className="text-ink">
                                {u.activity.last_action}
                              </strong>
                            </span>
                          )}
                        </div>
                        {u.latestJournalLog && (
                          <div className="p-2.5 rounded-xl bg-[#fff8fa] border border-[#f4c2c2]/70 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <div className="min-w-0">
                              <span className="font-extrabold text-[#a55f78]">
                                {ACTION_META[u.latestJournalLog.action]?.label ||
                                  u.latestJournalLog.action}
                              </span>
                              <span className="text-ink font-semibold ml-1.5 break-words">
                                {u.latestJournalLog.journal_title}
                              </span>
                              <span className="text-muted ml-1.5 tabular-nums">
                                ({formatRelativeTime(u.latestJournalLog.created_at, nowMs)}{" "}
                                · {formatClockTime(u.latestJournalLog.created_at)})
                              </span>
                            </div>
                            {u.latestJournalLog.journal_id &&
                              u.latestJournalLog.action !== "delete" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    u.latestJournalLog &&
                                    void handleCopyPrivateJournalLink(
                                      u.latestJournalLog,
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-line text-[10px] font-bold text-[#a55f78] hover:border-[#d990a8] cursor-pointer shrink-0"
                                >
                                  <Copy className="w-2.5 h-2.5" />
                                  <span>Private Link</span>
                                </button>
                              )}
                          </div>
                        )}
                        <div className="p-2.5 rounded-xl bg-white border border-line/80 min-w-0 flex flex-col gap-1">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-muted">
                              <MapPin className="w-3 h-3 text-[#a55f78]" />
                              <span>Location &amp; Network</span>
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold border ${geoBadge.className}`}
                            >
                              {geoBadge.label}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-ink text-[11.5px] break-words">
                              {u.latestLocation ||
                                u.latestTimezone ||
                                "Awaiting next sync"}
                            </span>
                            {typeof u.latestLat === "number" &&
                              typeof u.latestLon === "number" && (
                                <a
                                  href={`https://www.openstreetmap.org/?mlat=${u.latestLat}&mlon=${u.latestLon}#map=15/${u.latestLat}/${u.latestLon}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#a55f78] hover:underline shrink-0"
                                >
                                  <span>Map</span>
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              )}
                          </div>
                          {(u.latestIp || u.latestIsp) && (
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10.5px] text-muted">
                              {u.latestIp && (
                                <span className="font-mono text-ink break-all">
                                  {u.latestIp}
                                </span>
                              )}
                              {u.latestIsp && (
                                <span className="break-words">{u.latestIsp}</span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-line/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-[10.5px] text-muted tabular-nums">
                      <span>Joined: {formatFullTimestamp(u.createdAt)}</span>
                      <span className="text-ink font-semibold">
                        Last seen:{" "}
                        {u.lastSeenIso
                          ? `${formatRelativeTime(u.lastSeenIso, nowMs)} · ${formatFullTimestamp(u.lastSeenIso)}`
                          : "never"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === "devices" && (
        <div className="space-y-5">
          <div className="bg-white border border-line rounded-3xl p-5 sm:p-6 shadow-soft space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14.5px] font-extrabold text-ink flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#a55f78]" />
                    <span>This Device&apos;s Network &amp; Location</span>
                  </span>
                  {(() => {
                    const badge = formatGeoSourceBadge(
                      currentDeviceSession?.geo_source,
                      currentDeviceSession?.accuracy_m,
                    );
                    return (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    );
                  })()}
                </div>
                <p className="text-[11.5px] text-muted leading-relaxed">
                  Public IP and city/ISP are resolved automatically (even on
                  localhost <code>::1</code>). Click{" "}
                  <strong>Capture Precise GPS</strong> for street-level
                  accuracy.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {typeof currentDeviceSession?.latitude === "number" &&
                  typeof currentDeviceSession?.longitude === "number" && (
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${currentDeviceSession.latitude}&mlon=${currentDeviceSession.longitude}#map=15/${currentDeviceSession.latitude}/${currentDeviceSession.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#fcf9fa] border border-line text-[12px] font-bold text-ink hover:border-[#d990a8]"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[#a55f78]" />
                      <span>Open Map</span>
                    </a>
                  )}
                <button
                  type="button"
                  disabled={capturingGps}
                  onClick={handleCapturePreciseGps}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#a55f78] text-white text-[12px] font-bold hover:brightness-95 cursor-pointer disabled:opacity-60"
                >
                  <Crosshair
                    className={`w-3.5 h-3.5 ${capturingGps ? "animate-spin" : ""}`}
                  />
                  <span>
                    {capturingGps ? "Getting GPS..." : "Capture Precise GPS"}
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-[12px]">
              <div className="p-3 rounded-2xl bg-[#fcf9fa] border border-line min-w-0">
                <span className="block text-[9.5px] font-extrabold uppercase tracking-wider text-muted mb-1">
                  Public IP
                </span>
                <div className="font-mono font-bold text-ink break-all leading-snug">
                  {currentDeviceSession?.ip_address || "Resolving..."}
                </div>
                {currentDeviceSession?.raw_ip &&
                  currentDeviceSession.raw_ip !==
                    currentDeviceSession.ip_address && (
                    <span className="block text-[10px] text-muted mt-0.5 break-all">
                      Local socket: {currentDeviceSession.raw_ip}
                    </span>
                  )}
              </div>
              <div className="p-3 rounded-2xl bg-[#fcf9fa] border border-line min-w-0">
                <span className="block text-[9.5px] font-extrabold uppercase tracking-wider text-muted mb-1">
                  Location
                </span>
                <div className="font-bold text-ink break-words leading-snug">
                  {currentDeviceSession?.location || "Not resolved yet"}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-[#fcf9fa] border border-line min-w-0">
                <span className="block text-[9.5px] font-extrabold uppercase tracking-wider text-muted mb-1">
                  ISP / Network
                </span>
                <div className="font-bold text-ink break-words leading-snug">
                  {currentDeviceSession?.isp || "—"}
                </div>
                {currentDeviceSession?.asn && (
                  <span className="block text-[10px] text-muted mt-0.5">
                    {currentDeviceSession.asn}
                  </span>
                )}
              </div>
              <div className="p-3 rounded-2xl bg-[#fcf9fa] border border-line min-w-0">
                <span className="block text-[9.5px] font-extrabold uppercase tracking-wider text-muted mb-1">
                  Timezone &amp; Screen
                </span>
                <div className="font-bold text-ink break-words leading-snug">
                  {currentDeviceSession?.timezone || "—"}
                </div>
                <span className="block text-[10px] text-muted mt-0.5 tabular-nums">
                  {currentDeviceSession?.screen_resolution || "—"}
                </span>
              </div>
            </div>
          </div>

          <section className="bg-white border border-line rounded-3xl p-5 sm:p-6 shadow-soft space-y-4">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-extrabold text-ink flex items-center gap-2">
                  <Laptop className="w-4 h-4 text-[#a55f78]" />
                  <span>Logged-In Devices (All Accounts)</span>
                </h2>
                <p className="text-[12px] text-muted mt-0.5">
                  Cleanly wrapped IPv4/IPv6 addresses, location, ISP,
                  coordinates, current page, and remote sign-out controls.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={deviceSearch}
                    onChange={(e) => setDeviceSearch(e.target.value)}
                    placeholder="Filter IP, city, ISP, user..."
                    className="pl-8 pr-3 py-1.5 rounded-xl border border-line bg-[#fcf9fa] text-[12px] text-ink outline-none focus:border-[#d990a8] w-52"
                  />
                </div>
                <div className="inline-flex rounded-xl bg-[#fcf9fa] border border-line p-0.5">
                  {(["all", "admin", "member"] as AccountScope[]).map(
                    (scope) => (
                      <button
                        key={scope}
                        type="button"
                        onClick={() => setDeviceScope(scope)}
                        className={`px-3 py-1 rounded-lg text-[11.5px] font-bold cursor-pointer ${
                          deviceScope === scope
                            ? "bg-white text-[#a55f78] shadow-2xs"
                            : "text-muted hover:text-ink"
                        }`}
                      >
                        {scope === "all"
                          ? "All Users"
                          : scope === "admin"
                            ? "Admins"
                            : "Members"}
                      </button>
                    ),
                  )}
                </div>
              </div>
            </div>

            {scopedDeviceSessions.length === 0 ? (
              <div className="border border-dashed border-line rounded-2xl p-10 text-center text-muted text-[13px]">
                No device sessions match the current filter.
              </div>
            ) : (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {scopedDeviceSessions.map((d) => {
                  const isThisDevice =
                    d.user_id === adminAccount.id &&
                    Boolean(currentDeviceId) &&
                    d.device_id === currentDeviceId;
                  const activeNow = isDeviceActiveNow(d, nowMs);
                  const deviceIdle = isDeviceIdle(d, nowMs);
                  const revoked = Boolean(d.revoked_at);
                  const owner = userLookupMap.get(d.user_id);
                  const geoBadge = formatGeoSourceBadge(
                    d.geo_source,
                    d.accuracy_m,
                  );

                  return (
                    <div
                      key={d.id}
                      className={`border rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 min-w-0 ${
                        isThisDevice
                          ? "bg-[#fff8fa] border-[#d990a8]"
                          : revoked
                            ? "bg-slate-50/70 border-slate-200"
                            : "bg-[#fcf9fa]/55 border-line"
                      }`}
                    >
                      <div className="space-y-3.5 min-w-0">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <div className="w-10 h-10 rounded-xl bg-white border border-line flex items-center justify-center text-[#a55f78] shrink-0">
                              {renderDeviceIcon(d.device_type, "w-5 h-5")}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-[14px] font-extrabold text-ink break-words leading-snug">
                                {d.device_name}
                              </div>
                              <div className="text-[11px] text-muted break-words mt-0.5">
                                {d.os}
                                {d.os_version ? ` ${d.os_version}` : ""} ·{" "}
                                {d.browser}
                                {d.browser_version
                                  ? ` ${d.browser_version}`
                                  : ""}
                                {d.is_pwa ? " · PWA" : ""}
                              </div>
                              {owner && (
                                <button
                                  type="button"
                                  onClick={() => setInspectedUserId(owner.userId)}
                                  className="text-[11px] font-bold text-[#a55f78] hover:underline break-all mt-1 cursor-pointer text-left"
                                >
                                  {owner.displayName} ({owner.email})
                                  {owner.isAdmin ? " · Admin" : " · Member"}
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap sm:flex-col items-start sm:items-end gap-1 shrink-0">
                            {isThisDevice && (
                              <span className="px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase bg-[#a55f78] text-white">
                                This device
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase border ${
                                revoked
                                  ? "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800/60"
                                  : activeNow
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60"
                                    : d.last_event === "sign_out"
                                      ? "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
                                      : "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60"
                              }`}
                            >
                              {revoked
                                ? "Revoked"
                                : activeNow
                                  ? deviceIdle
                                    ? "Online · Idle"
                                    : "Active now"
                                  : d.last_event === "sign_out"
                                    ? "Signed out"
                                    : "Offline"}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold border ${geoBadge.className}`}
                            >
                              {geoBadge.label}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11.5px] text-muted bg-white border border-line/80 rounded-2xl p-3.5">
                          <div className="min-w-0 sm:col-span-2 pb-2.5 border-b border-line/60 flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="flex items-center gap-1.5 text-[9.5px] font-extrabold uppercase tracking-wider text-muted mb-0.5">
                                <span>Public IP Address</span>
                                {d.ip_version && (
                                  <span className="px-1.5 py-0 rounded bg-[#fcf9fa] border border-line text-[9px] text-ink">
                                    {d.ip_version}
                                  </span>
                                )}
                              </span>
                              <span className="font-mono font-bold text-[12px] text-ink break-all block leading-snug">
                                {d.ip_address || "Unknown IP"}
                              </span>
                              {d.raw_ip && d.raw_ip !== d.ip_address && (
                                <span className="block text-[10px] text-muted mt-0.5 break-all">
                                  Local socket: {d.raw_ip}
                                </span>
                              )}
                            </div>
                            {d.ip_address && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCopyText(
                                    `ip-${d.id}`,
                                    d.ip_address || "",
                                  )
                                }
                                title="Copy IP address"
                                className="p-1.5 rounded-lg bg-[#fcf9fa] border border-line text-muted hover:text-[#a55f78] cursor-pointer shrink-0"
                              >
                                {copiedKey === `ip-${d.id}` ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>

                          <div className="min-w-0">
                            <span className="block text-[9.5px] font-extrabold uppercase tracking-wider text-muted mb-0.5">
                              Location
                            </span>
                            <span className="font-semibold text-ink break-words block leading-snug">
                              {d.location || "Unavailable"}
                            </span>
                            {d.postal && (
                              <span className="block text-[10px] text-muted mt-0.5">
                                Postal: {d.postal}
                              </span>
                            )}
                          </div>

                          <div className="min-w-0">
                            <span className="block text-[9.5px] font-extrabold uppercase tracking-wider text-muted mb-0.5">
                              ISP / Network
                            </span>
                            <span className="font-semibold text-ink break-words block leading-snug">
                              {d.isp || "—"}
                            </span>
                            {d.asn && (
                              <span className="block text-[10px] text-muted mt-0.5">
                                {d.asn}
                              </span>
                            )}
                          </div>

                          <div className="min-w-0">
                            <span className="block text-[9.5px] font-extrabold uppercase tracking-wider text-muted mb-0.5">
                              Coordinates
                            </span>
                            {typeof d.latitude === "number" &&
                            typeof d.longitude === "number" ? (
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <a
                                  href={`https://www.openstreetmap.org/?mlat=${d.latitude}&mlon=${d.longitude}#map=15/${d.latitude}/${d.longitude}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-mono font-semibold text-[#a55f78] hover:underline break-all"
                                >
                                  <span>
                                    {d.latitude.toFixed(4)},{" "}
                                    {d.longitude.toFixed(4)}
                                  </span>
                                  <ExternalLink className="w-3 h-3 shrink-0" />
                                </a>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCopyText(
                                      `coord-${d.id}`,
                                      `${d.latitude}, ${d.longitude}`,
                                    )
                                  }
                                  title="Copy coordinates"
                                  className="p-0.5 rounded text-muted hover:text-[#a55f78] cursor-pointer"
                                >
                                  {copiedKey === `coord-${d.id}` ? (
                                    <Check className="w-3 h-3 text-emerald-500" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                </button>
                              </div>
                            ) : (
                              <span className="font-semibold text-ink">—</span>
                            )}
                          </div>

                          <div className="min-w-0">
                            <span className="block text-[9.5px] font-extrabold uppercase tracking-wider text-muted mb-0.5">
                              Current Page
                            </span>
                            <span className="font-semibold text-[#a55f78] break-words block leading-snug">
                              {d.current_page_name || "Dashboard"}
                            </span>
                            <span className="block text-[10px] font-mono text-muted break-all">
                              {d.current_page_path || "/"}
                            </span>
                          </div>

                          <div className="min-w-0 sm:col-span-2 pt-2 border-t border-line/60 flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
                            <span className="text-muted">
                              Screen:{" "}
                              <strong className="text-ink tabular-nums">
                                {d.screen_resolution || "—"}
                              </strong>
                            </span>
                            <span className="text-muted break-words">
                              Timezone:{" "}
                              <strong className="text-ink">
                                {d.timezone || "—"}
                              </strong>
                            </span>
                            <span className="text-muted">
                              Language:{" "}
                              <strong className="text-ink">
                                {d.language || "—"}
                              </strong>
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10.5px] text-muted tabular-nums">
                        <span className="leading-snug">
                          Last seen:{" "}
                          <strong className="text-ink">
                            {formatRelativeTime(d.last_seen_at, nowMs)}
                          </strong>{" "}
                          · {formatFullTimestamp(d.last_seen_at)} · Login:{" "}
                          {formatFullTimestamp(d.last_login_at)} ·{" "}
                          {d.login_count}x
                        </span>

                        {!isThisDevice && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {!revoked && (
                              <button
                                type="button"
                                disabled={revokingSessionId === d.id}
                                onClick={() => void handleRevokeDevice(d, false)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-red-600 dark:text-red-300 text-[11px] font-bold hover:bg-red-100 cursor-pointer disabled:opacity-50"
                              >
                                <LogOut className="w-3 h-3" />
                                <span>Sign out</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={revokingSessionId === d.id}
                              onClick={() => void handleRevokeDevice(d, true)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-line text-muted hover:text-red-600 hover:border-red-200 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Remove</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="bg-white border border-line rounded-3xl p-5 sm:p-6 shadow-soft space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-extrabold text-ink flex items-center gap-2">
                  <History className="w-4 h-4 text-[#a55f78]" />
                  <span>Recent Account Login Activity</span>
                </h2>
                <p className="text-[12px] text-muted mt-0.5">
                  Chronological ledger of sign-ins, new devices, GPS captures,
                  sign-outs, and revocations across all accounts.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleClearLogs("login")}
                disabled={loginEvents.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50/70 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-red-600 dark:text-red-300 text-[11.5px] font-bold hover:bg-red-50 disabled:opacity-40 cursor-pointer shrink-0 self-start"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear History</span>
              </button>
            </div>

            {scopedLoginEvents.length === 0 ? (
              <div className="border border-dashed border-line rounded-2xl p-8 text-center text-muted text-[13px]">
                No login events recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto border border-line rounded-2xl">
                <table className="w-full min-w-[780px] text-left text-[12px]">
                  <thead className="bg-[#fcf9fa] border-b border-line text-[10.5px] uppercase tracking-wider text-muted font-extrabold">
                    <tr>
                      <th className="px-4 py-3 w-[180px]">Event &amp; Account</th>
                      <th className="px-4 py-3 w-[210px]">Device &amp; Browser</th>
                      <th className="px-4 py-3 w-[240px]">IP, Location &amp; ISP</th>
                      <th className="px-4 py-3 w-[130px]">Route / Method</th>
                      <th className="px-4 py-3 w-[170px] text-right">Date &amp; Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/70">
                    {scopedLoginEvents.map((ev) => {
                      const meta = LOGIN_EVENT_META[ev.event_type] || {
                        label: ev.event_type.replace(/_/g, " "),
                        badgeClass:
                          "bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
                      };
                      const owner = userLookupMap.get(ev.user_id);

                      return (
                        <tr
                          key={ev.id}
                          className="hover:bg-[#fcf9fa]/80 align-top"
                        >
                          <td className="px-4 py-3">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border whitespace-nowrap ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </span>
                            {owner && (
                              <div className="text-[11px] text-muted mt-1 font-semibold break-words">
                                {owner.displayName}{" "}
                                {owner.isAdmin ? "· Admin" : "· Member"}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-start gap-2 font-bold text-ink">
                              {renderDeviceIcon(
                                ev.device_type,
                                "w-3.5 h-3.5 text-[#a55f78] shrink-0 mt-0.5",
                              )}
                              <span className="break-words leading-snug">
                                {ev.device_name || "Unknown Device"}
                              </span>
                            </div>
                            <div className="text-[10.5px] text-muted mt-0.5 break-words pl-5">
                              {ev.os || "—"} · {ev.browser || "—"}
                              {ev.screen_resolution
                                ? ` · ${ev.screen_resolution}`
                                : ""}
                              {ev.is_pwa ? " · PWA" : ""}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-mono text-[11px] font-bold text-ink break-all leading-snug">
                              {ev.ip_address || "Unknown IP"}
                            </div>
                            <div className="text-[10.5px] text-muted mt-0.5 break-words">
                              {ev.location || ev.timezone || "—"}
                              {ev.isp ? ` · ${ev.isp}` : ""}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-[11.5px] text-muted">
                            <div className="font-mono font-semibold text-ink break-all">
                              {ev.route || "/"}
                            </div>
                            <div className="text-[10.5px] mt-0.5 break-words">
                              {ev.auth_method || "session"}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
                            <div className="font-bold text-ink">
                              {formatRelativeTime(ev.created_at, nowMs)} ·{" "}
                              {formatClockTime(ev.created_at)}
                            </div>
                            <div className="text-[10.5px] text-muted mt-0.5">
                              {formatFullTimestamp(ev.created_at)}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === "account" && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white border border-line rounded-3xl p-5 sm:p-6 shadow-soft space-y-5 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-13 h-13 rounded-2xl bg-[#fff0f3] border border-[#f4c2c2] flex items-center justify-center text-[20px] font-extrabold text-[#a55f78] shrink-0">
                  {adminAccount.displayName.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h2 className="text-[18px] font-extrabold text-ink truncate">
                    {adminAccount.displayName}
                  </h2>
                  <p className="text-[12.5px] text-muted break-all">
                    {adminAccount.email}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#fff0f3] border border-[#f4c2c2] text-[#a55f78] text-[10.5px] font-extrabold uppercase tracking-wider shrink-0">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Admin</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
              <div className="bg-[#fcf9fa] border border-line rounded-2xl p-3.5 min-w-0">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted block mb-1">
                  User ID
                </span>
                <div className="flex items-center justify-between gap-2">
                  <code className="font-mono text-[11px] text-ink break-all">
                    {adminAccount.id}
                  </code>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyText("admin-id", adminAccount.id)
                    }
                    className="p-1.5 rounded-lg bg-white border border-line text-muted hover:text-[#a55f78] cursor-pointer shrink-0"
                    title="Copy User ID"
                  >
                    {copiedKey === "admin-id" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="bg-[#fcf9fa] border border-line rounded-2xl p-3.5 min-w-0">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted block mb-1">
                  Auth Provider &amp; Status
                </span>
                <div className="font-bold text-ink flex flex-wrap items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-[#a55f78]" />
                  <span className="capitalize">{adminAccount.provider}</span>
                  <span className="text-muted">·</span>
                  <span
                    className={
                      adminAccount.emailConfirmedAt
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-amber-600 dark:text-amber-400"
                    }
                  >
                    {adminAccount.emailConfirmedAt ? "Verified" : "Unverified"}
                  </span>
                </div>
              </div>

              <div className="bg-[#fcf9fa] border border-line rounded-2xl p-3.5 min-w-0">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted block mb-1">
                  Account Created
                </span>
                <div className="font-bold text-ink tabular-nums">
                  {formatFullTimestamp(adminAccount.createdAt)}
                </div>
              </div>

              <div className="bg-[#fcf9fa] border border-line rounded-2xl p-3.5 min-w-0">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted block mb-1">
                  Last Sign-In
                </span>
                <div className="font-bold text-ink tabular-nums">
                  {formatFullTimestamp(adminAccount.lastSignInAt)}
                </div>
              </div>

              <div className="bg-[#fcf9fa] border border-line rounded-2xl p-3.5 min-w-0">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted block mb-1">
                  Security Settings
                </span>
                <div className="flex flex-wrap items-center gap-2 font-bold text-ink">
                  <span className="inline-flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5 text-[#a55f78]" />
                    PIN Lock: {adminAccount.appLockEnabled ? "On" : "Off"}
                  </span>
                  <span className="text-muted">·</span>
                  <span>
                    Private Mode:{" "}
                    {adminAccount.privateModeEnabled ? "On" : "Off"}
                  </span>
                </div>
              </div>

              <div className="bg-[#fcf9fa] border border-line rounded-2xl p-3.5 min-w-0">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted block mb-1">
                  Cycle Defaults
                </span>
                <div className="font-bold text-ink tabular-nums">
                  Cycle: {adminAccount.cycleLength ?? "—"}d · Period:{" "}
                  {adminAccount.periodLength ?? "—"}d
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-line rounded-3xl p-5 sm:p-6 shadow-soft space-y-4 min-w-0">
            <h3 className="text-[15.5px] font-extrabold text-ink flex items-center gap-2">
              <Database className="w-4 h-4 text-[#a55f78]" />
              <span>Database &amp; Realtime Health</span>
            </h3>
            <div className="space-y-2">
              {health.map((item) => (
                <div
                  key={item.name}
                  className={`p-3 rounded-2xl border flex items-center justify-between gap-2 text-[11.5px] min-w-0 ${
                    item.ok
                      ? "bg-emerald-50/50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/35 dark:border-emerald-800/60 dark:text-emerald-200"
                      : "bg-red-50/60 border-red-200 text-red-800 dark:bg-red-950/35 dark:border-red-800/60 dark:text-red-200"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-mono font-bold truncate">
                      {item.name}
                    </div>
                    {!item.ok && (
                      <div className="text-[10.5px] break-words mt-0.5">
                        {item.code ? `[${item.code}] ` : ""}
                        {item.message}
                      </div>
                    )}
                  </div>
                  <span className="font-extrabold uppercase text-[10px] shrink-0">
                    {item.ok ? "OK" : "Error"}
                  </span>
                </div>
              ))}
            </div>
            <div className="text-[11px] text-muted leading-relaxed pt-1 flex flex-wrap items-center justify-between gap-2">
              <span>
                Last snapshot:{" "}
                <strong className="text-ink tabular-nums">
                  {formatFullTimestamp(lastSyncedAt)}
                </strong>
              </span>
              <span>
                Partner notes:{" "}
                <strong className="text-ink tabular-nums">
                  {adminAccount.totalNotes}
                </strong>{" "}
                · Live events:{" "}
                <strong className="text-[#a55f78] tabular-nums">
                  {liveEventsReceived}
                </strong>
              </span>
            </div>
          </div>
        </section>
      )}

      {inspectedUser && (
        <div className="fixed inset-0 z-[100] flex justify-end">
          <div
            onClick={() => setInspectedUserId(null)}
            className="absolute inset-0 bg-black/45 backdrop-blur-xs"
          />
          <aside className="relative w-full max-w-2xl bg-white h-full overflow-y-auto shadow-2xl border-l border-line p-5 sm:p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-line">
              <div className="flex items-start gap-3 min-w-0">
                <div className="relative w-12 h-12 rounded-2xl bg-[#fff0f3] border border-[#f4c2c2] flex items-center justify-center text-[18px] font-extrabold text-[#a55f78] shrink-0">
                  {inspectedUser.displayName.slice(0, 1).toUpperCase()}
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white ${
                      inspectedUser.online ? "bg-emerald-500" : "bg-slate-400"
                    }`}
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[18px] font-extrabold text-ink truncate">
                      {inspectedUser.displayName}
                    </h2>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase border ${
                        inspectedUser.isAdmin
                          ? "bg-[#fff0f3] text-[#a55f78] border-[#f4c2c2]"
                          : "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
                      }`}
                    >
                      {inspectedUser.isAdmin ? "Admin" : "Member"}
                    </span>
                  </div>
                  <p className="text-[12.5px] text-muted break-all">
                    {inspectedUser.email}
                  </p>
                  <div className="flex items-center gap-2 mt-1">
                    <code className="text-[10.5px] font-mono text-muted break-all">
                      {inspectedUser.userId}
                    </code>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyText("inspected-id", inspectedUser.userId)
                      }
                      className="text-muted hover:text-[#a55f78] cursor-pointer shrink-0"
                      title="Copy UUID"
                    >
                      {copiedKey === "inspected-id" ? (
                        <Check className="w-3 h-3 text-emerald-500" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectedUserId(null)}
                className="p-2 rounded-xl bg-[#fcf9fa] border border-line text-muted hover:text-ink cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11.5px]">
              <div className="p-3 rounded-2xl bg-[#fcf9fa] border border-line min-w-0">
                <span className="text-[9.5px] uppercase font-extrabold text-muted block mb-0.5">
                  Provider / Verified
                </span>
                <span className="font-bold text-ink capitalize">
                  {inspectedUser.provider} ·{" "}
                  {inspectedUser.emailConfirmedAt ? "Verified" : "Unverified"}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-[#fcf9fa] border border-line min-w-0">
                <span className="text-[9.5px] uppercase font-extrabold text-muted block mb-0.5">
                  Security Flags
                </span>
                <span className="font-bold text-ink">
                  PIN: {inspectedUser.appLockEnabled ? "On" : "Off"} · Private:{" "}
                  {inspectedUser.privateModeEnabled ? "On" : "Off"}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-[#fcf9fa] border border-line min-w-0">
                <span className="text-[9.5px] uppercase font-extrabold text-muted block mb-0.5">
                  Cycle Settings
                </span>
                <span className="font-bold text-ink tabular-nums">
                  {inspectedUser.cycleLength ?? "—"}d /{" "}
                  {inspectedUser.periodLength ?? "—"}d /{" "}
                  {inspectedUser.lutealPhaseLength ?? "—"}d
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-[#fcf9fa] border border-line min-w-0">
                <span className="text-[9.5px] uppercase font-extrabold text-muted block mb-0.5">
                  Registered
                </span>
                <span className="font-bold text-ink tabular-nums">
                  {formatFullTimestamp(inspectedUser.createdAt)}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-[#fcf9fa] border border-line min-w-0">
                <span className="text-[9.5px] uppercase font-extrabold text-muted block mb-0.5">
                  Last Sign-In
                </span>
                <span className="font-bold text-ink tabular-nums">
                  {formatFullTimestamp(inspectedUser.lastSignInAt)}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-[#fcf9fa] border border-line min-w-0">
                <span className="text-[9.5px] uppercase font-extrabold text-muted block mb-0.5">
                  Live Page
                </span>
                <span className="font-bold text-[#a55f78] break-words">
                  {inspectedUser.activity?.last_page_name || "—"}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-[#fcf9fa] border border-line min-w-0 sm:col-span-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[9.5px] uppercase font-extrabold text-muted block mb-0.5">
                    Last Seen &amp; Location
                  </span>
                  <div className="font-bold text-ink tabular-nums">
                    {inspectedUser.lastSeenIso
                      ? `${formatRelativeTime(inspectedUser.lastSeenIso, nowMs)} · ${formatFullTimestamp(inspectedUser.lastSeenIso)}`
                      : "Never seen"}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-muted mt-0.5">
                    <span className="inline-flex items-center gap-1 text-ink font-semibold">
                      <MapPin className="w-3 h-3 text-[#a55f78] shrink-0" />
                      <span>
                        {inspectedUser.latestLocation ||
                          inspectedUser.latestTimezone ||
                          "Awaiting next sync"}
                      </span>
                    </span>
                    {inspectedUser.latestIp && (
                      <span className="font-mono break-all">
                        {inspectedUser.latestIp}
                      </span>
                    )}
                    {inspectedUser.latestIsp && (
                      <span>{inspectedUser.latestIsp}</span>
                    )}
                  </div>
                </div>
                {typeof inspectedUser.latestLat === "number" &&
                  typeof inspectedUser.latestLon === "number" && (
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${inspectedUser.latestLat}&mlon=${inspectedUser.latestLon}#map=15/${inspectedUser.latestLat}/${inspectedUser.latestLon}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-line text-[11px] font-bold text-[#a55f78] hover:border-[#d990a8] shrink-0 self-start sm:self-center"
                    >
                      <span>Open Map</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
              </div>
            </div>

            <div>
              <h3 className="text-[11.5px] font-extrabold uppercase tracking-wider text-muted mb-2.5">
                Account Record Counts
              </h3>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 text-[11px]">
                {[
                  ["Journals", inspectedUser.stats?.journals_count ?? 0],
                  ["Daily Logs", inspectedUser.stats?.daily_logs_count ?? 0],
                  ["Episodes", inspectedUser.stats?.period_episodes_count ?? 0],
                  ["Moods", inspectedUser.stats?.mood_entries_count ?? 0],
                  ["Symptoms", inspectedUser.stats?.symptom_entries_count ?? 0],
                  [
                    "Activities",
                    inspectedUser.stats?.activity_entries_count ?? 0,
                  ],
                  ["Cravings", inspectedUser.stats?.craving_entries_count ?? 0],
                  ["Wellness", inspectedUser.stats?.wellness_entries_count ?? 0],
                  ["Intimacy", inspectedUser.stats?.intimacy_entries_count ?? 0],
                  [
                    "Partner Notes",
                    inspectedUser.stats?.partner_notes_count ?? 0,
                  ],
                  ["Reminders", inspectedUser.stats?.reminders_count ?? 0],
                  ["Pomodoro", inspectedUser.stats?.pomodoro_tasks_count ?? 0],
                ].map(([label, val]) => (
                  <div
                    key={String(label)}
                    className="p-2.5 rounded-xl bg-[#fcf9fa] border border-line"
                  >
                    <div className="text-[9.5px] uppercase font-bold text-muted">
                      {label}
                    </div>
                    <div className="text-[16px] font-extrabold text-ink tabular-nums">
                      {val}
                    </div>
                  </div>
                ))}
              </div>
              {inspectedUser.stats?.latest_journal_date && (
                <p className="text-[11px] text-muted mt-2">
                  Latest journal date:{" "}
                  <strong className="text-ink">
                    {inspectedUser.stats.latest_journal_date}
                  </strong>
                  {inspectedUser.stats.latest_journal_updated_at && (
                    <>
                      {" "}
                      · updated{" "}
                      {formatFullTimestamp(
                        inspectedUser.stats.latest_journal_updated_at,
                      )}
                    </>
                  )}
                </p>
              )}
            </div>

            <div>
              <h3 className="text-[11.5px] font-extrabold uppercase tracking-wider text-muted mb-2.5">
                Recent Journal Activity ({inspectedUserJournalLogs.length})
              </h3>
              {inspectedUserJournalLogs.length === 0 ? (
                <p className="text-[12px] text-muted">
                  No journal events recorded for this account yet.
                </p>
              ) : (
                <div className="divide-y divide-line/60 border border-line rounded-2xl overflow-hidden text-[11px]">
                  {inspectedUserJournalLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-3 flex items-start justify-between gap-2 bg-[#fcf9fa]/60"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-ink break-words">
                          {log.journal_title}
                        </div>
                        <div className="text-muted mt-0.5">
                          {ACTION_META[log.action]?.label || log.action}
                          {log.is_old_journal
                            ? ` · Old (${log.entry_age_days ?? "?"}d)`
                            : ""}
                        </div>
                      </div>
                      <div className="text-muted shrink-0 tabular-nums whitespace-nowrap text-right flex flex-col items-end gap-1.5">
                        <div>
                          <div className="font-bold text-ink">
                            {formatRelativeTime(log.created_at, nowMs)} ·{" "}
                            {formatClockTime(log.created_at)}
                          </div>
                          <div className="text-[10px]">
                            {formatFullTimestamp(log.created_at)}
                          </div>
                        </div>
                        {log.journal_id && log.action !== "delete" && (
                          <div className="flex items-center gap-1">
                            <a
                              href={buildJournalDeepLink(log.journal_id)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#fff0f3] border border-[#f4c2c2] text-[#a55f78] text-[10px] font-bold hover:brightness-95"
                            >
                              <ExternalLink className="w-2.5 h-2.5" />
                              <span>Open</span>
                            </a>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyPrivateJournalLink(log)
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-line text-ink text-[10px] font-bold hover:border-[#d990a8] cursor-pointer"
                            >
                              <Copy className="w-2.5 h-2.5 text-[#a55f78]" />
                              <span>Private Link</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-[11.5px] font-extrabold uppercase tracking-wider text-muted mb-2.5">
                Page Time Breakdown (
                {formatDuration(inspectedUser.totalTrackedSeconds)} ·{" "}
                {inspectedUser.activity?.total_visits ?? 0} visits)
              </h3>
              {(() => {
                const entries = Object.entries(
                  inspectedUser.activity?.page_times_seconds || {},
                ).sort((a, b) => b[1] - a[1]);
                const maxSec = Math.max(1, ...entries.map(([, s]) => s));
                if (entries.length === 0) {
                  return (
                    <p className="text-[12px] text-muted">
                      No page time recorded yet.
                    </p>
                  );
                }
                return (
                  <div className="space-y-2">
                    {entries.map(([page, secs]) => (
                      <div key={page} className="space-y-1">
                        <div className="flex justify-between text-[11.5px] font-bold">
                          <span className="text-ink">{page}</span>
                          <span className="text-[#a55f78] tabular-nums">
                            {formatDuration(secs)}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#fcf9fa] border border-line/70 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#d990a8] to-[#a55f78]"
                            style={{
                              width: `${Math.max(3, Math.round((secs / maxSec) * 100))}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>

            <div>
              <h3 className="text-[11.5px] font-extrabold uppercase tracking-wider text-muted mb-2.5">
                Devices ({inspectedUser.devices.length})
              </h3>
              {inspectedUser.devices.length === 0 ? (
                <p className="text-[12px] text-muted">
                  No devices recorded yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {inspectedUser.devices.map((d) => {
                    const isThis =
                      d.user_id === adminAccount.id &&
                      d.device_id === currentDeviceId;
                    return (
                      <div
                        key={d.id}
                        className="p-3 rounded-2xl border border-line bg-[#fcf9fa]/60 space-y-1.5 text-[11.5px]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-bold text-ink flex items-center gap-2 min-w-0">
                            {renderDeviceIcon(
                              d.device_type,
                              "w-4 h-4 text-[#a55f78] shrink-0",
                            )}
                            <span className="break-words">{d.device_name}</span>
                            {isThis && (
                              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-[#a55f78] text-white shrink-0">
                                This
                              </span>
                            )}
                          </div>
                          {!isThis && !d.revoked_at && (
                            <button
                              type="button"
                              onClick={() => void handleRevokeDevice(d, false)}
                              className="text-[10.5px] font-bold text-red-500 hover:underline cursor-pointer shrink-0"
                            >
                              Sign out
                            </button>
                          )}
                        </div>
                        <div className="text-muted text-[11px] break-all font-mono">
                          {d.ip_address || "Unknown IP"}
                        </div>
                        <div className="text-muted text-[11px] break-words">
                          {d.location || "Unavailable"}
                          {d.isp ? ` · ${d.isp}` : ""}
                        </div>
                        <div className="text-[10.5px] text-muted tabular-nums">
                          Page: {d.current_page_name || "/"} · Last seen:{" "}
                          <strong className="text-ink">
                            {formatRelativeTime(d.last_seen_at, nowMs)}
                          </strong>{" "}
                          · {formatFullTimestamp(d.last_seen_at)} ·{" "}
                          {d.login_count} logins
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-[11.5px] font-extrabold uppercase tracking-wider text-muted mb-2.5">
                Recent Login History ({inspectedUser.loginEvents.length})
              </h3>
              {inspectedUser.loginEvents.length === 0 ? (
                <p className="text-[12px] text-muted">
                  No login events recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-line/60 border border-line rounded-2xl overflow-hidden text-[11px]">
                  {inspectedUser.loginEvents.slice(0, 15).map((ev) => (
                    <div
                      key={ev.id}
                      className="p-3 flex items-start justify-between gap-2 bg-[#fcf9fa]/60"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-ink">
                          {LOGIN_EVENT_META[ev.event_type]?.label ||
                            ev.event_type}
                        </span>
                        <div className="text-muted break-words mt-0.5">
                          {ev.device_name}
                        </div>
                        <div className="text-muted font-mono break-all mt-0.5">
                          {ev.ip_address || "—"}
                        </div>
                        {ev.location && (
                          <div className="text-muted break-words">
                            {ev.location}
                          </div>
                        )}
                      </div>
                      <div className="text-muted shrink-0 tabular-nums whitespace-nowrap text-right">
                        <div className="font-bold text-ink">
                          {formatRelativeTime(ev.created_at, nowMs)} ·{" "}
                          {formatClockTime(ev.created_at)}
                        </div>
                        <div className="text-[10px]">
                          {formatFullTimestamp(ev.created_at)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
