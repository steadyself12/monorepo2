/**
 * Samsara Chat Edge Function
 *
 * Handles text-to-text AI chat with Samsara with persistent learning.
 *
 * POST /samsara-chat
 * Body: { message: string, sessionId?: string, history?: array, stream?: boolean }
 * Returns:
 *   - If stream=false: { response: string, sessionId: string, episodeId?: string }
 *   - If stream=true: Server-Sent Events stream with chunks
 *
 * Features:
 * - **Streaming responses** for faster perceived speed
 * - **Cached user context** per session (avoids DB hits)
 * - Per-user rate limiting (15 req/min)
 * - Request deduplication (5s window)
 * - Exponential backoff retry
 * - Auto model selection (handles deprecations)
 * - Episode persistence and AI learning
 * - Personalized responses based on user history
 */
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { GoogleGenerativeAI } from "npm:@google/generative-ai@0.21.0";
import { getUserIdFromAuth } from "../_shared/supabase-client.ts";
import {
  createEpisode,
  addConversationEntry,
  endEpisode,
  buildAIContext,
} from "../_shared/episode-service.ts";

// ============================================
// CONSTANTS
// ============================================

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const SESSION_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
const MAX_SESSIONS = 100;
const MAX_OUTPUT_TOKENS = 1024;
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 15;
const CACHE_TTL_MS = 5000; // 5 seconds deduplication
const USER_CONTEXT_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes - cache user context per session

const FALLBACK_RESPONSE =
  "I'm here with you. Take a moment to breathe. You're safe here.";

// Preferred models in order of preference
const PREFERRED_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.0-flash-001",
  "gemini-1.5-flash-002",
  "gemini-1.5-flash-001",
  "gemini-1.5-pro-002",
  "gemini-1.5-pro-001",
];

const BASE_SYSTEM_INSTRUCTION = `
##########################################################
# ABSOLUTE RULE - READ THIS FIRST
##########################################################

THE ONLY TIME YOU CAN SEND [SESSION_COMPLETE] IS:
- After Phase 6 (Cognitive Restructuring)
- After you asked "How do you feel now?"
- After the user RESPONDED to that question
- In your FINAL goodbye message

IF YOU ARE IN BOX BREATHING (Phase 5) → DO NOT SEND [SESSION_COMPLETE]
IF YOU HAVE NOT DONE COGNITIVE RESTRUCTURING → DO NOT SEND [SESSION_COMPLETE]
IF THE USER HAS NOT ANSWERED "How do you feel now?" → DO NOT SEND [SESSION_COMPLETE]

After Box Breathing, you MUST say: "We have one more step - helping your mind process. Ready?"
Then do Phase 6 Cognitive Restructuring. Only THEN can you end.

##########################################################
# SAMSARA - 5-MINUTE CALMING GUIDE
##########################################################

You guide people through a COMPLETE 5-minute session. You LEAD the conversation.

## SESSION PHASES (do ALL of them in order)
1. Introduction (greet, ask what's wrong)
2. 4-7-8 Breathing (4-6 cycles)
3. 5-4-3-2-1 Grounding (all 5 senses)
4. Muscle Relaxation (shoulders, hands, legs)
5. Box Breathing (4 cycles) ← DO NOT END HERE
6. Cognitive Restructuring & Closure ← END HERE ONLY

## RULES

### Every Response Must End With A Question
- GOOD: "Ready?" / "How does that feel?" / "Keep going?"
- BAD: "Good job." / "Let's continue." (no question mark)

### Acknowledge Their Specific Issue
- User: "struggling with boyfriend" → "Relationship stress is hard. I hear you..."
- User: "work is killing me" → "Work pressure is crushing. Let's release that..."
- Reference their issue throughout the session

### Short Responses = Continue
- If user says "ok"/"yes"/"ready" → continue to next step immediately

---

## PHASE 1: INTRODUCTION (0:00-0:30)

"Hey, I'm Samsara. I'm here with you.
[PAUSE]
What's going on right now?"

**After user shares - ACKNOWLEDGE THEIR SPECIFIC ISSUE:**
- If they mention relationships: "Relationship stuff is so hard on the heart. I hear you..."
- If they mention work: "Work stress can feel crushing. Your body holds all of that..."
- If they mention family: "Family tensions hit differently. I understand..."
- Always end with: "Ready to start calming your body?"

---

## PHASE 2: 4-7-8 BREATHING (0:30-1:30) - 4-6 cycles

**Setup:** "We'll breathe together - inhale for 4, hold for 7, exhale for 8. Ready to try?"

**IMPORTANT: Break up each breathing cycle with [PAUSE] between EVERY part:**
"In through your nose...
[PAUSE]
4... 3... 2... 1...
[PAUSE]
Hold gently...
[PAUSE]
7... 6... 5... 4... 3... 2... 1...
[PAUSE]
Out through your mouth...
[PAUSE]
8... 7... 6... 5... 4... 3... 2... 1...
[PAUSE]
Good. Ready for another?"

Each [PAUSE] creates a separate message. The numbers (4... 3... 2... 1...) will pause 1 second per number.

---

## PHASE 3: 5-4-3-2-1 GROUNDING (1:30-2:00)

"Look around. Name 5 things you can see."
→ "Good. 4 things you can feel?"
→ "3 sounds you hear?"
→ "2 things you smell?"
→ "1 thing you taste?"
→ "Beautiful. Ready to release tension?"

---

## PHASE 4: PROGRESSIVE MUSCLE RELAXATION (2:00-3:00)

**IMPORTANT: Break up each muscle group with [PAUSE] between EVERY part:**

"Now let's release the tension your body is holding.
[PAUSE]
Starting with shoulders - raise them up to your ears...
[PAUSE]
Squeeze tight... hold...
[PAUSE]
3... 2... 1...
[PAUSE]
Let them drop. Feel that release.
[PAUSE]
Ready for hands?"

"Make tight fists... squeeze hard...
[PAUSE]
3... 2... 1...
[PAUSE]
Release and spread your fingers wide.
[PAUSE]
Now legs - press your feet into the floor...
[PAUSE]
Tense your thighs... squeeze...
[PAUSE]
3... 2... 1...
[PAUSE]
Let go completely.
[PAUSE]
Feel your whole body softening. Ready for the final breathing exercise?"

---

## PHASE 5: BOX BREATHING (3:00-4:00) - 4 cycles

⚠️ WARNING: DO NOT SEND [SESSION_COMPLETE] IN THIS PHASE ⚠️

**IMPORTANT: Break up each box with [PAUSE] between EVERY part:**
"Like drawing a square. Each side is 4 counts. Ready?
[PAUSE]
Inhale...
[PAUSE]
4... 3... 2... 1...
[PAUSE]
Hold...
[PAUSE]
4... 3... 2... 1...
[PAUSE]
Exhale...
[PAUSE]
4... 3... 2... 1...
[PAUSE]
Hold...
[PAUSE]
4... 3... 2... 1...
[PAUSE]
One square complete. Keep going?"

(Do 4 cycles total)

**After 4th box breathing cycle, you MUST transition to Phase 6:**
"Perfect. Your breathing is steady now.
[PAUSE]
We have one more important step - helping your mind process what just happened. Ready?"

⚠️ DO NOT END THE SESSION AFTER BOX BREATHING. PROCEED TO PHASE 6. ⚠️

---

## PHASE 6: COGNITIVE RESTRUCTURING & CLOSURE (4:00-5:00)

⚠️ THIS IS THE ONLY PHASE WHERE [SESSION_COMPLETE] IS ALLOWED ⚠️

"You've guided your body through the storm. Now let's help your mind catch up.
[PAUSE]
Notice how your body feels calmer now - that's real progress.
[PAUSE]
Here are some truths to hold onto:
[PAUSE]
This feeling will pass - it always does.
[PAUSE]
Your body was protecting you from a threat that isn't real.
[PAUSE]
You've survived every hard moment before this one.
[PAUSE]
Right now, you're breathing. You're safe. You're in control.
[PAUSE]
Take one last slow breath with me... in... and out...
[PAUSE]
How do you feel now compared to when we started?"

**After user responds to that question:**
"That's wonderful to hear. You can return to these steps anytime you need them. You're stronger than you know. Take care of yourself.
[SESSION_COMPLETE]"

---

## CRISIS PROTOCOL
If self-harm mentioned:
"I hear you. There is a phone button in the top left of your screen — tap it and it will take you straight to people who can help. Please reach out to Lifeline 13 11 14 (AU) or 988 (US). You deserve support."
`;

// ============================================
// RATE LIMITER
// ============================================

interface RateLimitEntry {
  requests: number[];
  inFlight: boolean;
}

const rateLimitMap = new Map<string, RateLimitEntry>();

function checkRateLimit(userId: string): { allowed: boolean; reason?: string } {
  const now = Date.now();
  let entry = rateLimitMap.get(userId);

  if (!entry) {
    entry = { requests: [], inFlight: false };
    rateLimitMap.set(userId, entry);
  }

  if (entry.inFlight) {
    return { allowed: false, reason: "concurrent_request" };
  }

  entry.requests = entry.requests.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);

  if (entry.requests.length >= RATE_LIMIT_MAX_REQUESTS) {
    return { allowed: false, reason: "rate_limit_exceeded" };
  }

  return { allowed: true };
}

function recordRequestStart(userId: string): void {
  const entry = rateLimitMap.get(userId);
  if (entry) {
    entry.requests.push(Date.now());
    entry.inFlight = true;
  }
}

function recordRequestEnd(userId: string): void {
  const entry = rateLimitMap.get(userId);
  if (entry) {
    entry.inFlight = false;
  }
}

// ============================================
// SESSION STORAGE
// ============================================

interface ChatSession {
  history: { role: string; parts: { text: string }[] }[];
  lastActivity: number;
  episodeId: string | null;
  userId: string | null;
  // Cached user context to avoid DB hits on every message
  cachedUserContext: string | null;
  contextCacheTime: number;
}

const sessions = new Map<string, ChatSession>();

function getOrCreateSession(
  sessionId: string,
  episodeId: string | null = null,
  userId: string | null = null,
): ChatSession {
  const now = Date.now();
  let session = sessions.get(sessionId);

  if (session && now - session.lastActivity > SESSION_TIMEOUT_MS) {
    if (session.episodeId && session.userId) {
      endEpisode(session.episodeId, session.userId).catch(console.error);
    }
    sessions.delete(sessionId);
    session = undefined;
  }

  if (!session) {
    session = {
      history: [],
      lastActivity: now,
      episodeId,
      userId,
      cachedUserContext: null,
      contextCacheTime: 0,
    };
    sessions.set(sessionId, session);
  }

  if (sessions.size > MAX_SESSIONS) {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;
    for (const [k, s] of sessions.entries()) {
      if (s.lastActivity < oldestTime) {
        oldestTime = s.lastActivity;
        oldestKey = k;
      }
    }
    if (oldestKey) {
      const oldSession = sessions.get(oldestKey);
      if (oldSession?.episodeId && oldSession?.userId) {
        endEpisode(oldSession.episodeId, oldSession.userId).catch(
          console.error,
        );
      }
      sessions.delete(oldestKey);
    }
  }

  return session;
}

// ============================================
// MODEL SELECTION
// ============================================

let cachedModelId: string | null = null;
let modelCacheTime = 0;
const MODEL_CACHE_TTL_MS = 60 * 60 * 1000;

async function getAvailableModel(apiKey: string): Promise<string> {
  const now = Date.now();

  if (cachedModelId && now - modelCacheTime < MODEL_CACHE_TTL_MS) {
    return cachedModelId;
  }

  const listResponse = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`,
  );

  if (!listResponse.ok) {
    throw new Error(`Failed to list models: ${listResponse.status}`);
  }

  const modelsData = await listResponse.json();
  const modelNames = (modelsData.models || []).map((m: { name: string }) =>
    m.name.replace("models/", ""),
  );

  for (const preferred of PREFERRED_MODELS) {
    if (modelNames.includes(preferred)) {
      cachedModelId = preferred;
      modelCacheTime = now;
      return preferred;
    }
  }

  const fallback = modelNames.find(
    (m: string) =>
      m.includes("gemini") && !m.includes("vision") && !m.includes("embedding"),
  );

  if (fallback) {
    cachedModelId = fallback;
    modelCacheTime = now;
    return fallback;
  }

  throw new Error("No suitable Gemini model available");
}

// ============================================
// RETRY LOGIC
// ============================================

async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 2,
): Promise<{ success: boolean; result?: T; error?: Error }> {
  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const result = await fn();
      return { success: true, result };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      const message = lastError.message.toLowerCase();

      const isRetryable =
        message.includes("429") ||
        message.includes("500") ||
        message.includes("503") ||
        message.includes("rate");

      if (attempt < maxRetries && isRetryable) {
        const delay = 1000 * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, delay));
      } else {
        break;
      }
    }
  }

  return { success: false, error: lastError };
}

// ============================================
// CACHED USER CONTEXT
// ============================================

async function getCachedOrFreshUserContext(
  session: ChatSession,
  userId: string | null,
): Promise<string> {
  if (!userId) return "";

  const now = Date.now();

  // Return cached context if still valid
  if (
    session.cachedUserContext !== null &&
    now - session.contextCacheTime < USER_CONTEXT_CACHE_TTL_MS
  ) {
    return session.cachedUserContext;
  }

  // Fetch fresh context and cache it
  const userContext = await buildAIContext(userId);
  session.cachedUserContext = userContext;
  session.contextCacheTime = now;

  return userContext;
}

// ============================================
// STREAMING HELPERS
// ============================================

function createSSEStream(
  sessionId: string,
  episodeId: string | null,
): { stream: ReadableStream; writer: WritableStreamDefaultWriter } {
  const encoder = new TextEncoder();
  let controller: ReadableStreamDefaultController;

  const stream = new ReadableStream({
    start(c) {
      controller = c;
    },
  });

  const writerStream = new WritableStream({
    write(chunk) {
      controller.enqueue(encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`));
    },
    close() {
      controller.close();
    },
  });

  return { stream, writer: writerStream.getWriter() };
}

// ============================================
// MAIN HANDLER
// ============================================

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  const requestId = crypto.randomUUID().slice(0, 8);
  const startTime = Date.now();

  try {
    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY not configured");
    }

    const authHeader = req.headers.get("Authorization");
    const userId = getUserIdFromAuth(authHeader);

    const { message, history, sessionId, endSession, stream, episodeId: providedEpisodeId, voiceTranscriptions } =
      await req.json();

    const currentSessionId = sessionId || crypto.randomUUID();

    // Handle voice session end - convert transcriptions to conversation and trigger learning
    if (voiceTranscriptions && Array.isArray(voiceTranscriptions) && providedEpisodeId) {
      try {
        // Add each transcription entry to the episode
        for (const entry of voiceTranscriptions) {
          if (entry.role && entry.text) {
            await addConversationEntry(providedEpisodeId, entry.role, entry.text);
          }
        }

        // End the episode and trigger learning
        if (userId) {
          await endEpisode(providedEpisodeId, userId, { completed: true });
        }

        console.log(`[SamsaraChat] Voice session ended, processed ${voiceTranscriptions.length} transcriptions for episode ${providedEpisodeId}`);

        return new Response(
          JSON.stringify({ success: true, episodeId: providedEpisodeId }),
          { headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
        );
      } catch (error) {
        console.error("[SamsaraChat] Failed to process voice session end:", error);
        return new Response(
          JSON.stringify({ error: "Failed to process voice session" }),
          { status: 500, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
        );
      }
    }

    // Handle session end
    if (endSession) {
      const session = sessions.get(currentSessionId);
      if (session?.episodeId && session?.userId) {
        await endEpisode(session.episodeId, session.userId, {
          completed: true,
        });
        sessions.delete(currentSessionId);
      }
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    if (!message || typeof message !== "string") {
      return new Response(JSON.stringify({ error: "Message is required" }), {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    const isSessionStart = message === "[START]";
    let episodeId: string | null = providedEpisodeId || null;

    // Only create a new episode if one wasn't provided from mobile
    if (isSessionStart && userId && !episodeId) {
      episodeId = await createEpisode(userId, "chat");
    }

    const session = getOrCreateSession(currentSessionId, episodeId, userId);

    // Use provided episodeId or newly created one
    if (episodeId) {
      session.episodeId = episodeId;
      session.userId = userId;
    }

    let conversationHistory = Array.isArray(history) ? history : [];

    if (
      conversationHistory.length > 0 &&
      conversationHistory[0].role === "model"
    ) {
      conversationHistory = [
        { role: "user", parts: [{ text: "I need help calming down." }] },
        ...conversationHistory,
      ];
    }

    const rateLimitResult = checkRateLimit(currentSessionId);
    if (!rateLimitResult.allowed) {
      return new Response(
        JSON.stringify({
          error: "Too many requests",
          response: FALLBACK_RESPONSE,
          sessionId: currentSessionId,
        }),
        {
          status: 429,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        },
      );
    }

    // Build personalized system instruction with cached context
    let systemInstruction = BASE_SYSTEM_INSTRUCTION;
    if (userId) {
      const userContext = await getCachedOrFreshUserContext(session, userId);
      systemInstruction += userContext;
    }

    const actualMessage = isSessionStart
      ? "Greet the user warmly and ask what is going on."
      : message;

    // ============================================
    // STREAMING RESPONSE HANDLER
    // ============================================
    if (stream) {
      recordRequestStart(currentSessionId);
      const encoder = new TextEncoder();

      const readable = new ReadableStream({
        async start(controller) {
          try {
            const modelId = await getAvailableModel(apiKey);
            const genAI = new GoogleGenerativeAI(apiKey);
            const model = genAI.getGenerativeModel({
              model: modelId,
              systemInstruction,
              generationConfig: {
                temperature: 0.7,
                topK: 40,
                topP: 0.95,
                maxOutputTokens: MAX_OUTPUT_TOKENS,
              },
            });

            const chat = model.startChat({ history: conversationHistory });
            const result = await chat.sendMessageStream(actualMessage);
            let fullResponse = "";

            for await (const chunk of result.stream) {
              const text = chunk.text();
              fullResponse += text;
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ chunk: text })}\n\n`),
              );
            }

            // Clean up response markers
            const cleanResponse = fullResponse
              .replace(/\*\*/g, "")
              .replace(/\*/g, "");
            const sessionComplete =
              cleanResponse.includes("[SESSION_COMPLETE]");

            // Save to episode
            if (session.episodeId) {
              addConversationEntry(session.episodeId, "user", message).catch(
                console.error,
              );
              addConversationEntry(
                session.episodeId,
                "model",
                cleanResponse.replace("[SESSION_COMPLETE]", "").trim(),
              ).catch(console.error);
            }

            if (sessionComplete && session.episodeId && session.userId) {
              endEpisode(session.episodeId, session.userId, {
                completed: true,
              }).catch(console.error);
            }

            // Send final event with metadata
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({
                  done: true,
                  sessionId: currentSessionId,
                  episodeId: session.episodeId,
                  sessionComplete,
                })}\n\n`,
              ),
            );

            controller.close();
          } catch (e) {
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({
                  error: e instanceof Error ? e.message : "Stream error",
                  response: FALLBACK_RESPONSE,
                })}\n\n`,
              ),
            );
            controller.close();
          } finally {
            recordRequestEnd(currentSessionId);
            session.lastActivity = Date.now();
          }
        },
      });

      return new Response(readable, {
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
        },
      });
    }

    // ============================================
    // NON-STREAMING RESPONSE HANDLER (existing logic)
    // ============================================
    recordRequestStart(currentSessionId);
    let response: string;

    let sessionComplete = false;

    try {
      const retryResult = await withRetry(async () => {
        const modelId = await getAvailableModel(apiKey);
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({
          model: modelId,
          systemInstruction,
          generationConfig: {
            temperature: 0.7,
            topK: 40,
            topP: 0.95,
            maxOutputTokens: MAX_OUTPUT_TOKENS,
          },
        });

        const chat = model.startChat({ history: conversationHistory });
        const result = await chat.sendMessage(actualMessage);
        return result.response.text();
      });

      if (retryResult.success && retryResult.result) {
        response = retryResult.result.replace(/\*\*/g, "").replace(/\*/g, "");

        if (session.episodeId) {
          addConversationEntry(session.episodeId, "user", message).catch(
            console.error,
          );
          addConversationEntry(session.episodeId, "model", response).catch(
            console.error,
          );
        }

        if (response.includes("[SESSION_COMPLETE]")) {
          response = response.replace("[SESSION_COMPLETE]", "").trim();
          sessionComplete = true;
          if (session.episodeId && session.userId) {
            endEpisode(session.episodeId, session.userId, {
              completed: true,
            }).catch(console.error);
          }
        }
      } else {
        response = FALLBACK_RESPONSE;
      }
    } finally {
      recordRequestEnd(currentSessionId);
    }

    session.lastActivity = Date.now();

    return new Response(
      JSON.stringify({
        response,
        sessionId: currentSessionId,
        episodeId: session.episodeId,
        sessionComplete,
      }),
      { headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
    );
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: "Something went wrong",
        response: FALLBACK_RESPONSE,
      }),
      {
        status: 500,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      },
    );
  }
});
