-- ============================================
-- Fix meditation URLs to match actual uploaded file names
-- ============================================

-- Week 1 (Days 1-7): MINDFULNESS - 3 MINUTE MEDITATION.mp3
UPDATE public.exercise_library
SET media_url = '/storage/v1/object/public/meditations/MINDFULNESS - 3 MINUTE MEDITATION.mp3'
WHERE type = 'meditation'
  AND day_number BETWEEN 1 AND 7;

-- Week 2 (Days 8-14): 3-minute mindfulness meditation for clarity - Flow.mp3
UPDATE public.exercise_library
SET media_url = '/storage/v1/object/public/meditations/3-minute mindfulness meditation for clarity - Flow.mp3'
WHERE type = 'meditation'
  AND day_number BETWEEN 8 AND 14;
