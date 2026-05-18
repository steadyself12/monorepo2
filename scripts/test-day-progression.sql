-- ============================================================================
-- TEST SCRIPT: Day Progression Logic
--
-- This script tests the Managing Anxiety day progression scenarios.
-- Run each section sequentially to simulate the user's expected behavior.
-- ============================================================================

-- ============================================================================
-- SETUP: Get your test user ID
-- ============================================================================
-- First, find your user ID (replace with your email)
SELECT id, email, display_name, program_progress
FROM public.users
WHERE email = 'ishita.lives@gmail.com';  -- Replace with actual email

-- ============================================================================
-- SCENARIO 1: Complete Day 1, verify no immediate advancement
-- ============================================================================

-- Step 1: Reset to clean state (Day 1, no completions)
-- Replace 'YOUR_USER_ID' with actual UUID
UPDATE public.users
SET program_progress = jsonb_build_object(
  'currentDay', 1,
  'completedDays', '[]'::jsonb,
  'startedAt', CURRENT_DATE::TEXT,  -- Today
  'lastActivityAt', NOW(),
  'isActive', TRUE,
  'completedAt', NULL,
  'streak', 0,
  'longestStreak', 0,
  'totalExercisesCompleted', 0,
  'favoriteExerciseType', NULL
)
WHERE id = 'cae0cbd7-9981-4243-ac0e-75aa513cd4b8';  -- Replace with actual UUID

-- Step 2: Clear any existing activities for this test
DELETE FROM public.activity_log
WHERE user_id = 'cae0cbd7-9981-4243-ac0e-75aa513cd4b8'
AND program_day IN (1, 2);

-- Step 3: Simulate completing 4 exercises on Day 1
-- (These would normally be created by start_activity and complete_activity)
INSERT INTO public.activity_log (user_id, activity_type, program_day, completed, started_at, ended_at, context, is_program_activity)
VALUES
  ('cae0cbd7-9981-4243-ac0e-75aa513cd4b8', 'journaling', 1, TRUE, NOW(), NOW(), 'managing_anxiety', TRUE),
  ('cae0cbd7-9981-4243-ac0e-75aa513cd4b8', 'breathing', 1, TRUE, NOW(), NOW(), 'managing_anxiety', TRUE),
  ('cae0cbd7-9981-4243-ac0e-75aa513cd4b8', 'meditation', 1, TRUE, NOW(), NOW(), 'managing_anxiety', TRUE),
  ('cae0cbd7-9981-4243-ac0e-75aa513cd4b8', 'reframe', 1, TRUE, NOW(), NOW(), 'managing_anxiety', TRUE);

-- Step 4: Verify is_day_fully_completed returns TRUE for Day 1
SELECT public.is_day_fully_completed('cae0cbd7-9981-4243-ac0e-75aa513cd4b8', 1) AS day_1_complete;
-- Expected: TRUE

-- Step 5: Call complete_program_day (simulates what app does after 4th exercise)
-- This should NOT advance currentDay (stays at 1)
SELECT public.complete_program_day(1);

-- Step 6: Verify currentDay is still 1
SELECT program_progress->>'currentDay' AS current_day,
       program_progress->>'completedDays' AS completed_days,
       program_progress->>'lastActivityAt' AS last_activity
FROM public.users
WHERE id = 'cae0cbd7-9981-4243-ac0e-75aa513cd4b8';
-- Expected: currentDay = 1, completedDays = [1]

-- ============================================================================
-- SCENARIO 2: Simulate next day, verify advancement to Day 2
-- ============================================================================

-- Step 7: Simulate that lastActivityAt was YESTERDAY
UPDATE public.users
SET program_progress = program_progress || jsonb_build_object(
  'lastActivityAt', (CURRENT_DATE - INTERVAL '1 day')::TEXT
)
WHERE id = 'cae0cbd7-9981-4243-ac0e-75aa513cd4b8';

-- Step 8: Call get_program_progress (simulates opening the app)
-- This should detect new day + Day 1 complete → advance to Day 2
SELECT public.get_program_progress();

-- Step 9: Verify currentDay is now 2
SELECT program_progress->>'currentDay' AS current_day,
       program_progress->>'completedDays' AS completed_days,
       program_progress->>'lastActivityAt' AS last_activity
FROM public.users
WHERE id = 'cae0cbd7-9981-4243-ac0e-75aa513cd4b8';
-- Expected: currentDay = 2

-- ============================================================================
-- SCENARIO 3: Don't complete Day 2, verify reset on next day
-- ============================================================================

-- Step 10: Simulate Day 2 with only 2 exercises (incomplete)
INSERT INTO public.activity_log (user_id, activity_type, program_day, completed, started_at, ended_at, context, is_program_activity)
VALUES
  ('cae0cbd7-9981-4243-ac0e-75aa513cd4b8', 'journaling', 2, TRUE, NOW(), NOW(), 'managing_anxiety', TRUE),
  ('cae0cbd7-9981-4243-ac0e-75aa513cd4b8', 'breathing', 2, TRUE, NOW(), NOW(), 'managing_anxiety', TRUE);
-- Only 2 exercises, not 4!

-- Step 11: Verify Day 2 is NOT fully completed
SELECT public.is_day_fully_completed('cae0cbd7-9981-4243-ac0e-75aa513cd4b8', 2) AS day_2_complete;
-- Expected: FALSE

-- Step 12: Simulate lastActivityAt was yesterday (new day arrived)
UPDATE public.users
SET program_progress = program_progress || jsonb_build_object(
  'lastActivityAt', (CURRENT_DATE - INTERVAL '1 day')::TEXT
)
WHERE id = 'cae0cbd7-9981-4243-ac0e-75aa513cd4b8';

-- Step 13: Call get_program_progress (simulates opening app on new day)
-- This should detect Day 2 incomplete → RESET to Day 1
SELECT public.get_program_progress();

-- Step 14: Verify reset to Day 1
SELECT program_progress->>'currentDay' AS current_day,
       program_progress->>'completedDays' AS completed_days,
       program_progress->>'startedAt' AS started_at,
       program_progress->>'streak' AS streak
FROM public.users
WHERE id = 'cae0cbd7-9981-4243-ac0e-75aa513cd4b8';
-- Expected: currentDay = 1, completedDays = [], startedAt = today, streak = 0

-- ============================================================================
-- CLEANUP: Remove test activities
-- ============================================================================
DELETE FROM public.activity_log
WHERE user_id = 'cae0cbd7-9981-4243-ac0e-75aa513cd4b8'
AND context = 'managing_anxiety'
AND program_day IN (1, 2);

-- ============================================================================
-- SUMMARY
-- ============================================================================
--
-- The day progression should work as follows:
--
-- 1. Complete 4/4 exercises on Day N:
--    - complete_program_day(N) is called
--    - currentDay stays at N (does NOT increment immediately)
--    - lastActivityAt is updated to NOW()
--    - Day N is added to completedDays
--
-- 2. Open app on Day N+1:
--    - get_program_progress() is called
--    - Detects lastActivityAt is different day
--    - Checks is_day_fully_completed(N)
--    - If TRUE: advance to currentDay = N+1
--    - If FALSE: reset to currentDay = 1, clear completedDays
--
