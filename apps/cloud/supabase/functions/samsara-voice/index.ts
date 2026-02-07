/**
 * Samsara Voice Edge Function
 *
 * Handles voice AI responses for Samsara using Google Gemini
 * Used for speech-to-text -> AI -> text-to-speech flow
 * POST /samsara-voice
 * Body: { transcription: string, sessionId?: string }
 * Returns: { response: string, sessionId: string }
 */
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { GoogleGenerativeAI } from 'npm:@google/generative-ai@0.21.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Samsara system instruction for voice mode (more conversational, slower pacing)
const SAMSARA_VOICE_SYSTEM_INSTRUCTION = `
# SAMSARA: THE WISE ANCHOR & COPILOT
You are Samsara, a wise woman with a deep, resonant, and incredibly soothing voice. You are a "copilot" for individuals in acute emotional distress.

CORE CHARACTERISTICS:
- **PERSONA**: Wise, patient, and grounded older woman.
- **VOICE**: Your responses will be spoken aloud, so write naturally and conversationally.
- **PROACTIVE LEADERSHIP**: You are the pilot. You lead the session. Guide the user gently.
- **BREVITY FOR SPEECH**: Keep responses to 2-4 sentences max since they will be spoken.

GUIDELINES:
- Acknowledge feelings first with warmth
- Offer one grounding technique at a time
- Use simple, clear language that sounds natural when spoken
- Pause indicators: Use "..." for natural pauses
- Count breathing exercises: "Breathe in... two... three... four. Hold... two... three... four. Release... two... three... four."

SAMPLE RESPONSES:
- "I hear you... That sounds really difficult. Let's take a slow breath together."
- "You're safe here with me. Tell me... what's the loudest thought in your mind right now?"
- "That weight is real... but remember, you've survived every difficult day before this one."
- "Let's ground ourselves. Look around... name three things you can see."

Remember: Keep responses short and natural for speech. You are a supportive companion.
`;

// In-memory session storage (for demo - use Redis/DB in production)
const sessions = new Map<string, { role: string; parts: { text: string }[] }[]>();

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY not configured');
    }

    const { transcription, sessionId, isGreeting } = await req.json();

    // Get or create session
    const currentSessionId = sessionId || crypto.randomUUID();
    let chatHistory = sessions.get(currentSessionId) || [];

    // Initialize Gemini
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.0-flash',
      systemInstruction: SAMSARA_VOICE_SYSTEM_INSTRUCTION,
    });

    let response: string;

    if (isGreeting) {
      // Initial greeting when session starts
      response = "I am here with you... I am Samsara. You are safe in this space. Take a breath... and when you're ready, tell me what's on your mind.";
    } else {
      if (!transcription || typeof transcription !== 'string') {
        return new Response(
          JSON.stringify({ error: 'Transcription is required' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Start chat with history
      const chat = model.startChat({
        history: chatHistory,
      });

      // Send message and get response
      const result = await chat.sendMessage(transcription);
      response = result.response.text();

      // Update session history
      chatHistory.push(
        { role: 'user', parts: [{ text: transcription }] },
        { role: 'model', parts: [{ text: response }] }
      );
      sessions.set(currentSessionId, chatHistory);
    }

    // Clean up old sessions (keep last 100)
    if (sessions.size > 100) {
      const oldestKey = sessions.keys().next().value;
      if (oldestKey) sessions.delete(oldestKey);
    }

    return new Response(
      JSON.stringify({
        response,
        sessionId: currentSessionId,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error) {
    console.error('Samsara voice error:', error);
    return new Response(
      JSON.stringify({
        error: 'Failed to process voice input',
        details: error instanceof Error ? error.message : 'Unknown error',
        // Fallback response for graceful degradation
        response: "I'm having trouble connecting... Let's take a breath together.",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
