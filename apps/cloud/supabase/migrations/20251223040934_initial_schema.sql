-- ============================================================================
-- STEADY SELF - PRODUCTION DATABASE SCHEMA
-- Supabase PostgreSQL Migration
-- Version: 1.0 (Final)
-- ============================================================================

-- Enable required extensions
-- Note: Supabase has pgcrypto enabled by default
-- We'll use gen_random_uuid() instead of uuid_generate_v4() for compatibility

-- ============================================================================
-- TABLE 1: USERS
-- ============================================================================

CREATE TABLE public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  display_name TEXT,
  auth_provider TEXT NOT NULL CHECK (auth_provider IN ('email', 'apple', 'google')),
  
  -- 33-Day Program Progress
  program_progress JSONB NOT NULL DEFAULT '{
    "currentDay": 1,
    "completedDays": [],
    "startedAt": null,
    "lastActivityAt": null,
    "isActive": false,
    "completedAt": null,
    "streak": 0,
    "longestStreak": 0,
    "totalExercisesCompleted": 0,
    "favoriteExerciseType": null
  }'::jsonb,
  
  -- User Context (AI personalization)
  user_context JSONB NOT NULL DEFAULT '{
    "preferredName": null,
    "pronouns": null,
    "mostEffectiveExercise": null,
    "typicalEpisodeDuration": null,
    "voiceTone": "gentle",
    "preferredLanguage": "en",
    "keyTriggers": [],
    "effectiveCopingStrategies": [],
    "importantValues": [],
    "lastUpdated": null
  }'::jsonb,
  
  -- Consent & Privacy
  consent_flags JSONB NOT NULL DEFAULT '{
    "dataCollection": false,
    "analytics": false,
    "aiFeatures": false,
    "crashReporting": false
  }'::jsonb,
  consent_version TEXT NOT NULL DEFAULT '1.0',
  consented_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  -- Profile
  timezone TEXT,
  region TEXT,
  
  -- Status
  is_active BOOLEAN NOT NULL DEFAULT true,
  deleted_at TIMESTAMPTZ,
  
  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ
);

CREATE INDEX idx_users_email ON public.users(email);
CREATE INDEX idx_users_active ON public.users(is_active, deleted_at);

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
  ON public.users FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON public.users FOR UPDATE
  USING (auth.uid() = id);

COMMENT ON TABLE public.users IS 'User profiles with AI context and program progress';
COMMENT ON COLUMN public.users.program_progress IS '33-day anxiety program tracking';
COMMENT ON COLUMN public.users.user_context IS 'AI personalization data (learned over time)';

-- ============================================================================
-- TABLE 2: USER_PREFERENCES
-- ============================================================================

CREATE TABLE public.user_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  
  -- UI Preferences
  haptics_enabled BOOLEAN NOT NULL DEFAULT true,
  audio_enabled BOOLEAN NOT NULL DEFAULT true,
  
  -- Notifications
  daily_checkin_enabled BOOLEAN NOT NULL DEFAULT false,
  daily_checkin_time TEXT,
  weekly_insights_enabled BOOLEAN NOT NULL DEFAULT true,
  
  -- Privacy
  analytics_enabled BOOLEAN NOT NULL DEFAULT true,
  crash_reporting_enabled BOOLEAN NOT NULL DEFAULT true,
  
  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_preferences_user ON public.user_preferences(user_id);

ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own preferences"
  ON public.user_preferences FOR ALL
  USING (auth.uid() = user_id);

COMMENT ON TABLE public.user_preferences IS 'User app settings';

-- ============================================================================
-- TABLE 3: SAFETY_PLANS
-- ============================================================================

CREATE TABLE public.safety_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  
  -- Coping Strategies
  coping_strategies JSONB NOT NULL DEFAULT '[]'::jsonb,
  
  -- Triggers
  triggers JSONB NOT NULL DEFAULT '[]'::jsonb,
  
  -- Warning Signs & Values
  warning_signs TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  values TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  
  -- Versioning (for sync conflict resolution)
  version INTEGER NOT NULL DEFAULT 1,
  
  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_safety_plans_user ON public.safety_plans(user_id);

ALTER TABLE public.safety_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own safety plan"
  ON public.safety_plans FOR ALL
  USING (auth.uid() = user_id);

COMMENT ON TABLE public.safety_plans IS 'Personal crisis management plans';
COMMENT ON COLUMN public.safety_plans.coping_strategies IS 'Array of {id, title, description, category, effectiveness, timesUsed, lastUsed, order}';
COMMENT ON COLUMN public.safety_plans.triggers IS 'Array of {id, name, severity, notes, occurrences}';

-- ============================================================================
-- TABLE 4: EPISODES
-- ============================================================================

CREATE TABLE public.episodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  
  -- Timing
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ,
  duration_ms INTEGER,
  
  -- Intensity Tracking
  peak_intensity INTEGER NOT NULL CHECK (peak_intensity BETWEEN 1 AND 10),
  initial_intensity INTEGER CHECK (initial_intensity BETWEEN 1 AND 10),
  final_intensity INTEGER CHECK (final_intensity BETWEEN 1 AND 10),
  intensity_timeline JSONB,
  
  -- Context (AI-fillable)
  trigger_tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  location TEXT,
  time_of_day TEXT NOT NULL CHECK (time_of_day IN ('morning', 'afternoon', 'evening', 'night')),
  situation TEXT,
  physical_symptoms TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  emotional_state TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  
  -- Interventions
  interventions JSONB NOT NULL DEFAULT '[]'::jsonb,
  
  -- AI Conversation
  ai_interaction JSONB,
  
  -- Notes
  ai_summary TEXT,
  
  -- Recovery Metrics
  time_to_relief_ms INTEGER,
  
  -- Care Ratings (1-5 scale, integers only)
  beforecare_rating INTEGER CHECK (beforecare_rating BETWEEN 1 AND 5),
  aftercare_rating INTEGER CHECK (aftercare_rating BETWEEN 1 AND 5),
  
  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_episodes_user_started ON public.episodes(user_id, started_at DESC);
CREATE INDEX idx_episodes_user_created ON public.episodes(user_id, created_at DESC);
CREATE INDEX idx_episodes_ended ON public.episodes(user_id, ended_at) WHERE ended_at IS NOT NULL;

ALTER TABLE public.episodes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own episodes"
  ON public.episodes FOR ALL
  USING (auth.uid() = user_id);

COMMENT ON TABLE public.episodes IS 'Panic attack/anxiety episode tracking';
COMMENT ON COLUMN public.episodes.beforecare_rating IS '1=unprepared, 5=very prepared';
COMMENT ON COLUMN public.episodes.aftercare_rating IS '1=difficult recovery, 5=excellent recovery';
COMMENT ON COLUMN public.episodes.interventions IS 'Array of {type, activityId, startedAt, durationMs, completed, helpfulness, notes}';

-- ============================================================================
-- TABLE 5: EXERCISE_LIBRARY
-- ============================================================================

-- Exercise Type Enum
CREATE TYPE exercise_type AS ENUM ('journaling', 'breathing', 'meditation', 'reframe');

CREATE TABLE public.exercise_library (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type exercise_type NOT NULL,
  
  -- Display Info
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  
  -- 33-Day Program
  day_number INTEGER CHECK (day_number BETWEEN 1 AND 33),
  program_level INTEGER CHECK (program_level BETWEEN 1 AND 5),
  
  -- Media (unified approach)
  media_url TEXT,
  media_type TEXT NOT NULL DEFAULT 'none' CHECK (media_type IN ('video', 'audio', 'none')),
  
  -- Type-Specific Configuration
  journaling_config JSONB,
  breathing_config JSONB,
  meditation_config JSONB,
  reframe_config JSONB,
  
  -- Metadata
  usage_count INTEGER NOT NULL DEFAULT 0,
  
  -- Availability
  is_published BOOLEAN NOT NULL DEFAULT false,
  is_offline_available BOOLEAN NOT NULL DEFAULT true,
  
  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  -- Constraints
  CONSTRAINT check_program_fields CHECK (
    (day_number IS NULL AND program_level IS NULL) OR
    (day_number IS NOT NULL AND program_level IS NOT NULL)
  )
);

CREATE INDEX idx_templates_type_published ON public.exercise_library(type, is_published);
CREATE INDEX idx_templates_program ON public.exercise_library(day_number, program_level) WHERE day_number IS NOT NULL;

ALTER TABLE public.exercise_library ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view published exercises"
  ON public.exercise_library FOR SELECT
  USING (is_published = true);

COMMENT ON TABLE public.exercise_library IS 'Exercise content library (4 types: journaling, breathing, meditation, reframe)';
COMMENT ON COLUMN public.exercise_library.media_url IS 'Single URL for video, audio, or null for text-only';
COMMENT ON COLUMN public.exercise_library.media_type IS 'Type of media: video (breathing), audio (journaling), none (meditation/reframe)';
COMMENT ON COLUMN public.exercise_library.day_number IS '1-33 for program exercises, null for non-program';
COMMENT ON COLUMN public.exercise_library.journaling_config IS '{promptType, prompts[]}';
COMMENT ON COLUMN public.exercise_library.breathing_config IS '{pattern, inhale, hold, exhale, cycles}';
COMMENT ON COLUMN public.exercise_library.meditation_config IS '{senses[], order[]}';
COMMENT ON COLUMN public.exercise_library.reframe_config IS '{technique, senses[]}';

-- ============================================================================
-- TABLE 6: ACTIVITY_LOG
-- ============================================================================

CREATE TABLE public.activity_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  
  -- Activity Reference
  activity_type exercise_type NOT NULL,
  exercise_id UUID REFERENCES public.exercise_library(id) ON DELETE SET NULL,
  exercise_title TEXT,
  
  -- Timing
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ,
  duration_ms INTEGER,
  completed BOOLEAN NOT NULL DEFAULT false,
  
  -- Context
  context TEXT NOT NULL,
  episode_id UUID REFERENCES public.episodes(id) ON DELETE SET NULL,
  prompted_by TEXT,
  
  -- 33-Day Program Tracking
  program_day INTEGER CHECK (program_day BETWEEN 1 AND 33),
  program_level INTEGER CHECK (program_level BETWEEN 1 AND 5),
  is_program_activity BOOLEAN NOT NULL DEFAULT false,
  
  -- Activity-Specific Data
  activity_data JSONB,
  
  -- Outcome
  outcome TEXT,
  user_rating INTEGER CHECK (user_rating BETWEEN 1 AND 5),
  user_notes TEXT,
  
  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_activity_user_started ON public.activity_log(user_id, started_at DESC);
CREATE INDEX idx_activity_program ON public.activity_log(user_id, program_day, is_program_activity);
CREATE INDEX idx_activity_episode ON public.activity_log(episode_id);
CREATE INDEX idx_activity_type ON public.activity_log(activity_type, completed);

ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own activity log"
  ON public.activity_log FOR ALL
  USING (auth.uid() = user_id);

COMMENT ON TABLE public.activity_log IS 'All user activities with 33-day program tracking';
COMMENT ON COLUMN public.activity_log.program_day IS 'Which day of 33-day program (1-33)';
COMMENT ON COLUMN public.activity_log.activity_data IS 'Type-specific data: journalEntryId, videoWatched, sensesCompleted, etc.';

-- ============================================================================
-- TABLE 7: JOURNAL_ENTRIES
-- ============================================================================

CREATE TABLE public.journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  activity_id UUID REFERENCES public.activity_log(id) ON DELETE SET NULL,
  
  -- Timing
  timestamp TIMESTAMPTZ NOT NULL,
  entry_date DATE NOT NULL,
  
  -- Content (encrypted at rest)
  text TEXT,
  prompt_responses JSONB,
  
  -- Context
  tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  trigger_tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  
  -- AI Features (opt-in)
  ai_summary TEXT,
  ai_suggestions TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  
  -- Privacy
  is_private BOOLEAN NOT NULL DEFAULT false,
  
  -- Relationships
  episode_id UUID REFERENCES public.episodes(id) ON DELETE SET NULL,
  
  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_journal_user_date ON public.journal_entries(user_id, entry_date DESC);
CREATE INDEX idx_journal_user_timestamp ON public.journal_entries(user_id, timestamp DESC);
CREATE INDEX idx_journal_activity ON public.journal_entries(activity_id);
CREATE INDEX idx_journal_episode ON public.journal_entries(episode_id);

ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own journal entries"
  ON public.journal_entries FOR ALL
  USING (auth.uid() = user_id);

COMMENT ON TABLE public.journal_entries IS 'Journal content (no mood/emotion tracking)';
COMMENT ON COLUMN public.journal_entries.is_private IS 'If true, never sync to server';
COMMENT ON COLUMN public.journal_entries.prompt_responses IS 'Array of {promptId, promptText, response}';

-- ============================================================================
-- TABLE 8: SUBSCRIPTIONS
-- ============================================================================

CREATE TABLE public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  
  -- Plan
  tier TEXT NOT NULL CHECK (tier IN ('free', 'premium')),
  status TEXT NOT NULL CHECK (status IN ('active', 'cancelled', 'expired', 'trial')),
  
  -- Billing (Stripe)
  stripe_customer_id TEXT UNIQUE,
  stripe_subscription_id TEXT UNIQUE,
  
  -- Dates
  started_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  trial_ends_at TIMESTAMPTZ,
  
  -- Features
  features TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  
  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_subscriptions_user_status ON public.subscriptions(user_id, status);
CREATE INDEX idx_subscriptions_status_expires ON public.subscriptions(status, expires_at);

ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own subscription"
  ON public.subscriptions FOR SELECT
  USING (auth.uid() = user_id);

COMMENT ON TABLE public.subscriptions IS 'User subscription and billing info';

-- ============================================================================
-- TRIGGERS: Auto-update updated_at
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply to all tables with updated_at
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.users 
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.user_preferences 
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.safety_plans 
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.episodes 
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.exercise_library 
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.activity_log 
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.journal_entries 
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.subscriptions 
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================================
-- INITIAL SETUP COMPLETE
-- ============================================================================

-- Database schema created successfully
-- Total tables: 8
-- RLS enabled on all tables
-- Indexes created for performance
-- Triggers set for auto-updating timestamps