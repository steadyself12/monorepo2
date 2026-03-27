-- ============================================
-- Update meditation exercises with audio URLs
-- ============================================

-- Week 1 (Days 1-7): Mindfulness meditation
UPDATE public.exercise_library
SET media_url = '/storage/v1/object/public/meditations/week-1-mindfulness.mp3'
WHERE type = 'meditation'
  AND day_number BETWEEN 1 AND 7;

-- Week 2 (Days 8-14): Mindfulness meditation for clarity
UPDATE public.exercise_library
SET media_url = '/storage/v1/object/public/meditations/week-2-mindfulness-clarity.mp3'
WHERE type = 'meditation'
  AND day_number BETWEEN 8 AND 14;
