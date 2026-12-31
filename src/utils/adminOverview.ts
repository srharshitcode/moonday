import type { User } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";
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

function toHealth(
  name: string,
  error: { code?: string; message?: string } | null,
): AdminHealthCheck {
  if (!error) return { name, ok: true, code: null, message: null };
  return {
    name,
    ok: false,
    code: error.code || null,
    message: error.message || "Unknown error",
  };
}

export async function fetchAdminOverviewPayload(
  user: User,
  displayName: string,
  currentDeviceId: string | null,
): Promise<AdminOverviewPayload> {
  const supabase = await createClient();

  const [
    profileRes,
    journalsCountRes,
    logsCountRes,
    notesCountRes,
    journalLogsRes,
    activityRes,
    directoryRes,
    deepStatsRes,
    devicesRes,
    loginEventsRes,
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("personal_notes")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
    supabase
      .from("daily_logs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
    supabase
      .from("husband_notes")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
    supabase
      .from("journal_activity_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(300),
    supabase
      .from("user_activity_summary")
      .select("*")
      .order("last_activity_at", { ascending: false })
      .limit(200),
    supabase.rpc("admin_get_user_directory"),
    supabase.rpc("admin_get_user_deep_stats"),
    supabase
      .from("login_device_sessions")
      .select("*")
      .order("last_seen_at", { ascending: false })
      .limit(200),
    supabase
      .from("login_activity_events")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(250),
  ]);

  const profileData = profileRes.data as {
    display_name?: string | null;
    app_lock_pin?: string | number | null;
    private_mode_enabled?: boolean | null;
    cycle_length?: number | null;
    period_length?: number | null;
  } | null;

  const providerRaw = user.app_metadata?.provider;
  const provider = typeof providerRaw === "string" ? providerRaw : "email";

  const health: AdminHealthCheck[] = [
    toHealth("journal_activity_logs", journalLogsRes.error),
    toHealth("user_activity_summary", activityRes.error),
    toHealth("login_device_sessions", devicesRes.error),
    toHealth("login_activity_events", loginEventsRes.error),
    toHealth("admin_get_user_directory", directoryRes.error),
    toHealth("admin_get_user_deep_stats", deepStatsRes.error),
  ];

  const migrationMissing = Boolean(
    journalLogsRes.error?.code === "42P01" ||
      devicesRes.error?.code === "42P01" ||
      loginEventsRes.error?.code === "42P01" ||
      directoryRes.error?.code === "42883",
  );

  const sampleDevice = (devicesRes.data?.[0] ?? null) as Record<
    string,
    unknown
  > | null;
  const v2MigrationMissing = Boolean(
    deepStatsRes.error?.code === "42883" ||
      (sampleDevice !== null && !("geo_source" in sampleDevice)),
  );

  return {
    fetchedAt: new Date().toISOString(),
    adminAccount: {
      id: user.id,
      email: user.email || "",
      displayName: profileData?.display_name?.trim() || displayName,
      emailConfirmedAt: user.email_confirmed_at || null,
      createdAt: user.created_at || null,
      lastSignInAt: user.last_sign_in_at || null,
      provider,
      appLockEnabled: Boolean(
        profileData?.app_lock_pin !== null &&
          profileData?.app_lock_pin !== undefined &&
          String(profileData.app_lock_pin).trim() !== "",
      ),
      privateModeEnabled: Boolean(profileData?.private_mode_enabled),
      cycleLength:
        typeof profileData?.cycle_length === "number"
          ? profileData.cycle_length
          : null,
      periodLength:
        typeof profileData?.period_length === "number"
          ? profileData.period_length
          : null,
      totalJournals: journalsCountRes.count ?? 0,
      totalLogs: logsCountRes.count ?? 0,
      totalNotes: notesCountRes.count ?? 0,
    },
    currentDeviceId,
    journalLogs: (journalLogsRes.data || []) as JournalActivityLogRow[],
    userActivities: (activityRes.data || []) as UserActivitySummaryRow[],
    directory: (directoryRes.data || []) as AdminDirectoryUser[],
    deepStats: (deepStatsRes.data || []) as AdminUserDeepStats[],
    deviceSessions: (devicesRes.data || []) as LoginDeviceSessionRow[],
    loginEvents: (loginEventsRes.data || []) as LoginActivityEventRow[],
    health,
    migrationMissing,
    v2MigrationMissing,
  };
}
