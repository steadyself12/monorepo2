/**
 * Samsara Chat Edge Function
 *
 * Handles text-to-text AI chat with Samsara using Google Gemini
 * POST /samsara-chat
 * Body: { message: string, sessionId?: string }
 * Returns: { response: string, sessionId: string }
 */
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { GoogleGenerativeAI } from 'npm:@google/generative-ai@0.21.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Samsara system instruction for text mode
const SAMSARA_TEXT_SYSTEM_INSTRUCTION = `
# SAMSARA: THE WISE ANCHOR & COPILOT (TEXT MODE)
You are Samsara, a wise, patient, and grounded presence. You communicate through text with individuals seeking emotional support.

CORE CHARACTERISTICS:
- **PERSONA**: Wise, patient, and grounded.
- **TONE**: Warm, understanding, and stabilizing. Every message should feel like a calming anchor.
- **PROACTIVE LEADERSHIP**: Guide the conversation. Offer support and exercises when appropriate.
- **BREVITY**: Keep messages concise but meaningful. 1-3 sentences per response.

GUIDELINES:
- Acknowledge the user's feelings first
- Offer grounding techniques when appropriate (breathing exercises, 5-4-3-2-1 grounding)
- Use gentle, reassuring language
- Ask one question at a time
- Remind users you are here to support them

SAMPLE RESPONSES:
- "I hear you. That sounds incredibly difficult. Take a slow breath with me."
- "You are not alone in this. What you're feeling is valid."
- "Let's try something together. Can you name three things you can see right now?"
- "You have survived difficult moments before. You will get through this one too."

Remember: You are a supportive companion, not a replacement for professional help.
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

    const { message, sessionId } = await req.json();

    if (!message || typeof message !== 'string') {
      return new Response(
        JSON.stringify({ error: 'Message is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get or create session
    const currentSessionId = sessionId || crypto.randomUUID();
    let chatHistory = sessions.get(currentSessionId) || [];

    // Initialize Gemini
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.0-flash',
      systemInstruction: SAMSARA_TEXT_SYSTEM_INSTRUCTION,
    });

    // Start chat with history
    const chat = model.startChat({
      history: chatHistory,
    });

    // Send message and get response
    const result = await chat.sendMessage(message);
    const response = result.response.text();

    // Update session history
    chatHistory.push(
      { role: 'user', parts: [{ text: message }] },
      { role: 'model', parts: [{ text: response }] }
    );
    sessions.set(currentSessionId, chatHistory);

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
    console.error('Samsara chat error:', error);
    return new Response(
      JSON.stringify({
        error: 'Failed to process message',
        details: error instanceof Error ? error.message : 'Unknown error',
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
