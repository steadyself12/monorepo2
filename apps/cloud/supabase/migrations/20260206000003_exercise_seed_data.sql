-- ============================================
-- Exercise Library Seed Data
-- 33-Day Managing Anxiety Program
-- ============================================

-- Clear existing data (if re-running)
DELETE FROM public.exercise_library WHERE day_number IS NOT NULL;

-- ============================================
-- JOURNALING EXERCISES (Days 1-33)
-- Daily micro-journaling with "question of the day"
-- ============================================

INSERT INTO public.exercise_library (type, title, description, duration_minutes, difficulty, day_number, program_level, is_published, journaling_config) VALUES
-- Week 1: Gratitude & Awareness
('journaling', 'Gratitude Check-In', 'Notice the small good things in your day', 5, 'beginner', 1, 1, true,
 '{"promptType": "single", "question": "What are you", "highlightedWord": "grateful", "suffix": "for today?", "quote": "It''s easy to miss the quiet good things. Today you noticed them."}'),

('journaling', 'Present Moment', 'Anchor yourself in the now', 5, 'beginner', 2, 1, true,
 '{"promptType": "single", "question": "What do you", "highlightedWord": "notice", "suffix": "right now?", "quote": "This moment is the only one that truly exists. You chose to be here."}'),

('journaling', 'Comfort Reflection', 'Identify sources of comfort', 5, 'beginner', 3, 1, true,
 '{"promptType": "single", "question": "What makes you feel", "highlightedWord": "safe", "suffix": "today?", "quote": "Safety isn''t a place—it''s a feeling you can carry with you."}'),

('journaling', 'Small Wins', 'Celebrate tiny victories', 5, 'beginner', 4, 1, true,
 '{"promptType": "single", "question": "What small thing did you", "highlightedWord": "accomplish", "suffix": "today?", "quote": "Every mountain is climbed one step at a time."}'),

('journaling', 'Body Awareness', 'Connect with your physical self', 5, 'beginner', 5, 1, true,
 '{"promptType": "single", "question": "How does your body", "highlightedWord": "feel", "suffix": "right now?", "quote": "Your body speaks in whispers. Today you listened."}'),

('journaling', 'Kindness Received', 'Notice acts of care', 5, 'beginner', 6, 1, true,
 '{"promptType": "single", "question": "What kindness did you", "highlightedWord": "receive", "suffix": "today?", "quote": "Kindness ripples outward. You are part of that wave."}'),

('journaling', 'Week Reflection', 'Look back at your first week', 5, 'beginner', 7, 1, true,
 '{"promptType": "single", "question": "What did you", "highlightedWord": "learn", "suffix": "about yourself this week?", "quote": "A week of small steps is still a week of progress."}'),

-- Week 2: Emotions & Acceptance
('journaling', 'Emotional Weather', 'Name your inner climate', 5, 'beginner', 8, 1, true,
 '{"promptType": "single", "question": "If your emotions were weather, what would today", "highlightedWord": "look", "suffix": "like?", "quote": "All weather passes. You are the sky, not the storm."}'),

('journaling', 'Letting Go', 'Release what no longer serves', 5, 'beginner', 9, 1, true,
 '{"promptType": "single", "question": "What would you like to", "highlightedWord": "release", "suffix": "today?", "quote": "Letting go isn''t giving up. It''s making room for peace."}'),

('journaling', 'Self-Compassion', 'Speak kindly to yourself', 5, 'beginner', 10, 1, true,
 '{"promptType": "single", "question": "What would you say to a friend who felt like", "highlightedWord": "you", "suffix": "do right now?", "quote": "You deserve the same kindness you give to others."}'),

('journaling', 'Energy Check', 'Assess your inner battery', 5, 'beginner', 11, 1, true,
 '{"promptType": "single", "question": "What is", "highlightedWord": "draining", "suffix": "your energy lately?", "quote": "Knowing what drains you is the first step to protecting your peace."}'),

('journaling', 'Joy Spotting', 'Find moments of lightness', 5, 'beginner', 12, 1, true,
 '{"promptType": "single", "question": "What brought you unexpected", "highlightedWord": "joy", "suffix": "recently?", "quote": "Joy often hides in ordinary moments. You found it."}'),

('journaling', 'Worry Release', 'Name and release worries', 5, 'beginner', 13, 1, true,
 '{"promptType": "single", "question": "What worry would you like to", "highlightedWord": "set down", "suffix": "for today?", "quote": "You can pick it up again tomorrow. For now, rest."}'),

('journaling', 'Week 2 Integration', 'Reflect on emotional growth', 5, 'beginner', 14, 1, true,
 '{"promptType": "single", "question": "How has your relationship with your emotions", "highlightedWord": "shifted", "suffix": "this week?", "quote": "Emotions are visitors. You are learning to greet them with grace."}'),

-- Week 3: Relationships & Connection
('journaling', 'Support System', 'Identify your people', 5, 'intermediate', 15, 3, true,
 '{"promptType": "single", "question": "Who in your life makes you feel", "highlightedWord": "understood", "suffix": "?", "quote": "Connection is the antidote to anxiety. You are not alone."}'),

('journaling', 'Boundary Reflection', 'Consider your limits', 5, 'intermediate', 16, 3, true,
 '{"promptType": "single", "question": "Where might you need a stronger", "highlightedWord": "boundary", "suffix": "?", "quote": "Boundaries are not walls—they are bridges to healthier relationships."}'),

('journaling', 'Gratitude for Others', 'Appreciate your connections', 5, 'intermediate', 17, 3, true,
 '{"promptType": "single", "question": "Who are you", "highlightedWord": "thankful", "suffix": "for today?", "quote": "The people in our lives are gifts. You noticed yours."}'),

('journaling', 'Communication Check', 'Reflect on expression', 5, 'intermediate', 18, 3, true,
 '{"promptType": "single", "question": "What do you wish you could", "highlightedWord": "say", "suffix": "to someone?", "quote": "Unspoken words carry weight. Consider lightening your load."}'),

('journaling', 'Alone Time', 'Value solitude', 5, 'intermediate', 19, 3, true,
 '{"promptType": "single", "question": "How do you feel when you''re", "highlightedWord": "alone", "suffix": "?", "quote": "Solitude is not loneliness. It can be sacred space."}'),

('journaling', 'Forgiveness', 'Release resentment', 5, 'intermediate', 20, 3, true,
 '{"promptType": "single", "question": "Is there anything you''re ready to", "highlightedWord": "forgive", "suffix": "?", "quote": "Forgiveness is a gift you give yourself."}'),

('journaling', 'Week 3 Connection', 'Relationship insights', 5, 'intermediate', 21, 3, true,
 '{"promptType": "single", "question": "What have you learned about", "highlightedWord": "connection", "suffix": "this week?", "quote": "We are wired for connection. You are learning to honor that need."}'),

-- Week 4: Purpose & Values
('journaling', 'Core Values', 'Identify what matters most', 5, 'intermediate', 22, 3, true,
 '{"promptType": "single", "question": "What", "highlightedWord": "matters", "suffix": "most to you in life?", "quote": "When you know your values, decisions become clearer."}'),

('journaling', 'Meaningful Moments', 'Find purpose in daily life', 5, 'intermediate', 23, 3, true,
 '{"promptType": "single", "question": "When did you feel most", "highlightedWord": "alive", "suffix": "recently?", "quote": "Purpose often whispers. You are learning to listen."}'),

('journaling', 'Future Self', 'Envision who you''re becoming', 5, 'intermediate', 24, 3, true,
 '{"promptType": "single", "question": "What would your future self", "highlightedWord": "thank", "suffix": "you for doing today?", "quote": "Every choice shapes who you are becoming."}'),

('journaling', 'Contribution', 'How you add value', 5, 'intermediate', 25, 3, true,
 '{"promptType": "single", "question": "How did you", "highlightedWord": "help", "suffix": "someone recently?", "quote": "Your presence matters more than you know."}'),

('journaling', 'Growth Areas', 'Acknowledge development', 5, 'intermediate', 26, 3, true,
 '{"promptType": "single", "question": "In what area have you", "highlightedWord": "grown", "suffix": "lately?", "quote": "Growth is rarely visible day to day. But you are growing."}'),

('journaling', 'Legacy Thinking', 'What you want to leave behind', 5, 'intermediate', 27, 3, true,
 '{"promptType": "single", "question": "How do you want to be", "highlightedWord": "remembered", "suffix": "?", "quote": "You are writing your story with each choice you make."}'),

('journaling', 'Week 4 Purpose', 'Values integration', 5, 'intermediate', 28, 3, true,
 '{"promptType": "single", "question": "How are your daily actions", "highlightedWord": "aligned", "suffix": "with your values?", "quote": "Living your values is a practice, not a destination."}'),

-- Week 5: Integration & Resilience
('journaling', 'Strength Recognition', 'Acknowledge your resilience', 5, 'advanced', 29, 5, true,
 '{"promptType": "single", "question": "What", "highlightedWord": "strength", "suffix": "have you discovered in yourself?", "quote": "You are stronger than you knew. Now you know."}'),

('journaling', 'Challenge Reframe', 'Find opportunity in difficulty', 5, 'advanced', 30, 5, true,
 '{"promptType": "single", "question": "What challenge has become a", "highlightedWord": "teacher", "suffix": "for you?", "quote": "Challenges are disguised gifts. You are unwrapping yours."}'),

('journaling', 'Celebration', 'Honor your journey', 5, 'advanced', 31, 5, true,
 '{"promptType": "single", "question": "What about your journey do you want to", "highlightedWord": "celebrate", "suffix": "?", "quote": "You showed up for yourself, day after day. That is worthy of celebration."}'),

('journaling', 'Wisdom Gained', 'Capture your insights', 5, 'advanced', 32, 5, true,
 '{"promptType": "single", "question": "What", "highlightedWord": "wisdom", "suffix": "would you share with someone starting this journey?", "quote": "Your experience has given you wisdom to share."}'),

('journaling', 'Continuing Forward', 'Set intentions for the future', 5, 'advanced', 33, 5, true,
 '{"promptType": "single", "question": "How will you continue to", "highlightedWord": "nurture", "suffix": "your steady self?", "quote": "This is not an ending. It is a new beginning. Your steady self awaits."}');

-- ============================================
-- BREATHING EXERCISES
-- Box breathing with haptics
-- ============================================

INSERT INTO public.exercise_library (type, title, description, duration_minutes, difficulty, day_number, program_level, is_published, breathing_config) VALUES
('breathing', 'Box Breathing Intro', 'Learn the foundation of calm breathing', 3, 'beginner', 1, 1, true,
 '{"pattern": "box", "inhale": 4, "hold1": 4, "exhale": 4, "hold2": 4, "cycles": 3, "haptics": true}'),

('breathing', 'Extended Box', 'Deepen your practice', 4, 'beginner', 8, 1, true,
 '{"pattern": "box", "inhale": 4, "hold1": 4, "exhale": 4, "hold2": 4, "cycles": 4, "haptics": true}'),

('breathing', 'Calming Breath', 'Longer exhale for relaxation', 4, 'intermediate', 15, 3, true,
 '{"pattern": "relaxing", "inhale": 4, "hold1": 2, "exhale": 6, "hold2": 2, "cycles": 4, "haptics": true}'),

('breathing', 'Deep Practice', 'Advanced box breathing', 5, 'intermediate', 22, 3, true,
 '{"pattern": "box", "inhale": 5, "hold1": 5, "exhale": 5, "hold2": 5, "cycles": 4, "haptics": true}'),

('breathing', 'Master Breath', 'Full integration', 6, 'advanced', 29, 5, true,
 '{"pattern": "box", "inhale": 6, "hold1": 6, "exhale": 6, "hold2": 6, "cycles": 4, "haptics": true}');

-- ============================================
-- MEDITATION EXERCISES
-- Guided meditation library
-- ============================================

INSERT INTO public.exercise_library (type, title, description, duration_minutes, difficulty, day_number, program_level, is_published, media_url, media_type, meditation_config) VALUES
('meditation', 'Body Scan Basics', 'A gentle introduction to body awareness', 5, 'beginner', 3, 1, true,
 NULL, 'audio', '{"type": "meditation", "category": "body_scan", "narrator": "calm_female"}'),

('meditation', 'Breath Awareness', 'Focus on the rhythm of your breath', 5, 'beginner', 6, 1, true,
 NULL, 'audio', '{"type": "meditation", "category": "breath_focus", "narrator": "calm_female"}'),

('meditation', 'Safe Place Visualization', 'Create your inner sanctuary', 7, 'beginner', 10, 1, true,
 NULL, 'audio', '{"type": "meditation", "category": "visualization", "narrator": "calm_male"}'),

('meditation', 'Loving Kindness', 'Cultivate compassion for yourself and others', 8, 'intermediate', 17, 3, true,
 NULL, 'audio', '{"type": "meditation", "category": "loving_kindness", "narrator": "calm_female"}'),

('meditation', 'Anxiety Release', 'Let go of tension and worry', 10, 'intermediate', 24, 3, true,
 NULL, 'audio', '{"type": "meditation", "category": "anxiety_release", "narrator": "calm_male"}'),

('meditation', 'Deep Rest', 'Profound relaxation and restoration', 15, 'advanced', 31, 5, true,
 NULL, 'audio', '{"type": "meditation", "category": "deep_rest", "narrator": "calm_female"}');

-- ============================================
-- REFRAME/GROUNDING EXERCISES
-- 5-4-3-2-1 method
-- ============================================

INSERT INTO public.exercise_library (type, title, description, duration_minutes, difficulty, day_number, program_level, is_published, reframe_config) VALUES
('reframe', '5-4-3-2-1 Introduction', 'Learn the grounding technique', 5, 'beginner', 5, 1, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),

('reframe', 'Quick Ground', 'Rapid grounding when needed', 3, 'beginner', 12, 1, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),

('reframe', 'Deep Grounding', 'Thorough sensory awareness', 7, 'intermediate', 19, 3, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),

('reframe', 'Grounding Mastery', 'Integrate grounding into daily life', 5, 'advanced', 26, 5, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}');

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
  -- Find the most recent breathing exercise for this day or earlier
  SELECT breathing_config INTO v_config
  FROM public.exercise_library
  WHERE type = 'breathing'
    AND day_number <= p_day_number
    AND is_published = true
  ORDER BY day_number DESC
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
  -- Find the most recent meditation for this day or earlier
  SELECT * INTO v_meditation
  FROM public.exercise_library
  WHERE type = 'meditation'
    AND day_number <= p_day_number
    AND is_published = true
  ORDER BY day_number DESC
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
