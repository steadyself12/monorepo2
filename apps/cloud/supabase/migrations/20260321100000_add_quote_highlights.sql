-- ============================================
-- Add quoteHighlight to journaling_config
-- This allows each journaling exercise to have
-- a specific word highlighted in its quote
-- ============================================

-- Update all 33 journaling exercises with quote highlights
UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "you"}'::jsonb
WHERE type = 'journaling' AND day_number = 1;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "moment"}'::jsonb
WHERE type = 'journaling' AND day_number = 2;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "feeling"}'::jsonb
WHERE type = 'journaling' AND day_number = 3;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "step"}'::jsonb
WHERE type = 'journaling' AND day_number = 4;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "listened"}'::jsonb
WHERE type = 'journaling' AND day_number = 5;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "wave"}'::jsonb
WHERE type = 'journaling' AND day_number = 6;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "progress"}'::jsonb
WHERE type = 'journaling' AND day_number = 7;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "sky"}'::jsonb
WHERE type = 'journaling' AND day_number = 8;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "peace"}'::jsonb
WHERE type = 'journaling' AND day_number = 9;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "kindness"}'::jsonb
WHERE type = 'journaling' AND day_number = 10;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "peace"}'::jsonb
WHERE type = 'journaling' AND day_number = 11;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "found"}'::jsonb
WHERE type = 'journaling' AND day_number = 12;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "rest"}'::jsonb
WHERE type = 'journaling' AND day_number = 13;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "grace"}'::jsonb
WHERE type = 'journaling' AND day_number = 14;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "alone"}'::jsonb
WHERE type = 'journaling' AND day_number = 15;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "bridges"}'::jsonb
WHERE type = 'journaling' AND day_number = 16;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "gifts"}'::jsonb
WHERE type = 'journaling' AND day_number = 17;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "lightening"}'::jsonb
WHERE type = 'journaling' AND day_number = 18;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "sacred"}'::jsonb
WHERE type = 'journaling' AND day_number = 19;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "yourself"}'::jsonb
WHERE type = 'journaling' AND day_number = 20;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "connection"}'::jsonb
WHERE type = 'journaling' AND day_number = 21;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "clearer"}'::jsonb
WHERE type = 'journaling' AND day_number = 22;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "listen"}'::jsonb
WHERE type = 'journaling' AND day_number = 23;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "becoming"}'::jsonb
WHERE type = 'journaling' AND day_number = 24;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "matters"}'::jsonb
WHERE type = 'journaling' AND day_number = 25;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "growing"}'::jsonb
WHERE type = 'journaling' AND day_number = 26;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "story"}'::jsonb
WHERE type = 'journaling' AND day_number = 27;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "practice"}'::jsonb
WHERE type = 'journaling' AND day_number = 28;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "overcome"}'::jsonb
WHERE type = 'journaling' AND day_number = 29;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "resilience"}'::jsonb
WHERE type = 'journaling' AND day_number = 30;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "stronger"}'::jsonb
WHERE type = 'journaling' AND day_number = 31;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "ready"}'::jsonb
WHERE type = 'journaling' AND day_number = 32;

UPDATE public.exercise_library
SET journaling_config = journaling_config || '{"quoteHighlight": "enough"}'::jsonb
WHERE type = 'journaling' AND day_number = 33;
