-- ============================================================================
-- FIX DAY PROGRESSION LOGIC
--
-- Day progression rules:
-- 1. Day only advances when user completes 4/4 exercises (via complete_program_day)
-- 2. On app open, if new calendar day and previous day wasn't completed → reset to Day 1
-- 3. No auto-advance based on calendar time
-- ============================================================================

-- Drop and recreate the function with corrected logic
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
  v_needs_reset BOOLEAN := FALSE;
BEGIN
  v_user_id := auth.uid();
  v_today := CURRENT_DATE;

  -- Get current progress
  SELECT program_progress INTO v_current_progress
  FROM public.users
  WHERE id = v_user_id;

  IF v_current_progress IS NULL THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  -- If program hasn't started yet, return as-is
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
  IF v_last_activity_date = v_today THEN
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
        'longestStreak', (v_current_progress->>'longestStreak')::INTEGER,  -- Keep longest streak
        'totalExercisesCompleted', (v_current_progress->>'totalExercisesCompleted')::INTEGER,  -- Keep total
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
