/**
 * Episode Service
 *
 * Manages episode persistence and user context learning for Samsara sessions.
 */
import { createSupabaseClient } from "./supabase-client.ts";

// ============================================
// TYPES
// ============================================

export interface EpisodeData {
  id: string;
  userId: string;
  startedAt: Date;
  endedAt?: Date;
  durationMs?: number;
  initialIntensity?: number;
  peakIntensity?: number;
  finalIntensity?: number;
  triggerTags: string[];
  physicalSymptoms: string[];
  emotionalState: string[];
  interventions: Intervention[];
  aiInteraction: ConversationEntry[];
  aiSummary?: string;
  timeToReliefMs?: number;
  sessionType: "voice" | "chat";
}

export interface Intervention {
  type: string;
  startedAt: string;
  durationMs?: number;
  completed: boolean;
  helpfulness?: number;
}

export interface ConversationEntry {
  role: "user" | "model";
  text: string;
  timestamp: string;
}

export interface UserContext {
  preferredName?: string;
  pronouns?: string;
  mostEffectiveExercise?: string;
  typicalEpisodeDuration?: number;
  voiceTone?: string;
  preferredLanguage?: string;
  keyTriggers: string[];
  effectiveCopingStrategies: string[];
  importantValues: string[];
  lastUpdated?: string;
  // Learning data
  totalSessions?: number;
  averageSessionDuration?: number;
  commonTimeOfDay?: string;
  recentTopics?: string[];
}

// ============================================
// EPISODE MANAGEMENT
// ============================================

/**
 * Create a new episode when Samsara session starts
 */
export async function createEpisode(
  userId: string,
  sessionType: "voice" | "chat",
): Promise<string | null> {
  const supabase = createSupabaseClient();
  const now = new Date();

  // Determine time of day
  const hour = now.getHours();
  let timeOfDay: string;
  if (hour >= 5 && hour < 12) timeOfDay = "morning";
  else if (hour >= 12 && hour < 17) timeOfDay = "afternoon";
  else if (hour >= 17 && hour < 21) timeOfDay = "evening";
  else timeOfDay = "night";

  const { data, error } = await supabase
    .from("episodes")
    .insert({
      user_id: userId,
      started_at: now.toISOString(),
      peak_intensity: 5, // Default, will be updated
      time_of_day: timeOfDay,
      trigger_tags: [],
      physical_symptoms: [],
      emotional_state: [],
      interventions: [],
      ai_interaction: {
        sessionType,
        entries: [],
      },
    })
    .select("id")
    .single();

  if (error) {
    console.error("[EpisodeService] Failed to create episode:", error);
    return null;
  }

  console.log(`[EpisodeService] Created episode: ${data.id}`);
  return data.id;
}

/**
 * Add conversation entry to episode
 */
export async function addConversationEntry(
  episodeId: string,
  role: "user" | "model",
  text: string,
): Promise<void> {
  const supabase = createSupabaseClient();

  // Get current ai_interaction
  const { data: episode, error: fetchError } = await supabase
    .from("episodes")
    .select("ai_interaction")
    .eq("id", episodeId)
    .single();

  if (fetchError || !episode) {
    console.error("[EpisodeService] Failed to fetch episode:", fetchError);
    return;
  }

  const aiInteraction = episode.ai_interaction || { entries: [] };
  aiInteraction.entries.push({
    role,
    text,
    timestamp: new Date().toISOString(),
  });

  const { error: updateError } = await supabase
    .from("episodes")
    .update({ ai_interaction: aiInteraction })
    .eq("id", episodeId);

  if (updateError) {
    console.error(
      "[EpisodeService] Failed to update conversation:",
      updateError,
    );
  }
}

/**
 * End episode and trigger learning
 */
export async function endEpisode(
  episodeId: string,
  userId: string,
  options: {
    finalIntensity?: number;
    completed?: boolean;
  } = {},
): Promise<void> {
  const supabase = createSupabaseClient();
  const now = new Date();

  // Get episode data
  const { data: episode, error: fetchError } = await supabase
    .from("episodes")
    .select("*")
    .eq("id", episodeId)
    .single();

  if (fetchError || !episode) {
    console.error(
      "[EpisodeService] Failed to fetch episode for ending:",
      fetchError,
    );
    return;
  }

  const startedAt = new Date(episode.started_at);
  const durationMs = now.getTime() - startedAt.getTime();

  // Update episode
  const { error: updateError } = await supabase
    .from("episodes")
    .update({
      ended_at: now.toISOString(),
      duration_ms: durationMs,
      final_intensity: options.finalIntensity,
      time_to_relief_ms:
        options.finalIntensity && options.finalIntensity < 5
          ? durationMs
          : null,
    })
    .eq("id", episodeId);

  if (updateError) {
    console.error("[EpisodeService] Failed to end episode:", updateError);
    return;
  }

  // Trigger async learning (don't await)
  learnFromEpisode(episodeId, userId).catch((err) => {
    console.error("[EpisodeService] Learning failed:", err);
  });
}

// ============================================
// AI LEARNING
// ============================================

/**
 * Analyze episode and update user context with learned insights
 */
export async function learnFromEpisode(
  episodeId: string,
  userId: string,
): Promise<void> {
  const supabase = createSupabaseClient();

  // Get episode with conversation
  const { data: episode, error: episodeError } = await supabase
    .from("episodes")
    .select("*")
    .eq("id", episodeId)
    .single();

  if (episodeError || !episode) {
    console.error(
      "[EpisodeService] Failed to fetch episode for learning:",
      episodeError,
    );
    return;
  }

  // Get current user context
  const { data: user, error: userError } = await supabase
    .from("users")
    .select("user_context")
    .eq("id", userId)
    .single();

  if (userError || !user) {
    console.error("[EpisodeService] Failed to fetch user:", userError);
    return;
  }

  const currentContext: UserContext = user.user_context || {};
  const conversation = episode.ai_interaction?.entries || [];

  // Extract insights from conversation
  const insights = extractInsights(conversation);

  // Update user context with new learnings
  const updatedContext: UserContext = {
    ...currentContext,
    keyTriggers: mergeUnique(
      currentContext.keyTriggers || [],
      insights.triggers,
    ),
    effectiveCopingStrategies: mergeUnique(
      currentContext.effectiveCopingStrategies || [],
      insights.copingStrategies,
    ),
    totalSessions: (currentContext.totalSessions || 0) + 1,
    averageSessionDuration: calculateNewAverage(
      currentContext.averageSessionDuration,
      currentContext.totalSessions || 0,
      episode.duration_ms,
    ),
    commonTimeOfDay: episode.time_of_day,
    recentTopics: [
      ...insights.topics.slice(0, 3),
      ...(currentContext.recentTopics || []).slice(0, 7),
    ],
    lastUpdated: new Date().toISOString(),
  };

  // Update user
  const { error: updateError } = await supabase
    .from("users")
    .update({ user_context: updatedContext })
    .eq("id", userId);

  if (updateError) {
    console.error(
      "[EpisodeService] Failed to update user context:",
      updateError,
    );
    return;
  }

  // Generate and store AI summary
  const summary = generateEpisodeSummary(episode, insights);
  await supabase
    .from("episodes")
    .update({
      ai_summary: summary,
      trigger_tags: insights.triggers,
      emotional_state: insights.emotions,
    })
    .eq("id", episodeId);

  console.log(`[EpisodeService] Learned from episode ${episodeId}`);
}

/**
 * Extract insights from conversation using keyword analysis
 */
function extractInsights(conversation: ConversationEntry[]): {
  triggers: string[];
  emotions: string[];
  copingStrategies: string[];
  topics: string[];
} {
  const userMessages = conversation
    .filter((e) => e.role === "user")
    .map((e) => e.text.toLowerCase());

  const allText = userMessages.join(" ");

  // Trigger keywords
  const triggerPatterns = [
    { pattern: /work|job|boss|deadline|meeting/g, trigger: "work_stress" },
    { pattern: /family|parent|mom|dad|sibling/g, trigger: "family" },
    {
      pattern: /relationship|partner|boyfriend|girlfriend/g,
      trigger: "relationship",
    },
    { pattern: /money|financial|bills|debt/g, trigger: "financial" },
    { pattern: /health|sick|pain|doctor/g, trigger: "health" },
    { pattern: /sleep|insomnia|tired|exhausted/g, trigger: "sleep" },
    { pattern: /social|people|crowd|public/g, trigger: "social" },
    { pattern: /future|uncertain|unknown|worried/g, trigger: "uncertainty" },
  ];

  const triggers: string[] = [];
  for (const { pattern, trigger } of triggerPatterns) {
    if (pattern.test(allText)) {
      triggers.push(trigger);
    }
  }

  // Emotion keywords
  const emotionPatterns = [
    { pattern: /anxious|anxiety|worried|nervous/g, emotion: "anxious" },
    { pattern: /scared|fear|terrified|frightened/g, emotion: "fearful" },
    { pattern: /overwhelmed|too much|can't cope/g, emotion: "overwhelmed" },
    { pattern: /sad|depressed|down|hopeless/g, emotion: "sad" },
    { pattern: /angry|frustrated|irritated/g, emotion: "angry" },
    { pattern: /lonely|alone|isolated/g, emotion: "lonely" },
    { pattern: /stressed|pressure|tense/g, emotion: "stressed" },
  ];

  const emotions: string[] = [];
  for (const { pattern, emotion } of emotionPatterns) {
    if (pattern.test(allText)) {
      emotions.push(emotion);
    }
  }

  // What helped (from model responses and user acknowledgment)
  const copingStrategies: string[] = [];
  const modelMessages = conversation
    .filter((e) => e.role === "model")
    .map((e) => e.text.toLowerCase());

  if (modelMessages.some((m) => m.includes("breath")))
    copingStrategies.push("breathing");
  if (
    modelMessages.some((m) => m.includes("ground") || m.includes("5-4-3-2-1"))
  )
    copingStrategies.push("grounding");
  if (modelMessages.some((m) => m.includes("muscle") || m.includes("tense")))
    copingStrategies.push("muscle_relaxation");
  if (modelMessages.some((m) => m.includes("safe") || m.includes("okay")))
    copingStrategies.push("reassurance");

  // Extract topics (simple keyword extraction)
  const topics = [...triggers, ...emotions].slice(0, 5);

  return { triggers, emotions, copingStrategies, topics };
}

/**
 * Generate episode summary
 */
function generateEpisodeSummary(
  episode: Record<string, unknown>,
  insights: {
    triggers: string[];
    emotions: string[];
    copingStrategies: string[];
  },
): string {
  const durationMin = Math.round(
    ((episode.duration_ms as number) || 0) / 60000,
  );
  const timeOfDay = episode.time_of_day as string;

  let summary = `${durationMin} minute ${episode.ai_interaction?.sessionType || "session"} session in the ${timeOfDay}.`;

  if (insights.triggers.length > 0) {
    summary += ` Discussed: ${insights.triggers.join(", ")}.`;
  }

  if (insights.emotions.length > 0) {
    summary += ` Felt: ${insights.emotions.join(", ")}.`;
  }

  if (insights.copingStrategies.length > 0) {
    summary += ` Used: ${insights.copingStrategies.join(", ")}.`;
  }

  if (episode.initial_intensity && episode.final_intensity) {
    const change =
      (episode.initial_intensity as number) -
      (episode.final_intensity as number);
    if (change > 0) {
      summary += ` Intensity reduced by ${change} points.`;
    }
  }

  return summary;
}

// ============================================
// USER CONTEXT
// ============================================

/**
 * Get user context for AI personalization
 */
export async function getUserContext(
  userId: string,
): Promise<UserContext | null> {
  const supabase = createSupabaseClient();

  const { data, error } = await supabase
    .from("users")
    .select("user_context, display_name")
    .eq("id", userId)
    .single();

  if (error || !data) {
    console.error("[EpisodeService] Failed to get user context:", error);
    return null;
  }

  return {
    ...data.user_context,
    preferredName: data.user_context?.preferredName || data.display_name,
  };
}

/**
 * Get recent episodes for context
 */
export async function getRecentEpisodes(
  userId: string,
  limit = 5,
): Promise<Array<{ summary: string; timeAgo: string }>> {
  const supabase = createSupabaseClient();

  const { data, error } = await supabase
    .from("episodes")
    .select("ai_summary, started_at")
    .eq("user_id", userId)
    .order("started_at", { ascending: false })
    .limit(limit);

  if (error || !data) {
    return [];
  }

  return data
    .filter((e) => e.ai_summary)
    .map((e) => ({
      summary: e.ai_summary!,
      timeAgo: getTimeAgo(new Date(e.started_at)),
    }));
}

/**
 * Build personalized system context for AI
 */
export async function buildAIContext(userId: string): Promise<string> {
  const context = await getUserContext(userId);
  const recentEpisodes = await getRecentEpisodes(userId, 3);

  if (!context) {
    return "";
  }

  let aiContext =
    "\n\n## USER CONTEXT (Use this to personalize your responses)\n";

  if (context.preferredName) {
    aiContext += `- User's name: ${context.preferredName}\n`;
  }

  if (context.totalSessions && context.totalSessions > 1) {
    aiContext += `- This is session #${context.totalSessions + 1} with this user\n`;
  }

  if (context.keyTriggers && context.keyTriggers.length > 0) {
    aiContext += `- Known triggers: ${context.keyTriggers.join(", ")}\n`;
  }

  if (
    context.effectiveCopingStrategies &&
    context.effectiveCopingStrategies.length > 0
  ) {
    aiContext += `- Strategies that work for them: ${context.effectiveCopingStrategies.join(", ")}\n`;
  }

  if (context.commonTimeOfDay) {
    aiContext += `- Often reaches out in the: ${context.commonTimeOfDay}\n`;
  }

  if (context.averageSessionDuration) {
    const avgMin = Math.round(context.averageSessionDuration / 60000);
    aiContext += `- Average session length: ${avgMin} minutes\n`;
  }

  if (recentEpisodes.length > 0) {
    aiContext += "\n### Recent Sessions:\n";
    for (const ep of recentEpisodes) {
      aiContext += `- ${ep.timeAgo}: ${ep.summary}\n`;
    }
  }

  aiContext +=
    "\nUse this context to be more personal and reference past conversations when relevant. ";
  aiContext +=
    "If you know their triggers, be proactive about addressing them. ";
  aiContext += "If certain strategies worked before, suggest them again.\n";

  return aiContext;
}

// ============================================
// HELPERS
// ============================================

function mergeUnique(existing: string[], newItems: string[]): string[] {
  const set = new Set([...existing, ...newItems]);
  return Array.from(set).slice(0, 20); // Cap at 20 items
}

function calculateNewAverage(
  currentAvg: number | undefined,
  count: number,
  newValue: number | undefined,
): number | undefined {
  if (!newValue) return currentAvg;
  if (!currentAvg || count === 0) return newValue;
  return Math.round((currentAvg * count + newValue) / (count + 1));
}

function getTimeAgo(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffHours / 24);

  if (diffHours < 1) return "Just now";
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
  return `${Math.floor(diffDays / 30)} months ago`;
}
