CREATE OR REPLACE FUNCTION public.prevent_admin_self_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.is_admin IS DISTINCT FROM OLD.is_admin THEN
    IF COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), auth.role(), '') = 'authenticated' THEN
      RAISE EXCEPTION 'Only database administrators can change is_admin';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_admin_self_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_admin_self_escalation
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.prevent_admin_self_escalation();

DROP POLICY IF EXISTS "Admins can insert own journal activity logs" ON public.journal_activity_logs;
DROP POLICY IF EXISTS "Authenticated users can insert own journal activity logs" ON public.journal_activity_logs;
CREATE POLICY "Authenticated users can insert own journal activity logs"
ON public.journal_activity_logs
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.log_admin_journal_db_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_journal_id TEXT;
  v_title TEXT;
  v_prev_title TEXT;
  v_entry_date TEXT;
  v_entry_date_val DATE;
  v_age_days INT;
  v_is_old BOOLEAN := FALSE;
  v_action TEXT;
  v_meta JSONB := '{}'::jsonb;
  v_has_recent_ui BOOLEAN := FALSE;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_user_id := OLD.user_id;
  ELSE
    v_user_id := NEW.user_id;
  END IF;

  IF TG_OP = 'DELETE' THEN
    v_journal_id := OLD.id::TEXT;
    v_title := COALESCE(NULLIF(BTRIM(OLD.title), ''), 'Untitled Reflection');
    v_entry_date := COALESCE(to_jsonb(OLD)->>'entry_date', to_jsonb(OLD)->>'date');
    v_action := 'delete';
    v_meta := jsonb_build_object('trigger', 'db_trigger');
  ELSIF TG_OP = 'INSERT' THEN
    v_journal_id := NEW.id::TEXT;
    v_title := COALESCE(NULLIF(BTRIM(NEW.title), ''), 'Untitled Reflection');
    v_entry_date := COALESCE(to_jsonb(NEW)->>'entry_date', to_jsonb(NEW)->>'date');
    v_action := 'create_save';
    v_meta := jsonb_build_object('trigger', 'db_trigger');
  ELSE
    v_journal_id := NEW.id::TEXT;
    v_title := COALESCE(NULLIF(BTRIM(NEW.title), ''), 'Untitled Reflection');
    v_prev_title := COALESCE(NULLIF(BTRIM(OLD.title), ''), 'Untitled Reflection');
    v_entry_date := COALESCE(to_jsonb(NEW)->>'entry_date', to_jsonb(NEW)->>'date');

    IF COALESCE(OLD.title, '') IS DISTINCT FROM COALESCE(NEW.title, '')
       OR COALESCE(OLD.content, '') IS DISTINCT FROM COALESCE(NEW.content, '') THEN
      v_action := 'edit_save';
      v_meta := jsonb_build_object(
        'trigger', 'db_trigger_autosave_or_sync',
        'title_changed', (COALESCE(OLD.title, '') IS DISTINCT FROM COALESCE(NEW.title, '')),
        'content_changed', (COALESCE(OLD.content, '') IS DISTINCT FROM COALESCE(NEW.content, '')),
        'old_length', COALESCE(LENGTH(OLD.content), 0),
        'new_length', COALESCE(LENGTH(NEW.content), 0)
      );
    ELSIF COALESCE(to_jsonb(OLD)->>'is_pinned', 'false') IS DISTINCT FROM COALESCE(to_jsonb(NEW)->>'is_pinned', 'false') THEN
      IF COALESCE((to_jsonb(NEW)->>'is_pinned')::BOOLEAN, FALSE) THEN
        v_action := 'pin';
      ELSE
        v_action := 'unpin';
      END IF;
      v_meta := jsonb_build_object('trigger', 'db_trigger');
    ELSIF COALESCE(to_jsonb(OLD)->>'is_starred', 'false') IS DISTINCT FROM COALESCE(to_jsonb(NEW)->>'is_starred', 'false') THEN
      IF COALESCE((to_jsonb(NEW)->>'is_starred')::BOOLEAN, FALSE) THEN
        v_action := 'star';
      ELSE
        v_action := 'unstar';
      END IF;
      v_meta := jsonb_build_object('trigger', 'db_trigger');
    ELSE
      RETURN NEW;
    END IF;
  END IF;

  BEGIN
    IF v_entry_date IS NOT NULL AND v_entry_date ~ '^\d{4}-\d{2}-\d{2}' THEN
      v_entry_date_val := SUBSTRING(v_entry_date, 1, 10)::DATE;
      v_age_days := GREATEST(0, (CURRENT_DATE - v_entry_date_val));
      v_is_old := v_age_days >= 2;
    ELSIF TG_OP = 'UPDATE' AND NULLIF(to_jsonb(OLD)->>'created_at', '') IS NOT NULL THEN
      v_age_days := GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NOW() - (to_jsonb(OLD)->>'created_at')::TIMESTAMPTZ)) / 86400)::INT);
      v_is_old := v_age_days >= 2;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_age_days := NULL;
    v_is_old := FALSE;
  END;

  SELECT EXISTS (
    SELECT 1
    FROM public.journal_activity_logs l
    WHERE l.user_id = v_user_id
      AND l.journal_id = v_journal_id
      AND l.action = v_action
      AND l.action_source <> 'db_trigger'
      AND l.created_at >= NOW() - INTERVAL '10 seconds'
  ) INTO v_has_recent_ui;

  IF NOT v_has_recent_ui THEN
    INSERT INTO public.journal_activity_logs (
      user_id,
      journal_id,
      journal_title,
      previous_title,
      entry_date,
      action,
      action_source,
      is_old_journal,
      entry_age_days,
      metadata
    ) VALUES (
      v_user_id,
      v_journal_id,
      v_title,
      CASE WHEN TG_OP = 'UPDATE' AND v_prev_title IS DISTINCT FROM v_title THEN v_prev_title ELSE NULL END,
      v_entry_date,
      v_action,
      'db_trigger',
      v_is_old,
      v_age_days,
      v_meta
    );
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  ELSE
    RETURN NEW;
  END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_admin_journal_db_mutation ON public.personal_notes;
CREATE TRIGGER trg_log_admin_journal_db_mutation
AFTER INSERT OR UPDATE OR DELETE ON public.personal_notes
FOR EACH ROW
EXECUTE FUNCTION public.log_admin_journal_db_mutation();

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
