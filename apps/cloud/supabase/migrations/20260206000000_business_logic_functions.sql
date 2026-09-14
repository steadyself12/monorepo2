-- ============================================================================
-- STEADYSELF - DATABASE FUNCTIONS (RPC)
-- Server-side business logic for the SteadySelf app
-- ============================================================================

-- ============================================================================
-- HELPER FUNCTION: Get current time of day
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_time_of_day()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  hour_now INTEGER;
BEGIN
  hour_now := EXTRACT(HOUR FROM NOW() AT TIME ZONE COALESCE(
    (SELECT timezone FROM public.users WHERE id = auth.uid()),
    'UTC'
  ));

  IF hour_now >= 5 AND hour_now < 12 THEN
    RETURN 'morning';
  ELSIF hour_now >= 12 AND hour_now < 17 THEN
    RETURN 'afternoon';
  ELSIF hour_now >= 17 AND hour_now < 21 THEN
    RETURN 'evening';
  ELSE
    RETURN 'night';
  END IF;
END;
$$;

-- ============================================================================
-- USER PROFILE FUNCTIONS
-- ============================================================================

-- Create user profile (called after signup)
CREATE OR REPLACE FUNCTION public.create_user_profile(
  p_auth_provider TEXT,
  p_display_name TEXT DEFAULT NULL,
  p_email TEXT DEFAULT NULL
)
RETURNS public.users
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user public.users;
BEGIN
  INSERT INTO public.users (
    id,
    email,
    display_name,
    auth_provider
  ) VALUES (
    auth.uid(),
    COALESCE(p_email, (SELECT email FROM auth.users WHERE id = auth.uid())),
    p_display_name,
    p_auth_provider
  )
  ON CONFLICT (id) DO UPDATE SET
    display_name = COALESCE(EXCLUDED.display_name, public.users.display_name),
    updated_at = NOW()
  RETURNING * INTO v_user;

  -- Create default preferences
  INSERT INTO public.user_preferences (user_id)
  VALUES (auth.uid())
  ON CONFLICT (user_id) DO NOTHING;

  -- Create default subscription (free tier)
  INSERT INTO public.subscriptions (user_id, tier, status, started_at)
  VALUES (auth.uid(), 'free', 'active', NOW())
  ON CONFLICT (user_id) DO NOTHING;

  RETURN v_user;
END;
$$;

-- Update user profile
CREATE OR REPLACE FUNCTION public.update_user_profile(
  p_display_name TEXT DEFAULT NULL,
  p_timezone TEXT DEFAULT NULL,
  p_region TEXT DEFAULT NULL
)
RETURNS public.users
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user public.users;
BEGIN
  UPDATE public.users SET
    display_name = COALESCE(p_display_name, display_name),
    timezone = COALESCE(p_timezone, timezone),
    region = COALESCE(p_region, region),
    updated_at = NOW()
  WHERE id = auth.uid()
  RETURNING * INTO v_user;

  IF v_user IS NULL THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  RETURN v_user;
END;
$$;

-- Update user context (AI personalization)
CREATE OR REPLACE FUNCTION public.update_user_context(
  p_context JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_new_context JSONB;
BEGIN
  UPDATE public.users SET
    user_context = user_context || p_context || jsonb_build_object('lastUpdated', NOW()),
    updated_at = NOW()
  WHERE id = auth.uid()
  RETURNING user_context INTO v_new_context;

  IF v_new_context IS NULL THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  RETURN v_new_context;
END;
$$;

-- Update consent flags
CREATE OR REPLACE FUNCTION public.update_consent(
  p_flags JSONB,
  p_version TEXT DEFAULT '1.0'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_new_flags JSONB;
BEGIN
  UPDATE public.users SET
    consent_flags = consent_flags || p_flags,
    consent_version = p_version,
    consented_at = NOW(),
    updated_at = NOW()
  WHERE id = auth.uid()
  RETURNING consent_flags INTO v_new_flags;

  RETURN v_new_flags;
END;
$$;

-- Update last seen
CREATE OR REPLACE FUNCTION public.update_last_seen()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.users SET
    last_seen_at = NOW()
  WHERE id = auth.uid();
END;
$$;

-- ============================================================================
-- PROGRAM PROGRESS FUNCTIONS (33-Day Program)
-- ============================================================================

-- Complete a program day with streak calculation
CREATE OR REPLACE FUNCTION public.complete_program_day(
  p_day_number INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_current_progress JSONB;
  v_completed_days INTEGER[];
  v_new_streak INTEGER;
  v_longest_streak INTEGER;
  v_is_consecutive BOOLEAN;
BEGIN
  -- Validate day number
  IF p_day_number < 1 OR p_day_number > 33 THEN
    RAISE EXCEPTION 'Day number must be between 1 and 33';
  END IF;

  -- Get current progress
  SELECT program_progress INTO v_current_progress
  FROM public.users
  WHERE id = auth.uid();

  IF v_current_progress IS NULL THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  -- Get completed days array
  SELECT ARRAY(SELECT jsonb_array_elements_text(v_current_progress->'completedDays')::INTEGER)
  INTO v_completed_days;

  -- Check if already completed
  IF p_day_number = ANY(v_completed_days) THEN
    RETURN v_current_progress;
  END IF;

  -- Add new day
  v_completed_days := array_append(v_completed_days, p_day_number);
  v_completed_days := ARRAY(SELECT DISTINCT unnest(v_completed_days) ORDER BY 1);

  -- Calculate streak (consecutive days completed)
  v_new_streak := 1;
  FOR i IN REVERSE array_length(v_completed_days, 1)..2 LOOP
    IF v_completed_days[i] = v_completed_days[i-1] + 1 THEN
      v_new_streak := v_new_streak + 1;
    ELSE
      EXIT;
    END IF;
  END LOOP;

  -- Get longest streak
  v_longest_streak := GREATEST(
    (v_current_progress->>'longestStreak')::INTEGER,
    v_new_streak
  );

  -- Update progress
  UPDATE public.users SET
    program_progress = jsonb_build_object(
      'currentDay', LEAST(p_day_number + 1, 34),
      'completedDays', to_jsonb(v_completed_days),
      'startedAt', COALESCE(v_current_progress->>'startedAt', NOW()::TEXT),
      'lastActivityAt', NOW(),
      'isActive', TRUE,
      'completedAt', CASE WHEN array_length(v_completed_days, 1) = 33 THEN NOW()::TEXT ELSE NULL END,
      'streak', v_new_streak,
      'longestStreak', v_longest_streak,
      'totalExercisesCompleted', (v_current_progress->>'totalExercisesCompleted')::INTEGER + 1,
      'favoriteExerciseType', v_current_progress->>'favoriteExerciseType'
    ),
    updated_at = NOW()
  WHERE id = auth.uid()
  RETURNING program_progress INTO v_current_progress;

  RETURN v_current_progress;
END;
$$;

-- Start the 33-day program
CREATE OR REPLACE FUNCTION public.start_program()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_progress JSONB;
BEGIN
  UPDATE public.users SET
    program_progress = jsonb_build_object(
      'currentDay', 1,
      'completedDays', '[]'::jsonb,
      'startedAt', NOW(),
      'lastActivityAt', NOW(),
      'isActive', TRUE,
      'completedAt', NULL,
      'streak', 0,
      'longestStreak', 0,
      'totalExercisesCompleted', 0,
      'favoriteExerciseType', NULL
    ),
    updated_at = NOW()
  WHERE id = auth.uid()
  RETURNING program_progress INTO v_progress;

  RETURN v_progress;
END;
$$;

-- ============================================================================
-- EPISODE FUNCTIONS
-- ============================================================================

-- Create a new episode (start of panic/anxiety event)
CREATE OR REPLACE FUNCTION public.create_episode(
  p_initial_intensity INTEGER,
  p_trigger_tags TEXT[] DEFAULT ARRAY[]::TEXT[],
  p_location TEXT DEFAULT NULL,
  p_situation TEXT DEFAULT NULL,
  p_physical_symptoms TEXT[] DEFAULT ARRAY[]::TEXT[],
  p_emotional_state TEXT[] DEFAULT ARRAY[]::TEXT[]
)
RETURNS public.episodes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_episode public.episodes;
BEGIN
  -- Validate intensity
  IF p_initial_intensity < 1 OR p_initial_intensity > 10 THEN
    RAISE EXCEPTION 'Intensity must be between 1 and 10';
  END IF;

  INSERT INTO public.episodes (
    user_id,
    started_at,
    peak_intensity,
    initial_intensity,
    trigger_tags,
    location,
    time_of_day,
    situation,
    physical_symptoms,
    emotional_state
  ) VALUES (
    auth.uid(),
    NOW(),
    p_initial_intensity,
    p_initial_intensity,
    p_trigger_tags,
    p_location,
    public.get_time_of_day(),
    p_situation,
    p_physical_symptoms,
    p_emotional_state
  )
  RETURNING * INTO v_episode;

  RETURN v_episode;
END;
$$;

-- Update episode during crisis (update peak intensity, add interventions)
CREATE OR REPLACE FUNCTION public.update_episode(
  p_episode_id UUID,
  p_current_intensity INTEGER DEFAULT NULL,
  p_intervention JSONB DEFAULT NULL
)
RETURNS public.episodes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_episode public.episodes;
  v_new_peak INTEGER;
  v_interventions JSONB;
BEGIN
  -- Get current episode
  SELECT * INTO v_episode
  FROM public.episodes
  WHERE id = p_episode_id AND user_id = auth.uid();

  IF v_episode IS NULL THEN
    RAISE EXCEPTION 'Episode not found';
  END IF;

  -- Calculate new peak
  v_new_peak := v_episode.peak_intensity;
  IF p_current_intensity IS NOT NULL AND p_current_intensity > v_episode.peak_intensity THEN
    v_new_peak := p_current_intensity;
  END IF;

  -- Add intervention if provided
  v_interventions := v_episode.interventions;
  IF p_intervention IS NOT NULL THEN
    v_interventions := v_interventions || jsonb_build_array(p_intervention);
  END IF;

  UPDATE public.episodes SET
    peak_intensity = v_new_peak,
    interventions = v_interventions,
    updated_at = NOW()
  WHERE id = p_episode_id AND user_id = auth.uid()
  RETURNING * INTO v_episode;

  RETURN v_episode;
END;
$$;

-- End episode with ratings
CREATE OR REPLACE FUNCTION public.end_episode(
  p_episode_id UUID,
  p_final_intensity INTEGER,
  p_aftercare_rating INTEGER DEFAULT NULL,
  p_ai_summary TEXT DEFAULT NULL
)
RETURNS public.episodes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_episode public.episodes;
  v_duration_ms INTEGER;
BEGIN
  -- Validate inputs
  IF p_final_intensity < 1 OR p_final_intensity > 10 THEN
    RAISE EXCEPTION 'Final intensity must be between 1 and 10';
  END IF;

  IF p_aftercare_rating IS NOT NULL AND (p_aftercare_rating < 1 OR p_aftercare_rating > 5) THEN
    RAISE EXCEPTION 'Aftercare rating must be between 1 and 5';
  END IF;

  -- Get episode and calculate duration
  SELECT * INTO v_episode
  FROM public.episodes
  WHERE id = p_episode_id AND user_id = auth.uid();

  IF v_episode IS NULL THEN
    RAISE EXCEPTION 'Episode not found';
  END IF;

  v_duration_ms := EXTRACT(EPOCH FROM (NOW() - v_episode.started_at)) * 1000;

  UPDATE public.episodes SET
    ended_at = NOW(),
    duration_ms = v_duration_ms,
    final_intensity = p_final_intensity,
    aftercare_rating = p_aftercare_rating,
    ai_summary = p_ai_summary,
    time_to_relief_ms = CASE
      WHEN p_final_intensity <= 3 AND v_episode.initial_intensity > 5 THEN v_duration_ms
      ELSE NULL
    END,
    updated_at = NOW()
  WHERE id = p_episode_id AND user_id = auth.uid()
  RETURNING * INTO v_episode;

  RETURN v_episode;
END;
$$;

-- ============================================================================
-- ACTIVITY LOG FUNCTIONS
-- ============================================================================

-- Log an activity start
CREATE OR REPLACE FUNCTION public.start_activity(
  p_activity_type TEXT,
  p_context TEXT,
  p_exercise_id UUID DEFAULT NULL,
  p_episode_id UUID DEFAULT NULL,
  p_program_day INTEGER DEFAULT NULL,
  p_prompted_by TEXT DEFAULT NULL
)
RETURNS public.activity_log
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_activity public.activity_log;
  v_exercise_title TEXT;
  v_program_level INTEGER;
BEGIN
  -- Get exercise details if provided
  IF p_exercise_id IS NOT NULL THEN
    SELECT title, program_level INTO v_exercise_title, v_program_level
    FROM public.exercise_library
    WHERE id = p_exercise_id;
  END IF;

  INSERT INTO public.activity_log (
    user_id,
    activity_type,
    exercise_id,
    exercise_title,
    started_at,
    context,
    episode_id,
    program_day,
    program_level,
    is_program_activity,
    prompted_by
  ) VALUES (
    auth.uid(),
    p_activity_type::exercise_type,
    p_exercise_id,
    v_exercise_title,
    NOW(),
    p_context,
    p_episode_id,
    p_program_day,
    v_program_level,
    p_program_day IS NOT NULL,
    p_prompted_by
  )
  RETURNING * INTO v_activity;

  RETURN v_activity;
END;
$$;

-- Complete an activity
CREATE OR REPLACE FUNCTION public.complete_activity(
  p_activity_id UUID,
  p_user_rating INTEGER DEFAULT NULL,
  p_user_notes TEXT DEFAULT NULL,
  p_activity_data JSONB DEFAULT NULL,
  p_outcome TEXT DEFAULT NULL
)
RETURNS public.activity_log
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_activity public.activity_log;
  v_duration_ms INTEGER;
BEGIN
  -- Validate rating
  IF p_user_rating IS NOT NULL AND (p_user_rating < 1 OR p_user_rating > 5) THEN
    RAISE EXCEPTION 'Rating must be between 1 and 5';
  END IF;

  -- Get activity and calculate duration
  SELECT * INTO v_activity
  FROM public.activity_log
  WHERE id = p_activity_id AND user_id = auth.uid();

  IF v_activity IS NULL THEN
    RAISE EXCEPTION 'Activity not found';
  END IF;

  v_duration_ms := EXTRACT(EPOCH FROM (NOW() - v_activity.started_at)) * 1000;

  UPDATE public.activity_log SET
    ended_at = NOW(),
    duration_ms = v_duration_ms,
    completed = TRUE,
    user_rating = p_user_rating,
    user_notes = p_user_notes,
    activity_data = COALESCE(p_activity_data, activity_data),
    outcome = p_outcome,
    updated_at = NOW()
  WHERE id = p_activity_id AND user_id = auth.uid()
  RETURNING * INTO v_activity;

  -- Update exercise usage count
  IF v_activity.exercise_id IS NOT NULL THEN
    UPDATE public.exercise_library SET
      usage_count = usage_count + 1
    WHERE id = v_activity.exercise_id;
  END IF;

  RETURN v_activity;
END;
$$;

-- ============================================================================
-- JOURNAL FUNCTIONS
-- ============================================================================

-- Create a journal entry
CREATE OR REPLACE FUNCTION public.create_journal_entry(
  p_text TEXT DEFAULT NULL,
  p_prompt_responses JSONB DEFAULT NULL,
  p_tags TEXT[] DEFAULT ARRAY[]::TEXT[],
  p_trigger_tags TEXT[] DEFAULT ARRAY[]::TEXT[],
  p_activity_id UUID DEFAULT NULL,
  p_episode_id UUID DEFAULT NULL,
  p_is_private BOOLEAN DEFAULT FALSE
)
RETURNS public.journal_entries
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_entry public.journal_entries;
BEGIN
  INSERT INTO public.journal_entries (
    user_id,
    timestamp,
    entry_date,
    text,
    prompt_responses,
    tags,
    trigger_tags,
    activity_id,
    episode_id,
    is_private
  ) VALUES (
    auth.uid(),
    NOW(),
    CURRENT_DATE,
    p_text,
    p_prompt_responses,
    p_tags,
    p_trigger_tags,
    p_activity_id,
    p_episode_id,
    p_is_private
  )
  RETURNING * INTO v_entry;

  RETURN v_entry;
END;
$$;

-- Update a journal entry
CREATE OR REPLACE FUNCTION public.update_journal_entry(
  p_entry_id UUID,
  p_text TEXT DEFAULT NULL,
  p_prompt_responses JSONB DEFAULT NULL,
  p_tags TEXT[] DEFAULT NULL,
  p_trigger_tags TEXT[] DEFAULT NULL,
  p_ai_summary TEXT DEFAULT NULL,
  p_ai_suggestions TEXT[] DEFAULT NULL
)
RETURNS public.journal_entries
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_entry public.journal_entries;
BEGIN
  UPDATE public.journal_entries SET
    text = COALESCE(p_text, text),
    prompt_responses = COALESCE(p_prompt_responses, prompt_responses),
    tags = COALESCE(p_tags, tags),
    trigger_tags = COALESCE(p_trigger_tags, trigger_tags),
    ai_summary = COALESCE(p_ai_summary, ai_summary),
    ai_suggestions = COALESCE(p_ai_suggestions, ai_suggestions),
    updated_at = NOW()
  WHERE id = p_entry_id AND user_id = auth.uid()
  RETURNING * INTO v_entry;

  IF v_entry IS NULL THEN
    RAISE EXCEPTION 'Journal entry not found';
  END IF;

  RETURN v_entry;
END;
$$;

-- ============================================================================
-- PREFERENCES FUNCTIONS
-- ============================================================================

-- Update user preferences
CREATE OR REPLACE FUNCTION public.update_preferences(
  p_haptics_enabled BOOLEAN DEFAULT NULL,
  p_audio_enabled BOOLEAN DEFAULT NULL,
  p_daily_checkin_enabled BOOLEAN DEFAULT NULL,
  p_daily_checkin_time TEXT DEFAULT NULL,
  p_weekly_insights_enabled BOOLEAN DEFAULT NULL,
  p_analytics_enabled BOOLEAN DEFAULT NULL,
  p_crash_reporting_enabled BOOLEAN DEFAULT NULL
)
RETURNS public.user_preferences
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prefs public.user_preferences;
BEGIN
  -- Ensure preferences exist
  INSERT INTO public.user_preferences (user_id)
  VALUES (auth.uid())
  ON CONFLICT (user_id) DO NOTHING;

  UPDATE public.user_preferences SET
    haptics_enabled = COALESCE(p_haptics_enabled, haptics_enabled),
    audio_enabled = COALESCE(p_audio_enabled, audio_enabled),
    daily_checkin_enabled = COALESCE(p_daily_checkin_enabled, daily_checkin_enabled),
    daily_checkin_time = COALESCE(p_daily_checkin_time, daily_checkin_time),
    weekly_insights_enabled = COALESCE(p_weekly_insights_enabled, weekly_insights_enabled),
    analytics_enabled = COALESCE(p_analytics_enabled, analytics_enabled),
    crash_reporting_enabled = COALESCE(p_crash_reporting_enabled, crash_reporting_enabled),
    updated_at = NOW()
  WHERE user_id = auth.uid()
  RETURNING * INTO v_prefs;

  RETURN v_prefs;
END;
$$;

-- Get user preferences (creates default if not exists)
CREATE OR REPLACE FUNCTION public.get_preferences()
RETURNS public.user_preferences
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prefs public.user_preferences;
BEGIN
  INSERT INTO public.user_preferences (user_id)
  VALUES (auth.uid())
  ON CONFLICT (user_id) DO NOTHING;

  SELECT * INTO v_prefs
  FROM public.user_preferences
  WHERE user_id = auth.uid();

  RETURN v_prefs;
END;
$$;

-- ============================================================================
-- SAFETY PLAN FUNCTIONS
-- ============================================================================

-- Update safety plan
CREATE OR REPLACE FUNCTION public.update_safety_plan(
  p_coping_strategies JSONB DEFAULT NULL,
  p_triggers JSONB DEFAULT NULL,
  p_warning_signs TEXT[] DEFAULT NULL,
  p_values TEXT[] DEFAULT NULL
)
RETURNS public.safety_plans
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_plan public.safety_plans;
BEGIN
  -- Ensure plan exists
  INSERT INTO public.safety_plans (user_id)
  VALUES (auth.uid())
  ON CONFLICT (user_id) DO NOTHING;

  UPDATE public.safety_plans SET
    coping_strategies = COALESCE(p_coping_strategies, coping_strategies),
    triggers = COALESCE(p_triggers, triggers),
    warning_signs = COALESCE(p_warning_signs, warning_signs),
    values = COALESCE(p_values, values),
    version = version + 1,
    updated_at = NOW()
  WHERE user_id = auth.uid()
  RETURNING * INTO v_plan;

  RETURN v_plan;
END;
$$;

-- ============================================================================
-- GRANT EXECUTE PERMISSIONS
-- ============================================================================
-- Only authenticated users can execute these functions

REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM anon;

-- User profile functions
GRANT EXECUTE ON FUNCTION public.create_user_profile TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_user_profile TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_user_context TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_consent TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_last_seen TO authenticated;

-- Program functions
GRANT EXECUTE ON FUNCTION public.complete_program_day TO authenticated;
GRANT EXECUTE ON FUNCTION public.start_program TO authenticated;

-- Episode functions
GRANT EXECUTE ON FUNCTION public.create_episode TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_episode TO authenticated;
GRANT EXECUTE ON FUNCTION public.end_episode TO authenticated;

-- Activity functions
GRANT EXECUTE ON FUNCTION public.start_activity TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_activity TO authenticated;

-- Journal functions
GRANT EXECUTE ON FUNCTION public.create_journal_entry TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_journal_entry TO authenticated;

-- Preferences functions
GRANT EXECUTE ON FUNCTION public.update_preferences TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_preferences TO authenticated;

-- Safety plan functions
GRANT EXECUTE ON FUNCTION public.update_safety_plan TO authenticated;

-- Helper function (internal use)
GRANT EXECUTE ON FUNCTION public.get_time_of_day TO authenticated;
