export type JournalTrackedAction =
  | "reader_open"
  | "expand_inline"
  | "collapse_inline"
  | "copy"
  | "download_md"
  | "export_anthology"
  | "print"
  | "edit_open"
  | "edit_save"
  | "create_save"
  | "delete"
  | "pin"
  | "unpin"
  | "star"
  | "unstar";

export interface JournalActivityLogRow {
  id: string;
  user_id: string;
  journal_id: string | null;
  journal_title: string;
  previous_title: string | null;
  entry_date: string | null;
  action: JournalTrackedAction | string;
  action_source: string;
  is_old_journal: boolean;
  entry_age_days: number | null;
  metadata: Record<string, unknown>;
  device_id: string | null;
  device_name: string | null;
  browser: string | null;
  os: string | null;
  device_type: string | null;
  ip_address: string | null;
  raw_ip?: string | null;
  ip_version?: string | null;
  location: string | null;
  city?: string | null;
  region?: string | null;
  country?: string | null;
  isp?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  geo_source?: string | null;
  user_agent: string | null;
  created_at: string;
}

export interface UserActivitySummaryRow {
  user_id: string;
  last_page_name: string;
  last_page_path: string;
  is_connected: boolean;
  last_visited_at: string;
  last_activity_at: string;
  last_disconnected_at: string | null;
  current_page_seconds: number;
  page_times_seconds: Record<string, number>;
  total_visits: number;
  last_action: string;
}

export interface LoginDeviceSessionRow {
  id: string;
  user_id: string;
  device_id: string;
  device_name: string;
  device_type: string;
  browser: string;
  browser_version: string | null;
  os: string;
  os_version: string | null;
  ip_address: string | null;
  raw_ip?: string | null;
  ip_version?: string | null;
  location: string | null;
  city?: string | null;
  region?: string | null;
  country?: string | null;
  country_code?: string | null;
  postal?: string | null;
  isp?: string | null;
  asn?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  accuracy_m?: number | null;
  geo_source?: string | null;
  timezone: string | null;
  language: string | null;
  screen_resolution: string | null;
  viewport: string | null;
  platform: string | null;
  is_pwa: boolean;
  user_agent: string | null;
  current_page_name: string | null;
  current_page_path: string | null;
  is_active: boolean;
  last_event: string;
  login_count: number;
  first_login_at: string;
  last_login_at: string;
  last_seen_at: string;
  last_signed_out_at: string | null;
  revoked_at: string | null;
}

export interface LoginActivityEventRow {
  id: string;
  user_id: string;
  device_id: string | null;
  event_type: string;
  auth_method: string | null;
  device_name: string | null;
  device_type: string | null;
  browser: string | null;
  os: string | null;
  ip_address: string | null;
  raw_ip?: string | null;
  ip_version?: string | null;
  location: string | null;
  city?: string | null;
  region?: string | null;
  country?: string | null;
  country_code?: string | null;
  postal?: string | null;
  isp?: string | null;
  asn?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  accuracy_m?: number | null;
  geo_source?: string | null;
  timezone: string | null;
  screen_resolution: string | null;
  is_pwa: boolean;
  user_agent: string | null;
  route: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface AdminDirectoryUser {
  user_id: string;
  email: string;
  display_name: string;
  is_admin: boolean;
  provider?: string | null;
  app_lock_enabled?: boolean | null;
  private_mode_enabled?: boolean | null;
  cycle_length?: number | null;
  period_length?: number | null;
  luteal_phase_length?: number | null;
  created_at: string | null;
  last_sign_in_at: string | null;
  email_confirmed_at: string | null;
  profile_updated_at?: string | null;
}

export interface AdminUserDeepStats {
  user_id: string;
  journals_count: number;
  latest_journal_date: string | null;
  latest_journal_updated_at: string | null;
  daily_logs_count: number;
  period_episodes_count: number;
  mood_entries_count: number;
  symptom_entries_count: number;
  activity_entries_count: number;
  craving_entries_count: number;
  wellness_entries_count: number;
  intimacy_entries_count: number;
  partner_notes_count: number;
  reminders_count: number;
  pomodoro_tasks_count: number;
  devices_count: number;
  active_devices_count: number;
  login_events_count: number;
}

export interface AdminAccountDetails {
  id: string;
  email: string;
  displayName: string;
  emailConfirmedAt: string | null;
  createdAt: string | null;
  lastSignInAt: string | null;
  provider: string;
  appLockEnabled: boolean;
  privateModeEnabled: boolean;
  cycleLength: number | null;
  periodLength: number | null;
  totalJournals: number;
  totalLogs: number;
  totalNotes: number;
}

export interface AdminHealthCheck {
  name: string;
  ok: boolean;
  code: string | null;
  message: string | null;
}

export interface AdminOverviewPayload {
  fetchedAt: string;
  adminAccount: AdminAccountDetails;
  currentDeviceId: string | null;
  journalLogs: JournalActivityLogRow[];
  userActivities: UserActivitySummaryRow[];
  directory: AdminDirectoryUser[];
  deepStats: AdminUserDeepStats[];
  deviceSessions: LoginDeviceSessionRow[];
  loginEvents: LoginActivityEventRow[];
  health: AdminHealthCheck[];
  migrationMissing: boolean;
  v2MigrationMissing: boolean;
}
