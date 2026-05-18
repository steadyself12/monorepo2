/**
 * Samsara Text Service
 *
 * Text-to-text AI service using backend Supabase Edge Function
 * Calls /samsara-chat endpoint for AI responses
 * Falls back to offline responses when backend is unavailable
 * Supports structured 5-minute session with greetings and idle prompts
 */
import { supabase } from "../../../lib/supabase";
import { supabaseUrl, supabaseAnonKey } from "../../../constants/supabase";
import EventSource from "react-native-sse";
import type {
  MessageEvent,
  ErrorEvent,
  TimeoutEvent,
  ExceptionEvent,
  CloseEvent,
} from "react-native-sse";

// Fallback responses when backend is unavailable
const FALLBACK_RESPONSES = [
  "I hear you. Take a moment to breathe deeply. You're safe here.",
  "Thank you for sharing that with me. Let's take this one step at a time.",
  "I understand. Take a deep breath with me. In... and out.",
  "You're not alone in this. Let's keep going together.",
];

// Idle prompts when user hasn't responded
const IDLE_PROMPTS = [
  "Take your time. I'm here whenever you're ready.",
  "I'm still here with you. Ready to continue when you are.",
];

class SamsaraTextService {
  private sessionId: string | null = null;
  private chatHistory: { role: "user" | "model"; content: string }[] = [];
  private responseIndex = 0;
  private idlePromptIndex = 0;
  private currentEventSource: EventSource | null = null;

  /**
   * Get a fallback response when backend is unavailable
   */
  private getFallbackResponse(): string {
    const response = FALLBACK_RESPONSES[this.responseIndex];
    this.responseIndex = (this.responseIndex + 1) % FALLBACK_RESPONSES.length;
    return response;
  }

  /**
   * Get an idle prompt when user hasn't responded
   */
  private getIdlePrompt(): string {
    const prompt = IDLE_PROMPTS[this.idlePromptIndex];
    this.idlePromptIndex = (this.idlePromptIndex + 1) % IDLE_PROMPTS.length;
    return prompt;
  }

  /**
   * Convert local history to Gemini format for API
   */
  private getGeminiHistory(): { role: string; parts: { text: string }[] }[] {
    return this.chatHistory.map((entry) => ({
      role: entry.role === "model" ? "model" : "user",
      parts: [{ text: entry.content }],
    }));
  }

  /**
   * Send a message and get a response from the backend
   * Handles special markers:
   * - [SESSION_START]: Requests AI-led greeting from backend
   * - [USER_IDLE]: Returns idle prompt or calls backend for contextual prompt
   */
  async sendMessage(userMessage: string): Promise<string> {
    // Handle session start - get AI greeting from backend
    if (userMessage === "[SESSION_START]") {
      // Reset session for fresh start
      this.sessionId = null;
      this.chatHistory = [];

      try {
        const { data, error } = await supabase.functions.invoke(
          "samsara-chat",
          {
            body: {
              message: "[START]",
              history: [],
            },
          },
        );

        if (error) {
          throw error;
        }

        if (data?.response) {
          if (data.sessionId) {
            this.sessionId = data.sessionId;
          }
          this.chatHistory.push({
            role: "model",
            content: data.response,
          });
          return data.response;
        }
      } catch {
        // Fallback to local greeting
      }

      // Fallback greeting if backend fails
      const greeting =
        "Hey, I'm Samsara. I'm here with you. What's going on right now?";
      this.chatHistory.push({
        role: "model",
        content: greeting,
      });
      return greeting;
    }

    // Handle user idle - return a gentle prompt
    if (userMessage === "[USER_IDLE]") {
      try {
        const { data, error } = await supabase.functions.invoke(
          "samsara-chat",
          {
            body: {
              message:
                "The user has been quiet. Send a gentle prompt to continue.",
              history: this.getGeminiHistory(),
            },
          },
        );

        if (!error && data?.response) {
          this.chatHistory.push({
            role: "model",
            content: data.response,
          });
          return data.response;
        }
      } catch {
        // Fallback to local idle prompt
      }

      const idlePrompt = this.getIdlePrompt();
      this.chatHistory.push({
        role: "model",
        content: idlePrompt,
      });
      return idlePrompt;
    }

    // Regular message - add to history first
    this.chatHistory.push({
      role: "user",
      content: userMessage,
    });

    try {
      // Call the backend API with conversation history
      const historyToSend = this.getGeminiHistory().slice(0, -1); // Send history WITHOUT current message

      const { data, error } = await supabase.functions.invoke("samsara-chat", {
        body: {
          message: userMessage,
          history: historyToSend,
        },
      });

      if (error) {
        throw new Error(error.message || "Request failed");
      }

      if (!data || !data.response) {
        throw new Error("No response from AI");
      }

      const modelResponse = data.response;
      const isSessionComplete = data.sessionComplete === true;

      // Add model response to local history
      this.chatHistory.push({
        role: "model",
        content: modelResponse,
      });

      // Append [SESSION_COMPLETE] marker if backend signals session is done
      // This allows the hook to detect completion without parsing the response text
      if (isSessionComplete) {
        return modelResponse + "[SESSION_COMPLETE]";
      }

      return modelResponse;
    } catch {
      // Use fallback response when backend is unavailable
      const fallbackResponse = this.getFallbackResponse();

      this.chatHistory.push({
        role: "model",
        content: fallbackResponse,
      });

      return fallbackResponse;
    }
  }

  /**
   * Send a message with streaming response
   * Uses react-native-sse for progressive text delivery via XMLHttpRequest
   * @param userMessage The message to send
   * @param onChunk Callback for each chunk of text received
   * @param episodeId Optional episode ID from mobile for unified tracking
   */
  async sendMessageStreaming(
    userMessage: string,
    onChunk: (text: string) => void,
    episodeId?: string,
  ): Promise<{
    fullResponse: string;
    sessionComplete: boolean;
    episodeId?: string;
  }> {
    const { data: authData } = await supabase.auth.getSession();
    const url = `${supabaseUrl}/functions/v1/samsara-chat`;

    // CRITICAL: Validate auth token exists before making request
    const accessToken = authData.session?.access_token;
    if (!accessToken) {
      // Return fallback response if not authenticated
      const fallback = "I'm having trouble connecting. Please try again in a moment.";
      onChunk(fallback);
      return { fullResponse: fallback, sessionComplete: false, episodeId: undefined };
    }

    // Handle session start
    const isSessionStart = userMessage === "[SESSION_START]";
    if (isSessionStart) {
      this.sessionId = null;
      this.chatHistory = [];
    } else {
      // Regular message - add to history
      this.chatHistory.push({ role: "user", content: userMessage });
    }

    const historyToSend = isSessionStart
      ? []
      : this.getGeminiHistory().slice(0, -1);
    const messageToSend = isSessionStart ? "[START]" : userMessage;

    // Timeout to prevent hanging forever (30 seconds)
    const STREAM_TIMEOUT_MS = 30000;

    return new Promise((resolve) => {
      let fullResponse = "";
      let sessionComplete = false;
      let returnedEpisodeId: string | undefined; // Renamed to avoid shadowing parameter
      let timeoutId: ReturnType<typeof setTimeout> | null = null;

      // Close any existing EventSource connection
      if (this.currentEventSource) {
        this.currentEventSource.close();
        this.currentEventSource = null;
      }

      const es = new EventSource(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
          apikey: supabaseAnonKey,
        },
        body: JSON.stringify({
          message: messageToSend,
          history: historyToSend,
          stream: true,
          ...(episodeId && { episodeId }),
        }),
      });

      // Track the current EventSource for abort functionality
      this.currentEventSource = es;

      // Set timeout to prevent hanging forever
      timeoutId = setTimeout(() => {
        if (__DEV__) console.warn("[SamsaraTextService] Stream timeout - no response received");
        es.close();
        this.currentEventSource = null;
        if (!fullResponse) {
          const fallback = isSessionStart
            ? "Hey, I'm Samsara. I'm here with you. What's going on right now?"
            : this.getFallbackResponse();
          fullResponse = fallback;
          onChunk(fallback);
        }
        this.chatHistory.push({ role: "model", content: fullResponse });
        resolve({ fullResponse, sessionComplete: false, episodeId: returnedEpisodeId });
      }, STREAM_TIMEOUT_MS);

      es.addEventListener("message", (event: MessageEvent) => {
        // Reset timeout on each message (connection is alive)
        if (timeoutId) {
          clearTimeout(timeoutId);
          timeoutId = setTimeout(() => {
            if (__DEV__) console.warn("[SamsaraTextService] Stream timeout after partial response");
            es.close();
            this.currentEventSource = null;
            this.chatHistory.push({ role: "model", content: fullResponse });
            resolve({ fullResponse, sessionComplete: false, episodeId: returnedEpisodeId });
          }, STREAM_TIMEOUT_MS);
        }

        if (event.data) {
          try {
            const parsed = JSON.parse(event.data);
            if (parsed.chunk) {
              // Clean markdown formatting as it arrives
              const cleanChunk = String(parsed.chunk)
                .replace(/\*\*/g, "")
                .replace(/\*/g, "");
              fullResponse += cleanChunk;
              onChunk(cleanChunk);
            }
            if (parsed.done) {
              // Clear timeout - we're done
              if (timeoutId) clearTimeout(timeoutId);
              sessionComplete = parsed.sessionComplete || false;
              returnedEpisodeId = parsed.episodeId;
              if (parsed.sessionId) {
                this.sessionId = parsed.sessionId;
              }
              // Close connection when done
              es.close();
              this.currentEventSource = null;
            }
            if (parsed.error) {
              if (__DEV__) {
                console.error(
                  "[SamsaraTextService] Stream error:",
                  parsed.error,
                );
              }
            }
          } catch {
            // Skip malformed JSON
          }
        }
      });

      es.addEventListener(
        "error",
        (event: ErrorEvent | TimeoutEvent | ExceptionEvent) => {
          // Clear timeout on error
          if (timeoutId) clearTimeout(timeoutId);
          if (__DEV__) {
            const message = "message" in event ? event.message : event.type;
            console.error("[SamsaraTextService] SSE error:", message);
          }
          es.close();
          this.currentEventSource = null;
          // If no response yet, use fallback
          if (!fullResponse) {
            const fallback = isSessionStart
              ? "Hey, I'm Samsara. I'm here with you. What's going on right now?"
              : this.getFallbackResponse();
            fullResponse = fallback;
            onChunk(fallback);
          }
          this.chatHistory.push({ role: "model", content: fullResponse });
          resolve({ fullResponse, sessionComplete: false, episodeId: returnedEpisodeId });
        },
      );

      es.addEventListener("close", (event: CloseEvent) => {
        // Clear timeout on close
        if (timeoutId) clearTimeout(timeoutId);
        // Stream completed
        this.currentEventSource = null;
        if (fullResponse) {
          this.chatHistory.push({ role: "model", content: fullResponse });
        }
        resolve({ fullResponse, sessionComplete, episodeId: returnedEpisodeId });
      });
    });
  }

  /**
   * Abort any ongoing streaming request
   * Call this when component unmounts or user navigates away
   */
  abortStreaming(): void {
    if (this.currentEventSource) {
      this.currentEventSource.close();
      this.currentEventSource = null;
    }
  }

  /**
   * Reset the conversation history
   */
  resetConversation() {
    this.abortStreaming();
    this.chatHistory = [];
    this.sessionId = null;
    this.responseIndex = 0;
    this.idlePromptIndex = 0;
  }
}

// Export singleton instance
export const samsaraTextService = new SamsaraTextService();
export default samsaraTextService;
