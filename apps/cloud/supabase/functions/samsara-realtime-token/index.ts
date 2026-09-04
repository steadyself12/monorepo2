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

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  try {
    const openaiKey = Deno.env.get("OPENAI_API_KEY");
    if (!openaiKey) {
      throw new Error("OPENAI_API_KEY not configured");
    }

    // WHICH MODEL. The session runs on TWO models, one at a time: the grounding
    // half on `gpt-realtime-2.1-mini` and the reframe half on the full
    // `gpt-realtime-2.1`. A Realtime session's model is fixed at connection —
    // `session.update` cannot change it — so the client mints a second token
    // mid-session and reconnects. See swapToReframeModel in
    // samsaraRealtimeService.ts.
    //
    // ALLOWLISTED, not passed through. The client picks from these two names
    // only: this endpoint mints spend against our OpenAI key, so an arbitrary
    // client-supplied model would let a caller select whatever is priciest.
    const DEFAULT_MODEL = "gpt-realtime-2.1";
    const ALLOWED_MODELS = new Set([
      "gpt-realtime-2.1",
      "gpt-realtime-2.1-mini",
    ]);

    let requestedModel: unknown;
    try {
      const body = await req.json();
      requestedModel = body?.model;
    } catch {
      // No body (or not JSON) — the caller wants the default.
    }

    const REALTIME_MODEL =
      typeof requestedModel === "string" && ALLOWED_MODELS.has(requestedModel)
        ? requestedModel
        : DEFAULT_MODEL;

    if (requestedModel && REALTIME_MODEL !== requestedModel) {
      console.warn(
        `Rejected model "${requestedModel}" — falling back to ${DEFAULT_MODEL}`,
      );
    }

    // Request an ephemeral client secret from OpenAI Realtime API.
    // NOTE: The /v1/realtime/sessions endpoint was removed at GA; the current
    // endpoint is /v1/realtime/client_secrets. We mint a minimal session here
    // (just model + voice); the mobile client sends a full `session.update`
    // over the WebSocket with instructions, transcription, and turn_detection,
    // so those don't need to be set server-side.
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
