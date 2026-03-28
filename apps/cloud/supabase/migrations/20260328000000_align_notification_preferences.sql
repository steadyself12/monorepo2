-- Align notification preferences with mobile app UI
-- UI has: dailyCheckIns, groundingPrompts, mySteadyPlan
-- DB had: daily_checkin_enabled, weekly_insights_enabled (mismatched)

-- Add new notification columns (all ON by default)
ALTER TABLE public.user_preferences
ADD COLUMN IF NOT EXISTS grounding_prompts_enabled BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE public.user_preferences
ADD COLUMN IF NOT EXISTS steady_plan_enabled BOOLEAN NOT NULL DEFAULT true;

-- Change daily_checkin_enabled default to true (was false)
ALTER TABLE public.user_preferences
ALTER COLUMN daily_checkin_enabled SET DEFAULT true;

-- Update existing rows to have notifications ON
UPDATE public.user_preferences
SET
  daily_checkin_enabled = true,
  grounding_prompts_enabled = true,
  steady_plan_enabled = true
WHERE daily_checkin_enabled = false
   OR grounding_prompts_enabled = false
   OR steady_plan_enabled = false;

-- Remove weekly_insights_enabled (not used in UI)
ALTER TABLE public.user_preferences
DROP COLUMN IF EXISTS weekly_insights_enabled;

-- Add comments for clarity
COMMENT ON COLUMN public.user_preferences.daily_checkin_enabled IS 'Daily check-in notifications at 8am';
COMMENT ON COLUMN public.user_preferences.grounding_prompts_enabled IS 'Grounding prompts throughout the day (10am, 2pm, 6pm)';
COMMENT ON COLUMN public.user_preferences.steady_plan_enabled IS 'My Steady Plan reminders for 33-day program at 7pm';

-- ============================================================================
-- UPDATE DATABASE FUNCTIONS
-- ============================================================================

-- Drop old function signature (had weekly_insights_enabled instead of new params)
DROP FUNCTION IF EXISTS public.update_preferences(boolean, boolean, boolean, text, boolean, boolean, boolean);

-- Update preferences function with new notification columns
CREATE OR REPLACE FUNCTION public.update_preferences(
  p_haptics_enabled BOOLEAN DEFAULT NULL,
  p_audio_enabled BOOLEAN DEFAULT NULL,
  p_daily_checkin_enabled BOOLEAN DEFAULT NULL,
  p_daily_checkin_time TEXT DEFAULT NULL,
  p_grounding_prompts_enabled BOOLEAN DEFAULT NULL,
  p_steady_plan_enabled BOOLEAN DEFAULT NULL,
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
    grounding_prompts_enabled = COALESCE(p_grounding_prompts_enabled, grounding_prompts_enabled),
    steady_plan_enabled = COALESCE(p_steady_plan_enabled, steady_plan_enabled),
    analytics_enabled = COALESCE(p_analytics_enabled, analytics_enabled),
    crash_reporting_enabled = COALESCE(p_crash_reporting_enabled, crash_reporting_enabled),
    updated_at = NOW()
  WHERE user_id = auth.uid()
  RETURNING * INTO v_prefs;

  RETURN v_prefs;
END;
$$;

-- get_preferences doesn't need changes - it returns all columns automatically
