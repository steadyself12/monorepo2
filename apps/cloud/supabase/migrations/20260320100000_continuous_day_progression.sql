-- ============================================================================
-- CONTINUOUS DAY PROGRESSION LOGIC
--
-- Day progression rules:
-- 1. Day 1 = signup date (startedAt)
-- 2. User must complete 4/4 exercises each calendar day
-- 3. If user misses completing all 4 exercises on any day, reset to Day 1
-- 4. Must be a continuous 33-day streak with no gaps
-- ============================================================================

-- Function to check if a specific program day has all 4 exercises completed
CREATE OR REPLACE FUNCTION public.is_day_fully_completed(
  p_user_id UUID,
  p_program_day INTEGER
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_completed_types INTEGER;
BEGIN
  SELECT COUNT(DISTINCT activity_type)
  INTO v_completed_types
  FROM public.activity_log
  WHERE user_id = p_user_id
    AND program_day = p_program_day
    AND completed = TRUE;

  RETURN v_completed_types >= 4;
END;
$$;

-- Function to get and update program progress with continuous day logic
-- This should be called when the app opens to ensure correct day calculation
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
  v_last_activity_at TIMESTAMPTZ;
  v_current_day INTEGER;
  v_expected_day INTEGER;
  v_today DATE;
  v_start_date DATE;
  v_needs_reset BOOLEAN := FALSE;
  v_check_day INTEGER;
  v_check_date DATE;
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

  v_start_date := v_started_at::DATE;

  -- Calculate expected day based on calendar (1-indexed)
  -- Day 1 = start date, Day 2 = start date + 1, etc.
  v_expected_day := (v_today - v_start_date) + 1;

  -- If we're still on Day 1 (same day as signup), no reset needed
  IF v_expected_day <= 1 THEN
    RETURN v_current_progress;
  END IF;

  -- Check all previous days (from Day 1 to yesterday) were fully completed
  -- We only need to check if there are any gaps
  FOR v_check_day IN 1..(v_expected_day - 1) LOOP
    IF NOT public.is_day_fully_completed(v_user_id, v_check_day) THEN
      v_needs_reset := TRUE;
      EXIT;
    END IF;
  END LOOP;

  -- If any day was missed, reset the program
  IF v_needs_reset THEN
    UPDATE public.users SET
      program_progress = jsonb_build_object(
        'currentDay', 1,
        'completedDays', '[]'::jsonb,
        'startedAt', v_today::TEXT,  -- Reset start date to today
        'lastActivityAt', v_current_progress->>'lastActivityAt',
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

    RETURN v_current_progress;
  END IF;

  -- No reset needed - update currentDay if needed based on calendar
  -- Current day should be: min(expected_day, 33) but only if previous day was completed
  IF v_expected_day > v_current_day THEN
    -- Check if yesterday (current_day) was fully completed
    IF public.is_day_fully_completed(v_user_id, v_current_day) THEN
      -- Advance to expected day (but cap at 33)
      v_current_day := LEAST(v_expected_day, 33);

      UPDATE public.users SET
        program_progress = v_current_progress || jsonb_build_object('currentDay', v_current_day),
        updated_at = NOW()
      WHERE id = v_user_id
      RETURNING program_progress INTO v_current_progress;
    END IF;
  END IF;

  RETURN v_current_progress;
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION public.is_day_fully_completed TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_program_progress TO authenticated;
