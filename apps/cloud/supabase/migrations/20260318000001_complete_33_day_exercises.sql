-- ============================================
-- Complete 33-Day Exercise Library
-- Fills in all missing days for breathing, meditation, and reframe
-- Ensures progressive difficulty throughout the program
-- Requires: 20260318000000_add_meditation_type.sql (adds meditation enum value and column)
-- ============================================

-- Clean up incomplete exercise entries (keep journaling as it's complete)
DELETE FROM public.exercise_library
WHERE type::text IN ('breathing', 'meditation', 'refocus', 'reframe')
AND day_number IS NOT NULL;

-- ============================================
-- BREATHING EXERCISES - All 33 Days
-- Progressive box breathing with increasing duration
-- ============================================

INSERT INTO public.exercise_library (type, title, description, duration_minutes, difficulty, day_number, program_level, is_published, breathing_config) VALUES
-- Week 1: Foundation (Days 1-7) - Basic 4-4-4-4 pattern
('breathing', 'Box Breathing Intro', 'Learn the foundation of calm breathing', 3, 'beginner', 1, 1, true,
 '{"pattern": "box", "inhale": 4, "hold1": 4, "exhale": 4, "hold2": 4, "cycles": 3, "haptics": true}'),
('breathing', 'Finding Your Rhythm', 'Build consistency with your breath', 3, 'beginner', 2, 1, true,
 '{"pattern": "box", "inhale": 4, "hold1": 4, "exhale": 4, "hold2": 4, "cycles": 3, "haptics": true}'),
('breathing', 'Breath as Anchor', 'Use breath to ground yourself', 3, 'beginner', 3, 1, true,
 '{"pattern": "box", "inhale": 4, "hold1": 4, "exhale": 4, "hold2": 4, "cycles": 3, "haptics": true}'),
('breathing', 'Steady Breathing', 'Maintain a steady rhythm', 3, 'beginner', 4, 1, true,
 '{"pattern": "box", "inhale": 4, "hold1": 4, "exhale": 4, "hold2": 4, "cycles": 3, "haptics": true}'),
('breathing', 'Deepening Practice', 'Go deeper with each breath', 4, 'beginner', 5, 1, true,
 '{"pattern": "box", "inhale": 4, "hold1": 4, "exhale": 4, "hold2": 4, "cycles": 4, "haptics": true}'),
('breathing', 'Building Endurance', 'Extend your practice', 4, 'beginner', 6, 1, true,
 '{"pattern": "box", "inhale": 4, "hold1": 4, "exhale": 4, "hold2": 4, "cycles": 4, "haptics": true}'),
('breathing', 'Week One Completion', 'Celebrate your first week', 4, 'beginner', 7, 1, true,
 '{"pattern": "box", "inhale": 4, "hold1": 4, "exhale": 4, "hold2": 4, "cycles": 4, "haptics": true}'),

-- Week 2: Building (Days 8-14) - 4 cycles
('breathing', 'Extended Box', 'Deepen your practice', 4, 'beginner', 8, 1, true,
 '{"pattern": "box", "inhale": 4, "hold1": 4, "exhale": 4, "hold2": 4, "cycles": 4, "haptics": true}'),
('breathing', 'Mindful Breathing', 'Focus on each breath fully', 4, 'beginner', 9, 1, true,
 '{"pattern": "box", "inhale": 4, "hold1": 4, "exhale": 4, "hold2": 4, "cycles": 4, "haptics": true}'),
('breathing', 'Calm Under Pressure', 'Use breath to find calm', 4, 'beginner', 10, 1, true,
 '{"pattern": "box", "inhale": 4, "hold1": 4, "exhale": 4, "hold2": 4, "cycles": 4, "haptics": true}'),
('breathing', 'Steady and Strong', 'Build inner strength', 4, 'beginner', 11, 1, true,
 '{"pattern": "box", "inhale": 4, "hold1": 4, "exhale": 4, "hold2": 4, "cycles": 4, "haptics": true}'),
('breathing', 'Breath Awareness', 'Notice subtleties in your breath', 4, 'beginner', 12, 1, true,
 '{"pattern": "box", "inhale": 4, "hold1": 4, "exhale": 4, "hold2": 4, "cycles": 4, "haptics": true}'),
('breathing', 'Releasing Tension', 'Let go with each exhale', 4, 'beginner', 13, 1, true,
 '{"pattern": "box", "inhale": 4, "hold1": 4, "exhale": 4, "hold2": 4, "cycles": 4, "haptics": true}'),
('breathing', 'Two Week Milestone', 'Two weeks of consistent practice', 4, 'beginner', 14, 1, true,
 '{"pattern": "box", "inhale": 4, "hold1": 4, "exhale": 4, "hold2": 4, "cycles": 4, "haptics": true}'),

-- Week 3: Intermediate (Days 15-21) - Relaxing pattern
('breathing', 'Calming Breath', 'Longer exhale for relaxation', 4, 'intermediate', 15, 3, true,
 '{"pattern": "relaxing", "inhale": 4, "hold1": 2, "exhale": 6, "hold2": 2, "cycles": 4, "haptics": true}'),
('breathing', 'Extended Exhale', 'Release completely', 4, 'intermediate', 16, 3, true,
 '{"pattern": "relaxing", "inhale": 4, "hold1": 2, "exhale": 6, "hold2": 2, "cycles": 4, "haptics": true}'),
('breathing', 'Soothing Rhythm', 'Find your calming rhythm', 4, 'intermediate', 17, 3, true,
 '{"pattern": "relaxing", "inhale": 4, "hold1": 2, "exhale": 6, "hold2": 2, "cycles": 4, "haptics": true}'),
('breathing', 'Deep Relaxation', 'Profound calm through breath', 5, 'intermediate', 18, 3, true,
 '{"pattern": "relaxing", "inhale": 4, "hold1": 2, "exhale": 6, "hold2": 2, "cycles": 5, "haptics": true}'),
('breathing', 'Peaceful Breathing', 'Cultivate inner peace', 5, 'intermediate', 19, 3, true,
 '{"pattern": "relaxing", "inhale": 4, "hold1": 2, "exhale": 6, "hold2": 2, "cycles": 5, "haptics": true}'),
('breathing', 'Anxiety Release', 'Breathe out worry', 5, 'intermediate', 20, 3, true,
 '{"pattern": "relaxing", "inhale": 4, "hold1": 2, "exhale": 6, "hold2": 2, "cycles": 5, "haptics": true}'),
('breathing', 'Three Week Achievement', 'Three weeks of growth', 5, 'intermediate', 21, 3, true,
 '{"pattern": "relaxing", "inhale": 4, "hold1": 2, "exhale": 6, "hold2": 2, "cycles": 5, "haptics": true}'),

-- Week 4: Advanced Box (Days 22-28) - 5-5-5-5 pattern
('breathing', 'Deep Practice', 'Advanced box breathing', 5, 'intermediate', 22, 3, true,
 '{"pattern": "box", "inhale": 5, "hold1": 5, "exhale": 5, "hold2": 5, "cycles": 4, "haptics": true}'),
('breathing', 'Extended Hold', 'Strengthen with longer holds', 5, 'intermediate', 23, 3, true,
 '{"pattern": "box", "inhale": 5, "hold1": 5, "exhale": 5, "hold2": 5, "cycles": 4, "haptics": true}'),
('breathing', 'Mastering Patience', 'Patience in each breath', 5, 'intermediate', 24, 3, true,
 '{"pattern": "box", "inhale": 5, "hold1": 5, "exhale": 5, "hold2": 5, "cycles": 4, "haptics": true}'),
('breathing', 'Centered Breathing', 'Stay centered always', 5, 'intermediate', 25, 3, true,
 '{"pattern": "box", "inhale": 5, "hold1": 5, "exhale": 5, "hold2": 5, "cycles": 4, "haptics": true}'),
('breathing', 'Resilient Breath', 'Build breathing resilience', 6, 'intermediate', 26, 3, true,
 '{"pattern": "box", "inhale": 5, "hold1": 5, "exhale": 5, "hold2": 5, "cycles": 5, "haptics": true}'),
('breathing', 'Unwavering Calm', 'Maintain calm under any condition', 6, 'intermediate', 27, 3, true,
 '{"pattern": "box", "inhale": 5, "hold1": 5, "exhale": 5, "hold2": 5, "cycles": 5, "haptics": true}'),
('breathing', 'Four Week Mastery', 'A month of breathing practice', 6, 'intermediate', 28, 3, true,
 '{"pattern": "box", "inhale": 5, "hold1": 5, "exhale": 5, "hold2": 5, "cycles": 5, "haptics": true}'),

-- Week 5: Mastery (Days 29-33) - 6-6-6-6 pattern
('breathing', 'Master Breath', 'Full integration', 6, 'advanced', 29, 5, true,
 '{"pattern": "box", "inhale": 6, "hold1": 6, "exhale": 6, "hold2": 6, "cycles": 4, "haptics": true}'),
('breathing', 'Deep Mastery', 'Expert level breathing', 6, 'advanced', 30, 5, true,
 '{"pattern": "box", "inhale": 6, "hold1": 6, "exhale": 6, "hold2": 6, "cycles": 4, "haptics": true}'),
('breathing', 'Complete Control', 'Full breath control', 7, 'advanced', 31, 5, true,
 '{"pattern": "box", "inhale": 6, "hold1": 6, "exhale": 6, "hold2": 6, "cycles": 5, "haptics": true}'),
('breathing', 'Integration', 'Integrate all you have learned', 7, 'advanced', 32, 5, true,
 '{"pattern": "box", "inhale": 6, "hold1": 6, "exhale": 6, "hold2": 6, "cycles": 5, "haptics": true}'),
('breathing', 'Breathing Mastery Complete', 'Your journey culminates here', 8, 'advanced', 33, 5, true,
 '{"pattern": "box", "inhale": 6, "hold1": 6, "exhale": 6, "hold2": 6, "cycles": 5, "haptics": true}');

-- ============================================
-- MEDITATION EXERCISES - All 33 Days
-- ============================================

INSERT INTO public.exercise_library (type, title, description, duration_minutes, difficulty, day_number, program_level, is_published, media_url, media_type, meditation_config) VALUES
-- Week 1
('meditation', 'Introduction to Stillness', 'Your first guided meditation', 3, 'beginner', 1, 1, true,
 NULL, 'audio', '{"type": "meditation", "category": "breath_focus", "narrator": "calm_female"}'),
('meditation', 'Breath Awareness Basics', 'Focus on your natural breath', 4, 'beginner', 2, 1, true,
 NULL, 'audio',
 '{"type": "meditation", "category": "breath_focus", "narrator": "calm_female"}'),
('meditation', 'Body Scan Basics', 'A gentle introduction to body awareness', 5, 'beginner', 3, 1, true,
 NULL, 'audio',
 '{"type": "body_scan", "category": "body_scan", "narrator": "calm_female"}'),
('meditation', 'Present Moment Awareness', 'Anchoring to the now', 5, 'beginner', 4, 1, true,
 NULL, 'audio',
 '{"type": "meditation", "category": "breath_focus", "narrator": "calm_male"}'),
('meditation', 'Gentle Body Scan', 'Relaxing each part of your body', 5, 'beginner', 5, 1, true,
 NULL, 'audio',
 '{"type": "body_scan", "category": "body_scan", "narrator": "calm_female"}'),
('meditation', 'Breath Awareness', 'Focus on the rhythm of your breath', 5, 'beginner', 6, 1, true,
 NULL, 'audio',
 '{"type": "meditation", "category": "breath_focus", "narrator": "calm_female"}'),
('meditation', 'Week One Integration', 'Bringing it all together', 6, 'beginner', 7, 1, true,
 NULL, 'audio',
 '{"type": "meditation", "category": "breath_focus", "narrator": "calm_male"}'),

-- Week 2
('meditation', 'Deepening Stillness', 'Going deeper into meditation', 6, 'beginner', 8, 1, true,
 NULL, 'audio',
 '{"type": "meditation", "category": "breath_focus", "narrator": "calm_female"}'),
('meditation', 'Full Body Awareness', 'Comprehensive body scan', 7, 'beginner', 9, 1, true,
 NULL, 'audio',
 '{"type": "body_scan", "category": "body_scan", "narrator": "calm_female"}'),
('meditation', 'Safe Place Visualization', 'Create your inner sanctuary', 7, 'beginner', 10, 1, true,
 NULL, 'audio',
 '{"type": "visualization", "category": "visualization", "narrator": "calm_male"}'),
('meditation', 'Calming the Mind', 'Finding peace within', 7, 'beginner', 11, 1, true,
 NULL, 'audio',
 '{"type": "meditation", "category": "breath_focus", "narrator": "calm_female"}'),
('meditation', 'Tension Release', 'Letting go of physical tension', 7, 'beginner', 12, 1, true,
 NULL, 'audio',
 '{"type": "body_scan", "category": "body_scan", "narrator": "calm_male"}'),
('meditation', 'Inner Calm Visualization', 'Visualize your calm center', 8, 'beginner', 13, 1, true,
 NULL, 'audio',
 '{"type": "visualization", "category": "visualization", "narrator": "calm_female"}'),
('meditation', 'Two Week Reflection', 'Reflect on your journey so far', 8, 'beginner', 14, 1, true,
 NULL, 'audio',
 '{"type": "meditation", "category": "breath_focus", "narrator": "calm_female"}'),

-- Week 3
('meditation', 'Self-Compassion Practice', 'Kindness toward yourself', 8, 'intermediate', 15, 3, true,
 NULL, 'audio',
 '{"type": "meditation", "category": "loving_kindness", "narrator": "calm_female"}'),
('meditation', 'Deep Body Scan', 'Thorough relaxation practice', 8, 'intermediate', 16, 3, true,
 NULL, 'audio',
 '{"type": "body_scan", "category": "body_scan", "narrator": "calm_male"}'),
('meditation', 'Loving Kindness', 'Cultivate compassion for yourself and others', 8, 'intermediate', 17, 3, true,
 NULL, 'audio',
 '{"type": "meditation", "category": "loving_kindness", "narrator": "calm_female"}'),
('meditation', 'Mountain Visualization', 'Be steady like a mountain', 9, 'intermediate', 18, 3, true,
 NULL, 'audio',
 '{"type": "visualization", "category": "visualization", "narrator": "calm_male"}'),
('meditation', 'Ocean Breath', 'Flow with the rhythm of the ocean', 9, 'intermediate', 19, 3, true,
 NULL, 'audio',
 '{"type": "visualization", "category": "visualization", "narrator": "calm_female"}'),
('meditation', 'Expanding Compassion', 'Widen your circle of care', 9, 'intermediate', 20, 3, true,
 NULL, 'audio',
 '{"type": "meditation", "category": "loving_kindness", "narrator": "calm_female"}'),
('meditation', 'Three Week Milestone', 'Celebrating your progress', 10, 'intermediate', 21, 3, true,
 NULL, 'audio',
 '{"type": "meditation", "category": "breath_focus", "narrator": "calm_male"}'),

-- Week 4
('meditation', 'Working with Emotions', 'Observe emotions without judgment', 10, 'intermediate', 22, 3, true,
 NULL, 'audio',
 '{"type": "meditation", "category": "anxiety_release", "narrator": "calm_female"}'),
('meditation', 'Healing Light Visualization', 'Visualize healing energy', 10, 'intermediate', 23, 3, true,
 NULL, 'audio',
 '{"type": "visualization", "category": "visualization", "narrator": "calm_male"}'),
('meditation', 'Anxiety Release', 'Let go of tension and worry', 10, 'intermediate', 24, 3, true,
 NULL, 'audio',
 '{"type": "meditation", "category": "anxiety_release", "narrator": "calm_male"}'),
('meditation', 'Self-Forgiveness', 'Practice forgiving yourself', 10, 'intermediate', 25, 3, true,
 NULL, 'audio',
 '{"type": "meditation", "category": "loving_kindness", "narrator": "calm_female"}'),
('meditation', 'Deep Stillness', 'Access profound inner peace', 12, 'intermediate', 26, 3, true,
 NULL, 'audio',
 '{"type": "meditation", "category": "deep_rest", "narrator": "calm_female"}'),
('meditation', 'Gratitude Meditation', 'Cultivate appreciation', 10, 'intermediate', 27, 3, true,
 NULL, 'audio',
 '{"type": "meditation", "category": "loving_kindness", "narrator": "calm_male"}'),
('meditation', 'Four Week Achievement', 'A month of mindfulness', 12, 'intermediate', 28, 3, true,
 NULL, 'audio',
 '{"type": "meditation", "category": "breath_focus", "narrator": "calm_female"}'),

-- Week 5
('meditation', 'Advanced Body Awareness', 'Deep somatic meditation', 12, 'advanced', 29, 5, true,
 NULL, 'audio',
 '{"type": "body_scan", "category": "body_scan", "narrator": "calm_female"}'),
('meditation', 'Emotional Freedom', 'Release what no longer serves', 12, 'advanced', 30, 5, true,
 NULL, 'audio',
 '{"type": "meditation", "category": "anxiety_release", "narrator": "calm_male"}'),
('meditation', 'Deep Rest', 'Profound relaxation and restoration', 15, 'advanced', 31, 5, true,
 NULL, 'audio',
 '{"type": "meditation", "category": "deep_rest", "narrator": "calm_female"}'),
('meditation', 'Complete Integration', 'Integrate all practices', 15, 'advanced', 32, 5, true,
 NULL, 'audio',
 '{"type": "meditation", "category": "deep_rest", "narrator": "calm_male"}'),
('meditation', 'Journey Complete', 'Celebrating your transformation', 15, 'advanced', 33, 5, true,
 NULL, 'audio',
 '{"type": "meditation", "category": "loving_kindness", "narrator": "calm_female"}');

-- ============================================
-- REFRAME/GROUNDING EXERCISES - All 33 Days
-- ============================================

INSERT INTO public.exercise_library (type, title, description, duration_minutes, difficulty, day_number, program_level, is_published, reframe_config) VALUES
-- Week 1
('reframe', 'Grounding Introduction', 'Learn the 5-4-3-2-1 technique', 4, 'beginner', 1, 1, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Present Moment Senses', 'Connect through your senses', 4, 'beginner', 2, 1, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Sensory Awareness', 'Deepen sensory connection', 4, 'beginner', 3, 1, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Anchoring Practice', 'Anchor yourself in the present', 4, 'beginner', 4, 1, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', '5-4-3-2-1 Practice', 'Regular grounding practice', 5, 'beginner', 5, 1, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Sensory Exploration', 'Explore your surroundings', 5, 'beginner', 6, 1, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Week One Grounding', 'Solidifying your practice', 5, 'beginner', 7, 1, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),

-- Week 2
('reframe', 'Mindful Senses', 'Mindful sensory awareness', 5, 'beginner', 8, 1, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Detailed Observation', 'Notice more details', 5, 'beginner', 9, 1, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Grounding in Calm', 'Find calm through senses', 5, 'beginner', 10, 1, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Present Awareness', 'Full present moment awareness', 5, 'beginner', 11, 1, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Quick Ground', 'Rapid grounding when needed', 3, 'beginner', 12, 1, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Emergency Grounding', 'Grounding in difficult moments', 4, 'beginner', 13, 1, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Two Week Foundation', 'Strong grounding foundation', 5, 'beginner', 14, 1, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),

-- Week 3
('reframe', 'Expanded Awareness', 'Expand your sensory field', 6, 'intermediate', 15, 3, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Subtle Senses', 'Notice subtle sensations', 6, 'intermediate', 16, 3, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Grounding with Gratitude', 'Combine grounding with thankfulness', 6, 'intermediate', 17, 3, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Nature Connection', 'Ground through natural elements', 7, 'intermediate', 18, 3, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Deep Grounding', 'Thorough sensory awareness', 7, 'intermediate', 19, 3, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Calming Through Senses', 'Use senses to calm anxiety', 6, 'intermediate', 20, 3, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Three Week Grounding', 'Three weeks of sensory practice', 6, 'intermediate', 21, 3, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),

-- Week 4
('reframe', 'Instant Grounding', 'Quick access to calm', 4, 'intermediate', 22, 3, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Sensory Anchor', 'Your senses as an anchor', 5, 'intermediate', 23, 3, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Present Reality', 'Firmly in the present moment', 5, 'intermediate', 24, 3, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Grounding Anywhere', 'Ground in any environment', 5, 'intermediate', 25, 3, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Grounding Mastery', 'Integrate grounding into daily life', 5, 'advanced', 26, 5, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Sensory Peace', 'Find peace through your senses', 6, 'advanced', 27, 5, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Four Week Grounding', 'A month of grounding practice', 6, 'advanced', 28, 5, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),

-- Week 5
('reframe', 'Advanced Grounding', 'Expert level grounding', 6, 'advanced', 29, 5, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Grounding Under Stress', 'Stay grounded during challenges', 5, 'advanced', 30, 5, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Full Sensory Integration', 'Complete sensory awareness', 7, 'advanced', 31, 5, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Grounding as Habit', 'Grounding becomes natural', 5, 'advanced', 32, 5, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}'),
('reframe', 'Grounding Journey Complete', 'Your grounding mastery', 6, 'advanced', 33, 5, true,
 '{"technique": "5-4-3-2-1", "senses": ["see", "feel", "hear", "smell", "taste"], "counts": [5, 4, 3, 2, 1]}');
