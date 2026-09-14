-- ============================================
-- Remove the Confidence Garden
--
-- Replaced in the app by Mindfulness Sounds, which reuses the existing
-- `meditation` exercise slot (exercise_library.media_url) and needs no schema
-- of its own. Everything the garden created is dropped here.
--
-- DESTRUCTIVE: garden_items and confidence_completions hold per-user history —
-- the plants people grew. This permanently deletes them. There is no undo short
-- of a database restore; take a backup before running it.
--
-- Note: the `meditation` value in the exercise_type enum is deliberately kept.
-- Mindfulness Sounds still logs to that slot in activity_log, so the 33-day
-- program and the existing analytics funnel keep working.
-- ============================================

-- Log what is about to be destroyed.
DO $$
DECLARE
  plants BIGINT;
  completions BIGINT;
BEGIN
  SELECT count(*) INTO plants FROM public.garden_items;
  SELECT count(*) INTO completions FROM public.confidence_completions;
  RAISE NOTICE 'Dropping garden: % plants, % completions', plants, completions;
EXCEPTION
  WHEN undefined_table THEN
    RAISE NOTICE 'Garden tables not present; nothing to count.';
END $$;

-- ---- Functions (drop before the types they depend on) ----
DROP FUNCTION IF EXISTS public.get_garden();
DROP FUNCTION IF EXISTS public.complete_confidence_action(UUID, INTEGER);
DROP FUNCTION IF EXISTS public.get_daily_confidence_actions(INTEGER, INTEGER);
DROP FUNCTION IF EXISTS public.garden_totals();
DROP FUNCTION IF EXISTS public.next_growth_stage(public.growth_stage);
DROP FUNCTION IF EXISTS public.pick_plant_type(public.confidence_category, INTEGER);

-- ---- Tables (CASCADE clears their policies, indexes and triggers) ----
DROP TABLE IF EXISTS public.confidence_completions CASCADE;
DROP TABLE IF EXISTS public.garden_items CASCADE;
DROP TABLE IF EXISTS public.confidence_actions CASCADE;

-- ---- Enums (nothing references them once the tables are gone) ----
DROP TYPE IF EXISTS public.growth_stage;
DROP TYPE IF EXISTS public.confidence_category;
