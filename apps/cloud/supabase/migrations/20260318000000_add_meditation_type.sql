-- ============================================
-- Add 'meditation' to exercise_type enum
-- Add meditation_config column to exercise_library
-- ============================================

-- Add 'meditation' to exercise_type enum if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'meditation' AND enumtypid = 'public.exercise_type'::regtype) THEN
    ALTER TYPE public.exercise_type ADD VALUE 'meditation';
  END IF;
END $$;

-- Add meditation_config column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'public'
                 AND table_name = 'exercise_library'
                 AND column_name = 'meditation_config') THEN
    ALTER TABLE public.exercise_library ADD COLUMN meditation_config JSONB;
  END IF;
END $$;

-- Add comment for meditation_config
COMMENT ON COLUMN public.exercise_library.meditation_config IS '{"type": "meditation", "category": "body_scan|breath_focus|visualization|loving_kindness|anxiety_release|deep_rest", "narrator": "calm_female|calm_male"}';
