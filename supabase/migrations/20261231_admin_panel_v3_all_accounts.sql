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

ALTER TABLE public.journal_activity_logs REPLICA IDENTITY FULL;
GRANT SELECT, INSERT, DELETE ON public.journal_activity_logs TO authenticated;
