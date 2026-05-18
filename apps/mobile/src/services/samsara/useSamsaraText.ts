/**
 * useSamsaraText Hook
 *
 * React hook for text-to-text interaction with Samsara AI
 * Structured 5-minute session similar to voice mode
 */
import { useState, useCallback, useRef, useEffect } from "react";
import { SessionStatus, SamsaraMessage, SamsaraTextState } from "./types";
import { samsaraTextService } from "./samsaraTextService";

// Session constants
// Session timer is 10 minutes to account for pauses between messages
// The actual session content is ~5 minutes but with [PAUSE] delays it takes longer
const SESSION_DURATION_MS = 10 * 60 * 1000; // 10 minutes
const IDLE_PROMPT_MS = 45 * 1000; // Prompt after 45 seconds of inactivity

// Calculate delay based on message content
const getAdaptiveDelay = (text: string): number => {
  // Check if this is a countdown (e.g., "7... 6... 5... 4... 3... 2... 1...")
  const countMatch = text.match(/(\d+)\.\.\./g);
  if (countMatch && countMatch.length > 0) {
    // Count how many numbers - each number = ~1 second
    const count = countMatch.length;
    return count * 1000; // 1 second per number
  }

  // Check for specific patterns
  if (text.match(/hold|exhale|inhale/i)) {
    return 2000; // Breathing instruction - 2 seconds
  }

  // Default short pause for regular text
  return 1200;
};

export interface UseSamsaraTextOptions {
  /** Episode ID from mobile for unified tracking */
  episodeId?: string;
}

export interface UseSamsaraTextReturn {
  state: SamsaraTextState;
  /** Start the session - sends initial AI greeting */
  startSession: () => Promise<void>;
  /** Send a message during session */
  sendMessage: (message: string) => Promise<void>;
  /** Reset and end conversation */
  resetConversation: () => void;
  /** Time remaining in session (ms) */
  timeRemaining: number;
  /** Whether session has completed (AI signaled or time expired) */
  isSessionComplete: boolean;
}

export const useSamsaraText = (options: UseSamsaraTextOptions = {}): UseSamsaraTextReturn => {
  const { episodeId } = options;
  const [state, setState] = useState<SamsaraTextState>({
    status: SessionStatus.IDLE,
    messages: [],
    isTyping: false,
    error: null,
  });
  const [timeRemaining, setTimeRemaining] = useState(SESSION_DURATION_MS);
  const [isSessionComplete, setIsSessionComplete] = useState(false);
  const sessionStartRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastActivityRef = useRef<number>(Date.now());

  // Check if AI response contains session complete signal
  const checkSessionComplete = useCallback(
    (response: string): { text: string; isComplete: boolean } => {
      const isComplete = response.includes("[SESSION_COMPLETE]");
      const text = response.replace("[SESSION_COMPLETE]", "").trim();
      return { text, isComplete };
    },
    [],
  );

  // Process response with [PAUSE] markers - sends multiple messages with delays
  const processResponseWithPauses = useCallback(
    async (rawResponse: string, baseId: string): Promise<void> => {
      const { text, isComplete } = checkSessionComplete(rawResponse);

      // Split by [PAUSE] and filter empty chunks
      const chunks = text
        .split("[PAUSE]")
        .map((chunk) => chunk.trim())
        .filter((chunk) => chunk.length > 0);

      if (chunks.length === 0) return;

      // Send each chunk with a delay
      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];
        const isLastChunk = i === chunks.length - 1;

        // Add this chunk as a message
        const chunkMessage: SamsaraMessage = {
          id: `${baseId}-${i}-${Date.now()}`,
          role: "model",
          content: chunk,
          timestamp: Date.now(),
        };

        setState((prev) => ({
          ...prev,
          messages: [...prev.messages, chunkMessage],
          isTyping: !isLastChunk, // Keep typing indicator if more chunks coming
        }));

        // If not the last chunk, wait before sending next (adaptive timing)
        if (!isLastChunk) {
          const delay = getAdaptiveDelay(chunk);
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }

      // Set session complete if signaled
      if (isComplete) {
        setIsSessionComplete(true);
      }

      // Turn off typing indicator
      setState((prev) => ({ ...prev, isTyping: false }));
    },
    [checkSessionComplete],
  );

  // Clear timers on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, []);

  // Reset idle timer on activity
  const resetIdleTimer = useCallback(() => {
    lastActivityRef.current = Date.now();
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);

    // Only set idle timer if session is active and not complete
    if (state.status === SessionStatus.ACTIVE && !isSessionComplete) {
      idleTimerRef.current = setTimeout(async () => {
        // Send a gentle prompt if user has been idle
        if (
          state.status === SessionStatus.ACTIVE &&
          !state.isTyping &&
          !isSessionComplete
        ) {
          try {
            setState((prev) => ({ ...prev, isTyping: true }));
            const rawResponse = await samsaraTextService.sendMessage(
              "[USER_IDLE]", // Special marker for backend to send a gentle prompt
            );
            // Process with pauses
            await processResponseWithPauses(rawResponse, "model-prompt");
          } catch (error) {
            setState((prev) => ({ ...prev, isTyping: false }));
          }
        }
      }, IDLE_PROMPT_MS);
    }
  }, [
    state.status,
    state.isTyping,
    isSessionComplete,
    processResponseWithPauses,
  ]);

  // Start a new session with AI greeting
  const startSession = useCallback(async () => {
    // Reset state
    samsaraTextService.resetConversation();
    sessionStartRef.current = Date.now();
    setTimeRemaining(SESSION_DURATION_MS);

    setState({
      status: SessionStatus.CONNECTING,
      messages: [],
      isTyping: true,
      error: null,
    });

    // Start session timer
    timerRef.current = setInterval(() => {
      if (sessionStartRef.current) {
        const elapsed = Date.now() - sessionStartRef.current;
        const remaining = Math.max(0, SESSION_DURATION_MS - elapsed);
        setTimeRemaining(remaining);

        // Auto-complete session when time runs out
        if (remaining === 0) {
          setIsSessionComplete(true);
          if (timerRef.current) clearInterval(timerRef.current);
        }
      }
    }, 1000);

    try {
      // Set to active state with typing indicator - NO empty placeholder message
      setState({
        status: SessionStatus.ACTIVE,
        messages: [],
        isTyping: true,
        error: null,
      });

      // Stream the greeting - only show typing indicator, no empty message
      const { fullResponse, sessionComplete } =
        await samsaraTextService.sendMessageStreaming("[SESSION_START]", () => {
          // Chunks arrive but we don't display them progressively
          // We wait for full response to process with pauses
        }, episodeId);

      // After streaming completes, process [PAUSE] markers for proper timing
      // Messages are added here, not before
      await processResponseWithPauses(
        fullResponse + (sessionComplete ? "[SESSION_COMPLETE]" : ""),
        "model-greeting",
      );

      resetIdleTimer();
    } catch (error) {
      if (__DEV__) console.error("Error starting session:", error);
      setState((prev) => ({
        ...prev,
        status: SessionStatus.ERROR,
        isTyping: false,
        error:
          error instanceof Error ? error.message : "Failed to start session",
      }));
    }
  }, [resetIdleTimer, processResponseWithPauses, episodeId]);

  const sendMessage = useCallback(
    async (message: string) => {
      if (!message.trim()) return;

      resetIdleTimer();

      // Add user message immediately
      const userMessage: SamsaraMessage = {
        id: `user-${Date.now()}`,
        role: "user",
        content: message.trim(),
        timestamp: Date.now(),
      };

      setState((prev) => ({
        ...prev,
        status: SessionStatus.ACTIVE,
        messages: [...prev.messages, userMessage],
        isTyping: true,
        error: null,
      }));

      try {
        // Stream the AI response - only show typing indicator, no empty placeholder
        const { fullResponse, sessionComplete } =
          await samsaraTextService.sendMessageStreaming(message.trim(), () => {
            // Chunks arrive but we don't display them progressively
            // We wait for full response to process with pauses
          }, episodeId);

        // After streaming completes, process [PAUSE] markers for proper timing
        // Messages are added here, not before
        await processResponseWithPauses(
          fullResponse + (sessionComplete ? "[SESSION_COMPLETE]" : ""),
          "model",
        );

        resetIdleTimer();
      } catch (error) {
        if (__DEV__) console.error("Error sending message:", error);
        setState((prev) => ({
          ...prev,
          status: SessionStatus.ERROR,
          isTyping: false,
          error:
            error instanceof Error ? error.message : "Failed to get response",
        }));
      }
    },
    [resetIdleTimer, processResponseWithPauses, episodeId],
  );

  const resetConversation = useCallback(() => {
    samsaraTextService.resetConversation();
    if (timerRef.current) clearInterval(timerRef.current);
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    sessionStartRef.current = null;
    setTimeRemaining(SESSION_DURATION_MS);
    setIsSessionComplete(false);
    setState({
      status: SessionStatus.IDLE,
      messages: [],
      isTyping: false,
      error: null,
    });
  }, []);

  return {
    state,
    startSession,
    sendMessage,
    resetConversation,
    timeRemaining,
    isSessionComplete,
  };
};

export default useSamsaraText;
