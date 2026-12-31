ALTER TABLE public.login_device_sessions
  ADD COLUMN IF NOT EXISTS raw_ip TEXT,
  ADD COLUMN IF NOT EXISTS ip_version TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS region TEXT,
  ADD COLUMN IF NOT EXISTS country TEXT,
  ADD COLUMN IF NOT EXISTS country_code TEXT,
  ADD COLUMN IF NOT EXISTS postal TEXT,
  ADD COLUMN IF NOT EXISTS isp TEXT,
  ADD COLUMN IF NOT EXISTS asn TEXT,
  ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS accuracy_m DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS geo_source TEXT;

ALTER TABLE public.login_activity_events
  ADD COLUMN IF NOT EXISTS raw_ip TEXT,
  ADD COLUMN IF NOT EXISTS ip_version TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS region TEXT,
  ADD COLUMN IF NOT EXISTS country TEXT,
  ADD COLUMN IF NOT EXISTS country_code TEXT,
  ADD COLUMN IF NOT EXISTS postal TEXT,
  ADD COLUMN IF NOT EXISTS isp TEXT,
  ADD COLUMN IF NOT EXISTS asn TEXT,
  ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS accuracy_m DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS geo_source TEXT;

ALTER TABLE public.journal_activity_logs
  ADD COLUMN IF NOT EXISTS raw_ip TEXT,
  ADD COLUMN IF NOT EXISTS ip_version TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS region TEXT,
  ADD COLUMN IF NOT EXISTS country TEXT,
  ADD COLUMN IF NOT EXISTS isp TEXT,
  ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS geo_source TEXT;

ALTER TABLE public.journal_activity_logs REPLICA IDENTITY FULL;
ALTER TABLE public.user_activity_summary REPLICA IDENTITY FULL;
ALTER TABLE public.login_device_sessions REPLICA IDENTITY FULL;
ALTER TABLE public.login_activity_events REPLICA IDENTITY FULL;

GRANT SELECT, INSERT, DELETE ON public.journal_activity_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.user_activity_summary TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.login_device_sessions TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.login_activity_events TO authenticated;

DO $$
DECLARE
  v_table TEXT;
  v_tables TEXT[] := ARRAY[
    'journal_activity_logs',
    'user_activity_summary',
    'login_device_sessions',
    'login_activity_events'
  ];
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH v_table IN ARRAY v_tables LOOP
      IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = v_table
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
      END IF;
    END LOOP;
  END IF;
END $$;

DROP FUNCTION IF EXISTS public.admin_get_user_directory();

CREATE OR REPLACE FUNCTION public.admin_get_user_directory()
RETURNS TABLE (
  user_id UUID,
  email TEXT,
  display_name TEXT,
  is_admin BOOLEAN,
  provider TEXT,
  app_lock_enabled BOOLEAN,
  private_mode_enabled BOOLEAN,
  cycle_length INT,
  period_length INT,
  luteal_phase_length INT,
  created_at TIMESTAMPTZ,
  last_sign_in_at TIMESTAMPTZ,
  email_confirmed_at TIMESTAMPTZ,
  profile_updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_has_app_lock BOOLEAN;
  v_has_private_mode BOOLEAN;
  v_has_cycle_len BOOLEAN;
  v_has_period_len BOOLEAN;
  v_has_luteal_len BOOLEAN;
BEGIN
  IF NOT public.is_current_user_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin access required';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'app_lock_pin'
  ) INTO v_has_app_lock;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'private_mode_enabled'
  ) INTO v_has_private_mode;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'cycle_length'
  ) INTO v_has_cycle_len;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'period_length'
  ) INTO v_has_period_len;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'luteal_phase_length'
  ) INTO v_has_luteal_len;

  RETURN QUERY
  SELECT
    u.id AS user_id,
    COALESCE(u.email::TEXT, '')::TEXT AS email,
    COALESCE(
      NULLIF(BTRIM(p.display_name), ''),
      NULLIF(BTRIM(u.raw_user_meta_data->>'display_name'), ''),
      NULLIF(BTRIM(u.raw_user_meta_data->>'full_name'), ''),
      split_part(COALESCE(u.email::TEXT, ''), '@', 1),
      'User'
    )::TEXT AS display_name,
    COALESCE(p.is_admin, FALSE) AS is_admin,
    COALESCE(u.raw_app_meta_data->>'provider', 'email')::TEXT AS provider,
    CASE WHEN v_has_app_lock THEN (NULLIF(BTRIM(to_jsonb(p)->>'app_lock_pin'), '') IS NOT NULL) ELSE FALSE END AS app_lock_enabled,
    CASE WHEN v_has_private_mode THEN COALESCE((to_jsonb(p)->>'private_mode_enabled')::BOOLEAN, FALSE) ELSE FALSE END AS private_mode_enabled,
    CASE WHEN v_has_cycle_len THEN NULLIF(to_jsonb(p)->>'cycle_length', '')::INT ELSE NULL END AS cycle_length,
    CASE WHEN v_has_period_len THEN NULLIF(to_jsonb(p)->>'period_length', '')::INT ELSE NULL END AS period_length,
    CASE WHEN v_has_luteal_len THEN NULLIF(to_jsonb(p)->>'luteal_phase_length', '')::INT ELSE NULL END AS luteal_phase_length,
    u.created_at,
    u.last_sign_in_at,
    u.email_confirmed_at,
    p.updated_at AS profile_updated_at
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.id = u.id
  ORDER BY COALESCE(p.is_admin, FALSE) DESC, u.created_at ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_user_directory() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_get_user_directory() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_get_user_deep_stats()
RETURNS TABLE (
  user_id UUID,
  journals_count BIGINT,
  latest_journal_date TEXT,
  latest_journal_updated_at TIMESTAMPTZ,
  daily_logs_count BIGINT,
  period_episodes_count BIGINT,
  mood_entries_count BIGINT,
  symptom_entries_count BIGINT,
  activity_entries_count BIGINT,
  craving_entries_count BIGINT,
  wellness_entries_count BIGINT,
  intimacy_entries_count BIGINT,
  partner_notes_count BIGINT,
  reminders_count BIGINT,
  pomodoro_tasks_count BIGINT,
  devices_count BIGINT,
  active_devices_count BIGINT,
  login_events_count BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_user RECORD;
  v_journals BIGINT := 0;
  v_latest_jdate TEXT := NULL;
  v_latest_jupd TIMESTAMPTZ := NULL;
  v_daily_logs BIGINT := 0;
  v_episodes BIGINT := 0;
  v_moods BIGINT := 0;
  v_symptoms BIGINT := 0;
  v_activities BIGINT := 0;
  v_cravings BIGINT := 0;
  v_wellness BIGINT := 0;
  v_intimacy BIGINT := 0;
  v_partner_notes BIGINT := 0;
  v_reminders BIGINT := 0;
  v_pomo BIGINT := 0;
  v_devices BIGINT := 0;
  v_active_devices BIGINT := 0;
  v_logins BIGINT := 0;
BEGIN
  IF NOT public.is_current_user_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin access required';
  END IF;

  FOR v_user IN SELECT u.id FROM auth.users u LOOP
    v_journals := 0; v_latest_jdate := NULL; v_latest_jupd := NULL;
    v_daily_logs := 0; v_episodes := 0; v_moods := 0; v_symptoms := 0;
    v_activities := 0; v_cravings := 0; v_wellness := 0; v_intimacy := 0;
    v_partner_notes := 0; v_reminders := 0; v_pomo := 0;
    v_devices := 0; v_active_devices := 0; v_logins := 0;

    IF to_regclass('public.personal_notes') IS NOT NULL THEN
      SELECT
        COUNT(*),
        MAX(COALESCE(to_jsonb(pn)->>'entry_date', to_jsonb(pn)->>'date')),
        MAX(NULLIF(to_jsonb(pn)->>'updated_at', '')::TIMESTAMPTZ)
      INTO v_journals, v_latest_jdate, v_latest_jupd
      FROM public.personal_notes pn WHERE pn.user_id = v_user.id;
    END IF;

    IF to_regclass('public.daily_logs') IS NOT NULL THEN
      SELECT COUNT(*) INTO v_daily_logs FROM public.daily_logs t WHERE t.user_id = v_user.id;
    END IF;

    IF to_regclass('public.period_episodes') IS NOT NULL THEN
      SELECT COUNT(*) INTO v_episodes FROM public.period_episodes t WHERE t.user_id = v_user.id;
    END IF;

    IF to_regclass('public.mood_entries') IS NOT NULL THEN
      SELECT COUNT(*) INTO v_moods FROM public.mood_entries t WHERE t.user_id = v_user.id;
    END IF;

    IF to_regclass('public.symptom_entries') IS NOT NULL THEN
      SELECT COUNT(*) INTO v_symptoms FROM public.symptom_entries t WHERE t.user_id = v_user.id;
    END IF;

    IF to_regclass('public.activity_entries') IS NOT NULL THEN
      SELECT COUNT(*) INTO v_activities FROM public.activity_entries t WHERE t.user_id = v_user.id;
    END IF;

    IF to_regclass('public.craving_entries') IS NOT NULL THEN
      SELECT COUNT(*) INTO v_cravings FROM public.craving_entries t WHERE t.user_id = v_user.id;
    END IF;

    IF to_regclass('public.wellness_entries') IS NOT NULL THEN
      SELECT COUNT(*) INTO v_wellness FROM public.wellness_entries t WHERE t.user_id = v_user.id;
    END IF;

    IF to_regclass('public.intimacy_entries') IS NOT NULL THEN
      SELECT COUNT(*) INTO v_intimacy FROM public.intimacy_entries t WHERE t.user_id = v_user.id;
    END IF;

    IF to_regclass('public.husband_notes') IS NOT NULL THEN
      SELECT COUNT(*) INTO v_partner_notes FROM public.husband_notes t WHERE t.user_id = v_user.id;
    END IF;

    IF to_regclass('public.reminders') IS NOT NULL THEN
      SELECT COUNT(*) INTO v_reminders FROM public.reminders t WHERE t.user_id = v_user.id;
    END IF;

    IF to_regclass('public.pomodoro_tasks') IS NOT NULL THEN
      SELECT COUNT(*) INTO v_pomo FROM public.pomodoro_tasks t WHERE t.user_id = v_user.id;
    END IF;

    IF to_regclass('public.login_device_sessions') IS NOT NULL THEN
      SELECT COUNT(*),
             COUNT(*) FILTER (
               WHERE t.revoked_at IS NULL
                 AND t.is_active = TRUE
                 AND t.last_seen_at >= NOW() - INTERVAL '3 minutes'
             )
      INTO v_devices, v_active_devices
      FROM public.login_device_sessions t WHERE t.user_id = v_user.id;
    END IF;

    IF to_regclass('public.login_activity_events') IS NOT NULL THEN
      SELECT COUNT(*) INTO v_logins FROM public.login_activity_events t WHERE t.user_id = v_user.id;
    END IF;

    user_id := v_user.id;
    journals_count := v_journals;
    latest_journal_date := v_latest_jdate;
    latest_journal_updated_at := v_latest_jupd;
    daily_logs_count := v_daily_logs;
    period_episodes_count := v_episodes;
    mood_entries_count := v_moods;
    symptom_entries_count := v_symptoms;
    activity_entries_count := v_activities;
    craving_entries_count := v_cravings;
    wellness_entries_count := v_wellness;
    intimacy_entries_count := v_intimacy;
    partner_notes_count := v_partner_notes;
    reminders_count := v_reminders;
    pomodoro_tasks_count := v_pomo;
    devices_count := v_devices;
    active_devices_count := v_active_devices;
    login_events_count := v_logins;
    RETURN NEXT;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_user_deep_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_get_user_deep_stats() TO authenticated;
