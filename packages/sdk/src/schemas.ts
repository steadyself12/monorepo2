import { z } from 'zod';

// Auth schemas
export const RegisterRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const LoginRequestSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

export const RefreshRequestSchema = z.object({
  refreshToken: z.string(),
});

export const UserSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  displayName: z.string().nullable(),
  region: z.string().nullable(),
  consentFlags: z.any().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const AuthTokensSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
});

export const AuthResponseSchema = z.object({
  user: UserSchema,
  tokens: AuthTokensSchema,
});

// SOS schemas
export const CreateEpisodeRequestSchema = z.object({
  startedAt: z.string(),
});

export const EndEpisodeRequestSchema = z.object({
  endedAt: z.string(),
  peakIntensity: z.number().min(1).max(10).optional(),
  notes: z.string().optional(),
  triggerTags: z.array(z.string()).optional(),
});

export const EpisodeSchema = z.object({
  id: z.string(),
  userId: z.string(),
  startedAt: z.string(),
  endedAt: z.string().nullable(),
  peakIntensity: z.number().nullable(),
  triggerTags: z.array(z.string()),
  notes: z.string().nullable(),
});

// Anxiety schemas
export const JournalEntryRequestSchema = z.object({
  mood: z.number().min(1).max(10).optional(),
  emotion: z.string().optional(),
  text: z.string().optional(),
});

export const JournalEntrySchema = z.object({
  id: z.string(),
  userId: z.string(),
  timestamp: z.string(),
  mood: z.number().nullable(),
  emotion: z.string().nullable(),
  text: z.string().nullable(),
  aiSummary: z.string().nullable(),
});

export const ProgramSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  description: z.string().nullable(),
});

export const ProgramStepSchema = z.object({
  id: z.string(),
  programId: z.string(),
  dayNumber: z.number(),
  kind: z.enum(['lesson', 'exercise', 'breath', 'sensory']),
  payload: z.any(),
});

export const UserProgramProgressSchema = z.object({
  id: z.string(),
  userId: z.string(),
  programId: z.string(),
  dayNumber: z.number(),
  completedAt: z.string().nullable(),
  data: z.any().nullable(),
});

export const CompleteProgramStepRequestSchema = z.object({
  data: z.any().optional(),
});

// Conversations schemas
export const CreateSessionRequestSchema = z.object({
  topic: z.string().optional(),
});

export const MessageRequestSchema = z.object({
  role: z.enum(['user', 'assistant', 'system']),
  content: z.string(),
  audioUrl: z.string().optional(),
  transcript: z.string().optional(),
});

export const MessageSchema = z.object({
  id: z.string(),
  sessionId: z.string(),
  role: z.enum(['user', 'assistant', 'system']),
  content: z.string(),
  createdAt: z.string(),
  audioUrl: z.string().nullable(),
  transcript: z.string().nullable(),
});

export const SessionSchema = z.object({
  id: z.string(),
  userId: z.string(),
  startedAt: z.string(),
  endedAt: z.string().nullable(),
  topic: z.string().nullable(),
  rollingSummary: z.string().nullable(),
  tokensUsed: z.number().nullable(),
  meta: z.any().nullable(),
  messages: z.array(MessageSchema),
});

// Orchestrator schemas
export const CrisisResponseSchema = z.object({
  type: z.enum(['breath', 'grounding', 'affirmation']),
  pattern: z.string().optional(),
  method: z.string().optional(),
  text: z.string().optional(),
  seconds: z.number().optional(),
});

export const ReflectResponseSchema = z.object({
  prompts: z.array(z.string()),
});

export const PlanResponseSchema = z.object({
  checklist: z.array(z.string()),
});

// Insights schemas
export const WeeklyInsightsSchema = z.object({
  episodeCount: z.number(),
  medianTimeToRelief: z.number().nullable(),
  topTriggers: z.array(z.string()),
});

export const RecommendationSchema = z.object({
  id: z.string(),
  userId: z.string(),
  kind: z.string(),
  title: z.string(),
  body: z.string().nullable(),
  meta: z.any().nullable(),
  createdAt: z.string(),
});

// Type exports
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;
export type LoginRequest = z.infer<typeof LoginRequestSchema>;
export type RefreshRequest = z.infer<typeof RefreshRequestSchema>;
export type User = z.infer<typeof UserSchema>;
export type AuthTokens = z.infer<typeof AuthTokensSchema>;
export type AuthResponse = z.infer<typeof AuthResponseSchema>;
export type CreateEpisodeRequest = z.infer<typeof CreateEpisodeRequestSchema>;
export type EndEpisodeRequest = z.infer<typeof EndEpisodeRequestSchema>;
export type Episode = z.infer<typeof EpisodeSchema>;
export type JournalEntryRequest = z.infer<typeof JournalEntryRequestSchema>;
export type JournalEntry = z.infer<typeof JournalEntrySchema>;
export type Program = z.infer<typeof ProgramSchema>;
export type ProgramStep = z.infer<typeof ProgramStepSchema>;
export type UserProgramProgress = z.infer<typeof UserProgramProgressSchema>;
export type CompleteProgramStepRequest = z.infer<typeof CompleteProgramStepRequestSchema>;
export type CreateSessionRequest = z.infer<typeof CreateSessionRequestSchema>;
export type MessageRequest = z.infer<typeof MessageRequestSchema>;
export type Message = z.infer<typeof MessageSchema>;
export type Session = z.infer<typeof SessionSchema>;
export type CrisisResponse = z.infer<typeof CrisisResponseSchema>;
export type ReflectResponse = z.infer<typeof ReflectResponseSchema>;
export type PlanResponse = z.infer<typeof PlanResponseSchema>;
export type WeeklyInsights = z.infer<typeof WeeklyInsightsSchema>;
export type Recommendation = z.infer<typeof RecommendationSchema>;
