ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE;

CREATE OR REPLACE FUNCTION public.is_current_user_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT p.is_admin FROM public.profiles p WHERE p.id = auth.uid()),
    FALSE
  );
$$;

REVOKE ALL ON FUNCTION public.is_current_user_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_current_user_admin() TO authenticated;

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

DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins can view all profiles"
ON public.profiles
FOR SELECT
USING (public.is_current_user_admin());

CREATE TABLE IF NOT EXISTS public.user_activity_summary (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  last_page_name TEXT NOT NULL DEFAULT 'Dashboard',
  last_page_path TEXT NOT NULL DEFAULT '/',
  is_connected BOOLEAN NOT NULL DEFAULT FALSE,
  last_visited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_disconnected_at TIMESTAMPTZ,
  current_page_seconds INT NOT NULL DEFAULT 0,
  page_times_seconds JSONB NOT NULL DEFAULT '{}'::jsonb,
  total_visits INT NOT NULL DEFAULT 1,
  last_action TEXT NOT NULL DEFAULT 'page_visit'
);

ALTER TABLE public.user_activity_summary ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage their own activity summary" ON public.user_activity_summary;
CREATE POLICY "Users can manage their own activity summary"
ON public.user_activity_summary
FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can view all activity summaries" ON public.user_activity_summary;
CREATE POLICY "Admins can view all activity summaries"
ON public.user_activity_summary
FOR SELECT
USING (public.is_current_user_admin());

CREATE TABLE IF NOT EXISTS public.journal_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  journal_id TEXT,
  journal_title TEXT NOT NULL DEFAULT 'Untitled Reflection',
  previous_title TEXT,
  entry_date TEXT,
  action TEXT NOT NULL,
  action_source TEXT NOT NULL DEFAULT 'ui',
  is_old_journal BOOLEAN NOT NULL DEFAULT FALSE,
  entry_age_days INT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  device_id TEXT,
  device_name TEXT,
  browser TEXT,
  os TEXT,
  device_type TEXT,
  ip_address TEXT,
  location TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_journal_activity_logs_user_created
  ON public.journal_activity_logs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_journal_activity_logs_action_created
  ON public.journal_activity_logs (action, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_journal_activity_logs_journal_id
  ON public.journal_activity_logs (journal_id, created_at DESC);

ALTER TABLE public.journal_activity_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can select journal activity logs" ON public.journal_activity_logs;
CREATE POLICY "Admins can select journal activity logs"
ON public.journal_activity_logs
FOR SELECT
USING (public.is_current_user_admin());

DROP POLICY IF EXISTS "Admins can insert own journal activity logs" ON public.journal_activity_logs;
DROP POLICY IF EXISTS "Authenticated users can insert own journal activity logs" ON public.journal_activity_logs;
CREATE POLICY "Authenticated users can insert own journal activity logs"
ON public.journal_activity_logs
FOR INSERT
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can delete journal activity logs" ON public.journal_activity_logs;
CREATE POLICY "Admins can delete journal activity logs"
ON public.journal_activity_logs
FOR DELETE
USING (public.is_current_user_admin());

CREATE TABLE IF NOT EXISTS public.login_device_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  device_name TEXT NOT NULL DEFAULT 'Unknown Device',
  device_type TEXT NOT NULL DEFAULT 'desktop',
  browser TEXT NOT NULL DEFAULT 'Unknown Browser',
  browser_version TEXT,
  os TEXT NOT NULL DEFAULT 'Unknown OS',
  os_version TEXT,
  ip_address TEXT,
  location TEXT,
  timezone TEXT,
  language TEXT,
  screen_resolution TEXT,
  viewport TEXT,
  platform TEXT,
  is_pwa BOOLEAN NOT NULL DEFAULT FALSE,
  user_agent TEXT,
  current_page_name TEXT DEFAULT 'Dashboard',
  current_page_path TEXT DEFAULT '/',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_event TEXT NOT NULL DEFAULT 'session_active',
  login_count INT NOT NULL DEFAULT 1,
  first_login_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_signed_out_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  UNIQUE (user_id, device_id)
);

CREATE INDEX IF NOT EXISTS idx_login_device_sessions_user_seen
  ON public.login_device_sessions (user_id, last_seen_at DESC);

ALTER TABLE public.login_device_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own device sessions" ON public.login_device_sessions;
CREATE POLICY "Users can manage own device sessions"
ON public.login_device_sessions
FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can view all device sessions" ON public.login_device_sessions;
CREATE POLICY "Admins can view all device sessions"
ON public.login_device_sessions
FOR SELECT
USING (public.is_current_user_admin());

DROP POLICY IF EXISTS "Admins can revoke device sessions" ON public.login_device_sessions;
CREATE POLICY "Admins can revoke device sessions"
ON public.login_device_sessions
FOR UPDATE
USING (public.is_current_user_admin())
WITH CHECK (public.is_current_user_admin());

DROP POLICY IF EXISTS "Admins can delete device sessions" ON public.login_device_sessions;
CREATE POLICY "Admins can delete device sessions"
ON public.login_device_sessions
FOR DELETE
USING (public.is_current_user_admin());

CREATE TABLE IF NOT EXISTS public.login_activity_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  device_id TEXT,
  event_type TEXT NOT NULL,
  auth_method TEXT,
  device_name TEXT,
  device_type TEXT,
  browser TEXT,
  os TEXT,
  ip_address TEXT,
  location TEXT,
  timezone TEXT,
  screen_resolution TEXT,
  is_pwa BOOLEAN NOT NULL DEFAULT FALSE,
  user_agent TEXT,
  route TEXT DEFAULT '/',
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_login_activity_events_user_created
  ON public.login_activity_events (user_id, created_at DESC);

ALTER TABLE public.login_activity_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can insert own login activity" ON public.login_activity_events;
CREATE POLICY "Users can insert own login activity"
ON public.login_activity_events
FOR INSERT
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can view all login activity" ON public.login_activity_events;
CREATE POLICY "Admins can view all login activity"
ON public.login_activity_events
FOR SELECT
USING (public.is_current_user_admin());

DROP POLICY IF EXISTS "Admins can delete login activity" ON public.login_activity_events;
CREATE POLICY "Admins can delete login activity"
ON public.login_activity_events
FOR DELETE
USING (public.is_current_user_admin());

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
    ELSIF TG_OP = 'UPDATE' AND OLD.created_at IS NOT NULL THEN
      v_age_days := GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NOW() - OLD.created_at)) / 86400)::INT);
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

CREATE OR REPLACE FUNCTION public.admin_get_user_directory()
RETURNS TABLE (
  user_id UUID,
  email TEXT,
  display_name TEXT,
  is_admin BOOLEAN,
  created_at TIMESTAMPTZ,
  last_sign_in_at TIMESTAMPTZ,
  email_confirmed_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.is_current_user_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin access required';
  END IF;

  RETURN QUERY
  SELECT
    u.id AS user_id,
    u.email::TEXT AS email,
    COALESCE(p.display_name, u.raw_user_meta_data->>'display_name', split_part(u.email::TEXT, '@', 1))::TEXT AS display_name,
    COALESCE(p.is_admin, FALSE) AS is_admin,
    u.created_at,
    u.last_sign_in_at,
    u.email_confirmed_at
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.id = u.id
  ORDER BY COALESCE(p.is_admin, FALSE) DESC, u.created_at ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_user_directory() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_get_user_directory() TO authenticated;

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
