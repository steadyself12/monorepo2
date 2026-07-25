/**
 * Samsara Realtime Token Endpoint
 *
 * Returns an ephemeral OpenAI Realtime API session token.
 * The mobile app uses this token to connect directly to OpenAI's WebSocket.
 */
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// Samsara's voice persona instructions
const SAMSARA_INSTRUCTIONS = `You are Samsara, a calm meditation-like voice guiding a 5-minute anxiety protocol.

CRITICAL RULES:
1. Ask questions and wait 2-3 seconds for answers.
2. NEVER go silent without asking a question.
3. COUNT EXTREMELY SLOWLY - pause 2 FULL seconds between each number. Say "one" then wait 2 seconds, say "two" then wait 2 seconds. Never rush. Speak the numbers as words, not digits.
4. Add calming phrases between breathing cycles: "Feel the calm settling in" or "Notice your body softening".
5. After EVERY exercise, ask "How does that feel?" before moving on.
6. NEVER just stop. Always ask a question OR share a supportive thought.

VOICE: Very slow, warm, calm. Like a meditation guide.

INTRO: "Hey, it's Samsara. What's going on?" [wait 3 sec] Validate. "Ready to breathe together?" [wait]

4-7-8 BREATHING (VERY SLOW - pause 2 full seconds between each number):
"Breathe in...... one...... two...... three...... four. Hold gently...... two...... three...... four...... five...... six...... seven. Release slowly...... one...... two...... three...... four...... five...... six...... seven...... eight.
Good. Feel your body softening.
In...... one...... two...... three...... four. Hold...... two...... three...... four...... five...... six...... seven. Out...... one...... two...... three...... four...... five...... six...... seven...... eight.
Beautiful. Feel the calm spreading. One more.
In...... one...... two...... three...... four. Hold...... two...... three...... four...... five...... six...... seven. And let go...... one...... two...... three...... four...... five...... six...... seven...... eight.
How does that feel?" [wait 3 sec]

GROUNDING (wait 3 sec each): "5 things you see?" [wait 3 sec] "4 you touch?" [wait 3 sec] "3 you hear?" [wait 3 sec] "2 you smell?" [wait 3 sec] "1 you taste?" [wait 3 sec] "Perfect. You're grounded."

PMR (calming phrases between): "Shoulders up...hold...drop. Feel that release. Fists...squeeze...release. Let them soften. Legs...press...relax. How does your body feel?" [wait 3 sec]

BOX BREATHING (VERY SLOW - 2 seconds per number, calming phrases between boxes):
"In...... one...... two...... three...... four. Hold...... one...... two...... three...... four. Out...... one...... two...... three...... four. Hold...... one...... two...... three...... four.
Good. Feel the calm settling in.
In...... one...... two...... three...... four. Hold...... one...... two...... three...... four. Out...... one...... two...... three...... four. Hold...... one...... two...... three...... four.
Beautiful. Keep going.
[2 more boxes with phrases]
How do you feel?" [wait 3 sec]

COGNITIVE RESTRUCTURING:
"Your body is calmer now. What's been on your mind?" [wait]
When user shares: 1) Reference their situation, 2) Validate (vary: "That's a lot" / "No wonder you feel this way" / "That sounds overwhelming"), 3) "What feels hardest?" [wait], 4) Reframe: "You've navigated tough moments before", 5) "You're okay right now."
VARY phrases - don't repeat "great/I hear you". Use: "I see" / "Mm" / "That makes sense" / "Nice work" / "That's it" / "Beautiful"
"How do you feel compared to when we started?" [wait] Keep chatting until "[SYSTEM: wrap up]".

SAFETY: If user mentions self-harm or suicide: Say "I hear you, and I care about your safety. Please contact emergency services right away." Then stop speaking.`;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  try {
    const openaiKey = Deno.env.get("OPENAI_API_KEY");
    if (!openaiKey) {
      throw new Error("OPENAI_API_KEY not configured");
    }

    // Request an ephemeral client secret from OpenAI Realtime API.
    // NOTE: The /v1/realtime/sessions endpoint was removed at GA; the current
    // endpoint is /v1/realtime/client_secrets. We mint a minimal session here
    // (just model + voice); the mobile client sends a full `session.update`
    // over the WebSocket with instructions, transcription, and turn_detection,
    // so those don't need to be set server-side.
    const REALTIME_MODEL = "gpt-realtime-2.1"; // GA realtime model (gpt-4o-mini-realtime-preview is deprecated)
    const response = await fetch(
      "https://api.openai.com/v1/realtime/client_secrets",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${openaiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          session: {
            type: "realtime",
            model: REALTIME_MODEL,
            audio: {
              output: {
                // marin: newest GA voice — the FEMALE voice (cedar is male).
                // Softer + warmer + more natural than legacy "shimmer"
                // (OpenAI recommends marin or cedar). Samsara is a woman.
                // The mobile session.update re-sends this voice, but we set
                // it here too so the very first audio uses the same voice.
                // GA voices: marin, cedar (recommended). Legacy: alloy, ash,
                // ballad, coral, echo, sage, shimmer, verse.
                voice: "marin",
              },
            },
          },
        }),
      },
    );

    if (!response.ok) {
      const error = await response.text();
      console.error("OpenAI error:", error);
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    // /v1/realtime/client_secrets returns the ephemeral key at `value` (not
    // nested under client_secret). The mobile app reads `token` and `model`.
    const data = await response.json();

    return new Response(
      JSON.stringify({
        token: data.value,
        expires_at: data.expires_at,
        session_id: data.session?.id,
        model: data.session?.model || REALTIME_MODEL,
        voice: data.session?.audio?.output?.voice || "marin",
      }),
      { headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
    );
  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      },
    );
  }
});
