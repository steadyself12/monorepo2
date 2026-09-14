-- ============================================================================
-- FIX USER EXISTS CHECK IN GET_PROGRAM_PROGRESS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_program_progress()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID;
  v_current_progress JSONB;
  v_started_at TIMESTAMPTZ;
  v_last_activity_date DATE;
  v_current_day INTEGER;
  v_today DATE;
  v_row_count INTEGER;
BEGIN
  v_user_id := auth.uid();
  v_today := CURRENT_DATE;

  -- Check if user exists and get their progress
  SELECT program_progress
  INTO v_current_progress
  FROM public.users
  WHERE id = v_user_id;

  -- Check if we found a row
  GET DIAGNOSTICS v_row_count = ROW_COUNT;

  -- User doesn't exist at all
  IF v_row_count = 0 THEN
    -- Return default progress instead of throwing error
    -- This handles the case where auth exists but user row hasn't been created yet
    RETURN jsonb_build_object(
      'currentDay', 1,
      'completedDays', '[]'::jsonb,
      'startedAt', NULL,
      'lastActivityAt', NULL,
      'isActive', FALSE,
      'completedAt', NULL,
      'streak', 0,
      'longestStreak', 0,
      'totalExercisesCompleted', 0,
      'favoriteExerciseType', NULL
    );
  END IF;

  -- User exists but program_progress is NULL - return default
  IF v_current_progress IS NULL THEN
    RETURN jsonb_build_object(
      'currentDay', 1,
      'completedDays', '[]'::jsonb,
      'startedAt', NULL,
      'lastActivityAt', NULL,
      'isActive', FALSE,
      'completedAt', NULL,
      'streak', 0,
      'longestStreak', 0,
      'totalExercisesCompleted', 0,
      'favoriteExerciseType', NULL
    );
  END IF;

  -- If program hasn't started yet (startedAt is null), return as-is
  v_started_at := (v_current_progress->>'startedAt')::TIMESTAMPTZ;
  IF v_started_at IS NULL THEN
    RETURN v_current_progress;
  END IF;

  -- If program is completed (day 34+), return as-is
  v_current_day := (v_current_progress->>'currentDay')::INTEGER;
  IF v_current_day > 33 THEN
    RETURN v_current_progress;
  END IF;

  -- Get the date of last activity
  v_last_activity_date := ((v_current_progress->>'lastActivityAt')::TIMESTAMPTZ)::DATE;

  -- If last activity was today, no reset check needed
  IF v_last_activity_date IS NOT NULL AND v_last_activity_date = v_today THEN
    RETURN v_current_progress;
  END IF;

  -- If no last activity date, return as-is (first time)
  IF v_last_activity_date IS NULL THEN
    RETURN v_current_progress;
  END IF;

  -- A new calendar day has started since last activity
  -- Check if the current day was fully completed before the day changed
  IF NOT public.is_day_fully_completed(v_user_id, v_current_day) THEN
    -- Current day was not completed - reset to Day 1
    UPDATE public.users SET
      program_progress = jsonb_build_object(
        'currentDay', 1,
        'completedDays', '[]'::jsonb,
        'startedAt', v_today::TEXT,  -- Reset start date to today
        'lastActivityAt', NOW(),
        'isActive', TRUE,
        'completedAt', NULL,
        'streak', 0,
        'longestStreak', COALESCE((v_current_progress->>'longestStreak')::INTEGER, 0),
        'totalExercisesCompleted', COALESCE((v_current_progress->>'totalExercisesCompleted')::INTEGER, 0),
        'favoriteExerciseType', v_current_progress->>'favoriteExerciseType'
      ),
      updated_at = NOW()
    WHERE id = v_user_id
    RETURNING program_progress INTO v_current_progress;
  END IF;

  RETURN v_current_progress;
END;
$$;

-- Notify PostgREST to reload schema
NOTIFY pgrst, 'reload schema';
