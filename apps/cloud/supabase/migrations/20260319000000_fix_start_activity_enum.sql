-- ============================================
-- Fix start_activity function enum reference
-- The function uses SET search_path TO '' but needs
-- to reference public.exercise_type explicitly
-- ============================================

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
    p_activity_type::public.exercise_type,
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

COMMENT ON FUNCTION public.start_activity IS 'Start tracking a new activity';
