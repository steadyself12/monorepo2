/**
 * Shared Constants for Edge Functions
 *
 * Centralized configuration for AI services, rate limits, and session management.
 */

// ============================================
// AI MODEL CONFIGURATION
// ============================================

export const AI_MODELS = {
  // Primary model for real-time conversation
  gemini: {
    default: "gemini-2.0-flash",
    live: "gemini-2.5-flash-native-audio-preview-12-2025",
  },
  // Fallback models
  openai: {
    default: "gpt-4o-mini",
    advanced: "gpt-4o",
  },
  anthropic: {
    default: "claude-3-haiku-20240307",
    advanced: "claude-3-5-sonnet-20241022",
  },
} as const;

// ============================================
// TOKEN LIMITS
// ============================================

export const TOKEN_LIMITS = {
  // Voice responses should be short for natural speech
  voice: {
    maxOutputTokens: 200,
    description: "Short responses for TTS playback",
  },
  // Text responses can be slightly longer
  text: {
    maxOutputTokens: 256,
    description: "Concise responses for mobile reading",
  },
  // Summaries for journaling, etc.
  summary: {
    maxOutputTokens: 500,
    description: "Longer summaries when needed",
  },
} as const;

// ============================================
// RATE LIMITING
// ============================================

export const RATE_LIMITS = {
  // Per-user limits
  user: {
    maxRequestsPerMinute: 15, // Normal conversation is ~4/min
    minIntervalMs: 500, // 500ms between requests
    allowConcurrent: false, // One request at a time
  },
  // Global limits (per edge function instance)
  global: {
    maxConcurrentRequests: 50,
  },
} as const;

// ============================================
// RETRY CONFIGURATION
// ============================================

export const RETRY_CONFIG = {
  maxRetries: 3,
  initialDelayMs: 1000,
  maxDelayMs: 10000,
  backoffMultiplier: 2,
  retryableStatuses: [429, 500, 502, 503, 504],
} as const;

// ============================================
// SESSION MANAGEMENT
// ============================================

export const SESSION_CONFIG = {
  // Session timeout (30 minutes of inactivity)
  timeoutMs: 30 * 60 * 1000,
  // Voice session duration (5 minutes)
  voiceDurationMs: 5 * 60 * 1000,
  // Maximum sessions to keep in memory
  maxSessions: 100,
  // Silence handling
  presencePromptMs: 4000, // Prompt after 4 seconds of silence
  maxSilenceMs: 5000, // Max silence before intervention
} as const;

// ============================================
// CACHE CONFIGURATION
// ============================================

export const CACHE_CONFIG = {
  // Request deduplication
  requestCacheTtlMs: 5000, // 5 second deduplication window
  requestCacheMaxSize: 500,
  // System prompt caching (when using Gemini Caching API)
  systemPromptCacheTtlSeconds: 3600, // 1 hour
} as const;

// ============================================
// CORS HEADERS
// ============================================

export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
} as const;

// ============================================
// ERROR MESSAGES
// ============================================

export const ERROR_MESSAGES = {
  rateLimited: "Too many requests. Please wait a moment.",
  aiUnavailable: "AI service temporarily unavailable.",
  invalidRequest: "Invalid request format.",
  sessionExpired: "Session expired. Please start a new conversation.",
  internalError: "Something went wrong. Please try again.",
} as const;

// ============================================
// FALLBACK RESPONSES
// ============================================

export const FALLBACK_RESPONSES = {
  voice:
    "I'm here with you... let's take a slow breath together... In... and out.",
  text: "I'm here with you. Take a moment to breathe. You're safe here.",
  silenceFiller: "I'm right here with you... take your time.",
} as const;
