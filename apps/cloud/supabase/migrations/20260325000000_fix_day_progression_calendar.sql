-- ============================================================================
-- FIX DAY PROGRESSION TO RESPECT CALENDAR DATES
--
-- Correct behavior:
-- 1. complete_program_day marks the day as completed but does NOT increment currentDay
-- 2. currentDay only advances when:
--    a) It's a NEW calendar day (not the same day as last activity)
--    b) AND the previous day was fully completed
-- 3. Example: Complete all 4 exercises on March 13 → stay on Day 1 on March 13
--             → On March 14, progress to Day 2
-- ============================================================================

-- Fix complete_program_day to NOT increment currentDay immediately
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
  v_current_day INTEGER;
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

  -- Get current day (don't change it!)
  v_current_day := COALESCE((v_current_progress->>'currentDay')::INTEGER, 1);

  -- Get completed days array
  SELECT ARRAY(SELECT jsonb_array_elements_text(COALESCE(v_current_progress->'completedDays', '[]'::jsonb))::INTEGER)
  INTO v_completed_days;

  -- Check if already completed
  IF p_day_number = ANY(v_completed_days) THEN
    RETURN v_current_progress;
  END IF;

  -- Add new day to completed list
  v_completed_days := array_append(v_completed_days, p_day_number);
  v_completed_days := ARRAY(SELECT DISTINCT unnest(v_completed_days) ORDER BY 1);

  -- Calculate streak (consecutive days completed)
  v_new_streak := 1;
  IF array_length(v_completed_days, 1) > 1 THEN
    FOR i IN REVERSE array_length(v_completed_days, 1)..2 LOOP
      IF v_completed_days[i] = v_completed_days[i-1] + 1 THEN
        v_new_streak := v_new_streak + 1;
      ELSE
        EXIT;
      END IF;
    END LOOP;
  END IF;

  -- Get longest streak
  v_longest_streak := GREATEST(
    COALESCE((v_current_progress->>'longestStreak')::INTEGER, 0),
    v_new_streak
  );

  -- Update progress - KEEP currentDay the same! Only mark day as completed.
  -- Day advancement happens in get_program_progress on the next calendar day.
  UPDATE public.users SET
    program_progress = jsonb_build_object(
      'currentDay', v_current_day,  -- Do NOT increment!
      'completedDays', to_jsonb(v_completed_days),
      'startedAt', COALESCE(v_current_progress->>'startedAt', NOW()::TEXT),
      'lastActivityAt', NOW(),
      'isActive', TRUE,
      'completedAt', CASE WHEN array_length(v_completed_days, 1) = 33 THEN NOW()::TEXT ELSE NULL END,
      'streak', v_new_streak,
      'longestStreak', v_longest_streak,
      'totalExercisesCompleted', COALESCE((v_current_progress->>'totalExercisesCompleted')::INTEGER, 0) + 1,
      'favoriteExerciseType', v_current_progress->>'favoriteExerciseType'
    ),
    updated_at = NOW()
  WHERE id = auth.uid()
  RETURNING program_progress INTO v_current_progress;

  RETURN v_current_progress;
END;
$$;

-- Fix get_program_progress to advance day only on new calendar day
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
  v_user_exists BOOLEAN;
BEGIN
  v_user_id := auth.uid();
  v_today := CURRENT_DATE;

  -- Check if user exists and get their progress
  SELECT
    TRUE,
    program_progress
  INTO v_user_exists, v_current_progress
  FROM public.users
  WHERE id = v_user_id;

  -- User doesn't exist at all
  IF NOT v_user_exists OR v_user_exists IS NULL THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  -- User exists but hasn't started program yet - return default progress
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

  -- Get current day
  v_current_day := COALESCE((v_current_progress->>'currentDay')::INTEGER, 1);

  -- If program is completed (day 34+), return as-is
  IF v_current_day > 33 THEN
    RETURN v_current_progress;
  END IF;

  -- Get the date of last activity
  v_last_activity_date := ((v_current_progress->>'lastActivityAt')::TIMESTAMPTZ)::DATE;

  -- If no last activity date, return as-is (first time)
  IF v_last_activity_date IS NULL THEN
    RETURN v_current_progress;
  END IF;

  -- If last activity was today, no changes needed (don't advance day yet)
  IF v_last_activity_date = v_today THEN
    RETURN v_current_progress;
  END IF;

  -- A new calendar day has started since last activity!
  -- Now check if the previous day (current_day) was fully completed
  IF public.is_day_fully_completed(v_user_id, v_current_day) THEN
    -- Previous day was completed - ADVANCE to next day (but cap at 34)
    v_current_day := LEAST(v_current_day + 1, 34);

    UPDATE public.users SET
      program_progress = v_current_progress || jsonb_build_object(
        'currentDay', v_current_day,
        'lastActivityAt', NOW()  -- Update to today so we don't re-process
      ),
      updated_at = NOW()
    WHERE id = v_user_id
    RETURNING program_progress INTO v_current_progress;
  ELSE
    -- Previous day was NOT completed - RESET to Day 1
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
