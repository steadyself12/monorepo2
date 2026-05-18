/**
 * API Client
 *
 * Thin client wrapping Supabase RPC calls.
 * All business logic is on the server side.
 */
import { supabase } from "../../../lib/supabase";
import { createLogger } from "../core/logger";
import {
  AppError,
  ErrorCode,
  mapSupabaseDatabaseError,
} from "../types/errors.types";

const logger = createLogger("APIClient");

/**
 * Generic RPC call wrapper with error handling
 */
async function rpc<T>(
  functionName: string,
  params?: Record<string, unknown>,
): Promise<T> {
  logger.debug("rpc", `Calling ${functionName}`, params);

  const { data, error } = await supabase.rpc(functionName, params);

  if (error) {
    logger.error(
      "rpc",
      `${functionName} failed: ${error.message} (code: ${error.code})`,
    );
    const errorCode = mapSupabaseDatabaseError(error.code || "", error.message);
    throw new AppError(errorCode, error, { functionName, params });
  }

  logger.debug("rpc", `${functionName} succeeded`);
  return data as T;
}

// ============================================================================
// TYPE DEFINITIONS (matching database types)
// ============================================================================

export interface UserProfile {
  id: string;
  email: string | null;
  display_name: string | null;
  auth_provider: "email" | "apple" | "google";
  program_progress: ProgramProgress;
  user_context: UserContext;
  consent_flags: ConsentFlags;
  consent_version: string;
  consented_at: string;
  timezone: string | null;
  region: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  last_seen_at: string | null;
}

export interface ProgramProgress {
  currentDay: number;
  completedDays: number[];
  startedAt: string | null;
  lastActivityAt: string | null;
  isActive: boolean;
  completedAt: string | null;
  streak: number;
  longestStreak: number;
  totalExercisesCompleted: number;
  favoriteExerciseType: string | null;
}

export interface UserContext {
  preferredName: string | null;
  pronouns: string | null;
  mostEffectiveExercise: string | null;
  typicalEpisodeDuration: number | null;
  voiceTone: "gentle" | "encouraging" | "calm";
  preferredLanguage: string;
  keyTriggers: string[];
  effectiveCopingStrategies: string[];
  importantValues: string[];
  lastUpdated: string | null;
  /** Set to true after user completes their first Samsara session */
  hasCompletedSamsaraSession?: boolean;
}

export interface ConsentFlags {
  dataCollection: boolean;
  analytics: boolean;
  aiFeatures: boolean;
  crashReporting: boolean;
}

export interface UserPreferences {
  id: string;
  user_id: string;
  haptics_enabled: boolean;
  audio_enabled: boolean;
  daily_checkin_enabled: boolean;
  daily_checkin_time: string | null;
  grounding_prompts_enabled: boolean;
  steady_plan_enabled: boolean;
  analytics_enabled: boolean;
  crash_reporting_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface Episode {
  id: string;
  user_id: string;
  started_at: string;
  ended_at: string | null;
  duration_ms: number | null;
  peak_intensity: number;
  initial_intensity: number | null;
  final_intensity: number | null;
  intensity_timeline: unknown | null;
  trigger_tags: string[];
  location: string | null;
  time_of_day: "morning" | "afternoon" | "evening" | "night";
  situation: string | null;
  physical_symptoms: string[];
  emotional_state: string[];
  interventions: unknown[];
  ai_interaction: unknown | null;
  ai_summary: string | null;
  time_to_relief_ms: number | null;
  beforecare_rating: number | null;
  aftercare_rating: number | null;
  created_at: string;
  updated_at: string;
}

export interface Activity {
  id: string;
  user_id: string;
  activity_type: "journaling" | "breathing" | "meditation" | "reframe";
  exercise_id: string | null;
  exercise_title: string | null;
  started_at: string;
  ended_at: string | null;
  duration_ms: number | null;
  completed: boolean;
  context: string;
  episode_id: string | null;
  prompted_by: string | null;
  program_day: number | null;
  program_level: number | null;
  is_program_activity: boolean;
  activity_data: unknown | null;
  outcome: string | null;
  user_rating: number | null;
  user_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface JournalEntry {
  id: string;
  user_id: string;
  activity_id: string | null;
  timestamp: string;
  entry_date: string;
  text: string | null;
  prompt_responses: unknown | null;
  tags: string[];
  trigger_tags: string[];
  ai_summary: string | null;
  ai_suggestions: string[];
  is_private: boolean;
  episode_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface SafetyPlan {
  id: string;
  user_id: string;
  coping_strategies: unknown[];
  triggers: unknown[];
  warning_signs: string[];
  values: string[];
  version: number;
  created_at: string;
  updated_at: string;
}

export interface Exercise {
  id: string;
  type: "journaling" | "breathing" | "meditation" | "reframe";
  title: string;
  description: string;
  duration_minutes: number;
  difficulty: "beginner" | "intermediate" | "advanced";
  day_number: number | null;
  program_level: "foundation" | "growth" | "mastery" | null;
  is_published: boolean;
  media_url: string | null;
  media_type: "audio" | "video" | null;
  journaling_config: JournalingConfig | null;
  breathing_config: BreathingConfig | null;
  meditation_config: MeditationConfig | null;
  reframe_config: ReframeConfig | null;
  created_at: string;
  updated_at: string;
}

export interface JournalingConfig {
  promptType: "single" | "multi";
  question: string;
  highlightedWord: string;
  suffix: string;
  quote: string;
  quoteHighlight?: string;
}

export interface BreathingConfig {
  pattern: "box" | "relaxing" | "energizing";
  inhale: number;
  hold1: number;
  exhale: number;
  hold2: number;
  cycles: number;
  haptics: boolean;
}

export interface MeditationConfig {
  type: "meditation" | "visualization" | "body_scan";
  category: string;
  narrator: "calm_female" | "calm_male";
}

export interface ReframeConfig {
  technique: "5-4-3-2-1" | "cognitive_reframe";
  senses: string[];
  counts: number[];
}

// ============================================================================
// API CLIENT
// ============================================================================

export const api = {
  // ----------------------------------------
  // User Profile
  // ----------------------------------------
  user: {
    /** Get current user's profile */
    async getProfile(): Promise<UserProfile> {
      const { data, error } = await supabase.from("users").select("*").single();

      if (error) throw new AppError(ErrorCode.DB_NOT_FOUND, error);
      return data;
    },

    /** Update user profile */
    async updateProfile(params: {
      displayName?: string;
      timezone?: string;
      region?: string;
    }): Promise<UserProfile> {
      return rpc<UserProfile>("update_user_profile", {
        p_display_name: params.displayName,
        p_timezone: params.timezone,
        p_region: params.region,
      });
    },

    /** Update user context (AI personalization) */
    async updateContext(context: Partial<UserContext>): Promise<UserContext> {
      return rpc<UserContext>("update_user_context", {
        p_context: context,
      });
    },

    /** Update consent flags */
    async updateConsent(
      flags: Partial<ConsentFlags>,
      version?: string,
    ): Promise<ConsentFlags> {
      return rpc<ConsentFlags>("update_consent", {
        p_flags: flags,
        p_version: version,
      });
    },

    /** Update last seen timestamp */
    async updateLastSeen(): Promise<void> {
      return rpc<void>("update_last_seen");
    },
  },

  // ----------------------------------------
  // Program Progress (33-Day Program)
  // ----------------------------------------
  program: {
    /** Start the 33-day program */
    async start(): Promise<ProgramProgress> {
      return rpc<ProgramProgress>("start_program");
    },

    /** Complete a program day */
    async completeDay(dayNumber: number): Promise<ProgramProgress> {
      return rpc<ProgramProgress>("complete_program_day", {
        p_day_number: dayNumber,
      });
    },

    /** Get current progress with continuous day calculation
     * This checks if any days were missed and resets to Day 1 if needed
     */
    async getProgress(): Promise<ProgramProgress> {
      return rpc<ProgramProgress>("get_program_progress");
    },
  },

  // ----------------------------------------
  // Episodes
  // ----------------------------------------
  episodes: {
    /** Create a new episode */
    async create(params: {
      initialIntensity: number;
      triggerTags?: string[];
      location?: string;
      situation?: string;
      physicalSymptoms?: string[];
      emotionalState?: string[];
    }): Promise<Episode> {
      return rpc<Episode>("create_episode", {
        p_initial_intensity: params.initialIntensity,
        p_trigger_tags: params.triggerTags,
        p_location: params.location,
        p_situation: params.situation,
        p_physical_symptoms: params.physicalSymptoms,
        p_emotional_state: params.emotionalState,
      });
    },

    /** Update an episode during crisis */
    async update(params: {
      episodeId: string;
      currentIntensity?: number;
      intervention?: {
        type: string;
        activityId?: string;
        startedAt: string;
        durationMs?: number;
        completed: boolean;
        helpfulness?: number;
        notes?: string;
      };
    }): Promise<Episode> {
      return rpc<Episode>("update_episode", {
        p_episode_id: params.episodeId,
        p_current_intensity: params.currentIntensity,
        p_intervention: params.intervention,
      });
    },

    /** End an episode */
    async end(params: {
      episodeId: string;
      finalIntensity: number;
      aftercareRating?: number;
      aiSummary?: string;
    }): Promise<Episode> {
      return rpc<Episode>("end_episode", {
        p_episode_id: params.episodeId,
        p_final_intensity: params.finalIntensity,
        p_aftercare_rating: params.aftercareRating,
        p_ai_summary: params.aiSummary,
      });
    },

    /** List episodes */
    async list(limit = 20): Promise<Episode[]> {
      const { data, error } = await supabase
        .from("episodes")
        .select("*")
        .order("started_at", { ascending: false })
        .limit(limit);

      if (error) throw new AppError(ErrorCode.DB_NOT_FOUND, error);
      return data || [];
    },

    /** Get a single episode */
    async get(episodeId: string): Promise<Episode> {
      const { data, error } = await supabase
        .from("episodes")
        .select("*")
        .eq("id", episodeId)
        .single();

      if (error) throw new AppError(ErrorCode.DB_NOT_FOUND, error);
      return data;
    },
  },

  // ----------------------------------------
  // Activities
  // ----------------------------------------
  activities: {
    /** Start an activity */
    async start(params: {
      activityType: "journaling" | "breathing" | "meditation" | "reframe";
      context: string;
      exerciseId?: string;
      episodeId?: string;
      programDay?: number;
      promptedBy?: string;
    }): Promise<Activity> {
      return rpc<Activity>("start_activity", {
        p_activity_type: params.activityType,
        p_context: params.context,
        p_exercise_id: params.exerciseId,
        p_episode_id: params.episodeId,
        p_program_day: params.programDay,
        p_prompted_by: params.promptedBy,
      });
    },

    /** Complete an activity */
    async complete(params: {
      activityId: string;
      userRating?: number;
      userNotes?: string;
      activityData?: Record<string, unknown>;
      outcome?: string;
    }): Promise<Activity> {
      return rpc<Activity>("complete_activity", {
        p_activity_id: params.activityId,
        p_user_rating: params.userRating,
        p_user_notes: params.userNotes,
        p_activity_data: params.activityData,
        p_outcome: params.outcome,
      });
    },

    /** List activities */
    async list(limit = 20): Promise<Activity[]> {
      const { data, error } = await supabase
        .from("activity_log")
        .select("*")
        .order("started_at", { ascending: false })
        .limit(limit);

      if (error) throw new AppError(ErrorCode.DB_NOT_FOUND, error);
      return data || [];
    },

    /** Get completed exercise types for a specific program day */
    async getCompletedForDay(programDay: number): Promise<string[]> {
      const { data, error } = await supabase
        .from("activity_log")
        .select("activity_type")
        .eq("program_day", programDay)
        .eq("completed", true);

      if (error) throw new AppError(ErrorCode.DB_NOT_FOUND, error);

      // Return unique activity types
      const types = new Set(data?.map((a) => a.activity_type) || []);
      return Array.from(types);
    },
  },

  // ----------------------------------------
  // Journal
  // ----------------------------------------
  journal: {
    /** Create a journal entry */
    async create(params: {
      text?: string;
      promptResponses?: Array<{
        promptId: string;
        promptText: string;
        response: string;
      }>;
      tags?: string[];
      triggerTags?: string[];
      activityId?: string;
      episodeId?: string;
      isPrivate?: boolean;
    }): Promise<JournalEntry> {
      return rpc<JournalEntry>("create_journal_entry", {
        p_text: params.text,
        p_prompt_responses: params.promptResponses,
        p_tags: params.tags,
        p_trigger_tags: params.triggerTags,
        p_activity_id: params.activityId,
        p_episode_id: params.episodeId,
        p_is_private: params.isPrivate,
      });
    },

    /** Update a journal entry */
    async update(params: {
      entryId: string;
      text?: string;
      promptResponses?: unknown;
      tags?: string[];
      triggerTags?: string[];
      aiSummary?: string;
      aiSuggestions?: string[];
    }): Promise<JournalEntry> {
      return rpc<JournalEntry>("update_journal_entry", {
        p_entry_id: params.entryId,
        p_text: params.text,
        p_prompt_responses: params.promptResponses,
        p_tags: params.tags,
        p_trigger_tags: params.triggerTags,
        p_ai_summary: params.aiSummary,
        p_ai_suggestions: params.aiSuggestions,
      });
    },

    /** List journal entries */
    async list(limit = 20): Promise<JournalEntry[]> {
      const { data, error } = await supabase
        .from("journal_entries")
        .select("*")
        .order("timestamp", { ascending: false })
        .limit(limit);

      if (error) throw new AppError(ErrorCode.DB_NOT_FOUND, error);
      return data || [];
    },

    /** Get a single journal entry */
    async get(entryId: string): Promise<JournalEntry> {
      const { data, error } = await supabase
        .from("journal_entries")
        .select("*")
        .eq("id", entryId)
        .single();

      if (error) throw new AppError(ErrorCode.DB_NOT_FOUND, error);
      return data;
    },

    /** Get journal entry for a specific program day (returns null if none exists) */
    async getByProgramDay(dayNumber: number): Promise<JournalEntry | null> {
      const dayTag = `day_${dayNumber}`;
      const { data, error } = await supabase
        .from("journal_entries")
        .select("*")
        .contains("tags", ["managing_anxiety", dayTag])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw new AppError(ErrorCode.DB_NOT_FOUND, error);
      return data;
    },
  },

  // ----------------------------------------
  // Preferences
  // ----------------------------------------
  preferences: {
    /** Get user preferences */
    async get(): Promise<UserPreferences> {
      return rpc<UserPreferences>("get_preferences");
    },

    /** Update user preferences */
    async update(params: {
      hapticsEnabled?: boolean;
      audioEnabled?: boolean;
      dailyCheckinEnabled?: boolean;
      dailyCheckinTime?: string;
      groundingPromptsEnabled?: boolean;
      steadyPlanEnabled?: boolean;
      analyticsEnabled?: boolean;
      crashReportingEnabled?: boolean;
    }): Promise<UserPreferences> {
      return rpc<UserPreferences>("update_preferences", {
        p_haptics_enabled: params.hapticsEnabled,
        p_audio_enabled: params.audioEnabled,
        p_daily_checkin_enabled: params.dailyCheckinEnabled,
        p_daily_checkin_time: params.dailyCheckinTime,
        p_grounding_prompts_enabled: params.groundingPromptsEnabled,
        p_steady_plan_enabled: params.steadyPlanEnabled,
        p_analytics_enabled: params.analyticsEnabled,
        p_crash_reporting_enabled: params.crashReportingEnabled,
      });
    },
  },

  // ----------------------------------------
  // Safety Plan
  // ----------------------------------------
  safetyPlan: {
    /** Get safety plan */
    async get(): Promise<SafetyPlan | null> {
      const { data, error } = await supabase
        .from("safety_plans")
        .select("*")
        .single();

      if (error && error.code !== "PGRST116") {
        throw new AppError(ErrorCode.DB_NOT_FOUND, error);
      }
      return data || null;
    },

    /** Update safety plan */
    async update(params: {
      copingStrategies?: unknown[];
      triggers?: unknown[];
      warningSigns?: string[];
      values?: string[];
    }): Promise<SafetyPlan> {
      return rpc<SafetyPlan>("update_safety_plan", {
        p_coping_strategies: params.copingStrategies,
        p_triggers: params.triggers,
        p_warning_signs: params.warningSigns,
        p_values: params.values,
      });
    },
  },

  // ----------------------------------------
  // Exercise Library (read-only)
  // ----------------------------------------
  exercises: {
    /** List published exercises */
    async list(params?: {
      type?: "journaling" | "breathing" | "meditation" | "reframe";
      programDay?: number;
    }): Promise<Exercise[]> {
      let query = supabase
        .from("exercise_library")
        .select("*")
        .eq("is_published", true);

      if (params?.type) {
        query = query.eq("type", params.type);
      }
      if (params?.programDay) {
        query = query.eq("day_number", params.programDay);
      }

      const { data, error } = await query.order("day_number", {
        ascending: true,
      });

      if (error) throw new AppError(ErrorCode.DB_NOT_FOUND, error);
      return data || [];
    },

    /** Get a single exercise */
    async get(exerciseId: string): Promise<Exercise> {
      const { data, error } = await supabase
        .from("exercise_library")
        .select("*")
        .eq("id", exerciseId)
        .single();

      if (error) throw new AppError(ErrorCode.DB_NOT_FOUND, error);
      return data;
    },

    /** Get all exercises for a specific program day */
    async getDaily(dayNumber: number): Promise<Exercise[]> {
      return rpc<Exercise[]>("get_daily_exercises", {
        p_day_number: dayNumber,
      });
    },

    /** Get the journaling question config for a day */
    async getDailyJournaling(dayNumber: number): Promise<JournalingConfig> {
      return rpc<JournalingConfig>("get_daily_journaling_question", {
        p_day_number: dayNumber,
      });
    },

    /** Get the breathing config for a day */
    async getDailyBreathing(dayNumber: number): Promise<BreathingConfig> {
      return rpc<BreathingConfig>("get_daily_breathing_config", {
        p_day_number: dayNumber,
      });
    },

    /** Get the meditation for a day */
    async getDailyMeditation(dayNumber: number): Promise<Exercise | null> {
      return rpc<Exercise | null>("get_daily_meditation", {
        p_day_number: dayNumber,
      });
    },
  },
};

export default api;
