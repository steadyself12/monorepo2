-- ============================================
-- Recreate exercise API functions
-- These functions may have failed to create initially
-- because they referenced types/data that didn't exist
-- ============================================

-- Drop existing functions if they exist (to recreate cleanly)
DROP FUNCTION IF EXISTS public.get_daily_exercises(INTEGER);
DROP FUNCTION IF EXISTS public.get_daily_journaling_question(INTEGER);
DROP FUNCTION IF EXISTS public.get_daily_breathing_config(INTEGER);
DROP FUNCTION IF EXISTS public.get_daily_meditation(INTEGER);

-- ============================================
-- API FUNCTION: Get daily exercises
-- ============================================

CREATE OR REPLACE FUNCTION public.get_daily_exercises(p_day_number INTEGER)
RETURNS SETOF public.exercise_library
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT *
  FROM public.exercise_library
  WHERE day_number = p_day_number
    AND is_published = true
  ORDER BY type;
END;
$$;

-- ============================================
-- API FUNCTION: Get journaling question for day
-- ============================================

CREATE OR REPLACE FUNCTION public.get_daily_journaling_question(p_day_number INTEGER)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_config JSONB;
BEGIN
  SELECT journaling_config INTO v_config
  FROM public.exercise_library
  WHERE type = 'journaling'
    AND day_number = p_day_number
    AND is_published = true
  LIMIT 1;

  RETURN COALESCE(v_config, '{}'::JSONB);
END;
$$;

-- ============================================
-- API FUNCTION: Get breathing config for day
-- ============================================

CREATE OR REPLACE FUNCTION public.get_daily_breathing_config(p_day_number INTEGER)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_config JSONB;
BEGIN
  SELECT breathing_config INTO v_config
  FROM public.exercise_library
  WHERE type = 'breathing'
    AND day_number = p_day_number
    AND is_published = true
  LIMIT 1;

  -- Default config if none found
  RETURN COALESCE(v_config, '{"pattern": "box", "inhale": 4, "hold1": 4, "exhale": 4, "hold2": 4, "cycles": 3, "haptics": true}'::JSONB);
END;
$$;

-- ============================================
-- API FUNCTION: Get meditation for day
-- ============================================

CREATE OR REPLACE FUNCTION public.get_daily_meditation(p_day_number INTEGER)
RETURNS public.exercise_library
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_meditation public.exercise_library;
BEGIN
  SELECT * INTO v_meditation
  FROM public.exercise_library
  WHERE type = 'meditation'
    AND day_number = p_day_number
    AND is_published = true
  LIMIT 1;

  RETURN v_meditation;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.get_daily_exercises(INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_daily_exercises(INTEGER) TO anon;
GRANT EXECUTE ON FUNCTION public.get_daily_journaling_question(INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_daily_journaling_question(INTEGER) TO anon;
GRANT EXECUTE ON FUNCTION public.get_daily_breathing_config(INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_daily_breathing_config(INTEGER) TO anon;
GRANT EXECUTE ON FUNCTION public.get_daily_meditation(INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_daily_meditation(INTEGER) TO anon;

COMMENT ON FUNCTION public.get_daily_exercises IS 'Get all exercises for a specific program day';
COMMENT ON FUNCTION public.get_daily_journaling_question IS 'Get the journaling question config for a day';
COMMENT ON FUNCTION public.get_daily_breathing_config IS 'Get the breathing exercise config for a day';
COMMENT ON FUNCTION public.get_daily_meditation IS 'Get the meditation exercise for a day';
