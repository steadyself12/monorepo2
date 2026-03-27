-- ============================================
-- Assign meditation audio URLs for all 33 days
-- ============================================

-- Week 1 (Days 1-7): Basic mindfulness introduction
-- Already set, but ensuring consistency
UPDATE public.exercise_library
SET media_url = '/storage/v1/object/public/meditations/MINDFULNESS - 3 MINUTE MEDITATION.mp3'
WHERE type = 'meditation'
  AND day_number BETWEEN 1 AND 7;

-- Week 2 (Days 8-14): Deepening practice, clarity
-- Already set, but ensuring consistency
UPDATE public.exercise_library
SET media_url = '/storage/v1/object/public/meditations/3-minute mindfulness meditation for clarity - Flow.mp3'
WHERE type = 'meditation'
  AND day_number BETWEEN 8 AND 14;

-- Week 3 (Days 15-21): Self-compassion, just being present
UPDATE public.exercise_library
SET media_url = '/storage/v1/object/public/meditations/Take The Next 5 Minutes and Just Be (Guided Meditation).mp3'
WHERE type = 'meditation'
  AND day_number BETWEEN 15 AND 21;

-- Week 4 (Days 22-28): Working with emotions, anxiety release
UPDATE public.exercise_library
SET media_url = '/storage/v1/object/public/meditations/3 Minute Guided Breathing Meditation - Relief from Intense Anxiety.mp3'
WHERE type = 'meditation'
  AND day_number BETWEEN 22 AND 28;

-- Week 5 (Days 29-33): Integration, positive mindset, completion
UPDATE public.exercise_library
SET media_url = '/storage/v1/object/public/meditations/POSITIVE MIND in 5 Minutes Meditation.mp3'
WHERE type = 'meditation'
  AND day_number BETWEEN 29 AND 33;
