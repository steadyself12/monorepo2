/**
 * Session Persistence Service
 *
 * Handles saving and restoring Samsara voice session state.
 * Uses AsyncStorage for fast local persistence (no network latency).
 * Designed to be non-blocking and not impact real-time voice AI performance.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { TranscriptionEntry } from "./types";

// Storage key for session data
const SESSION_STORAGE_KEY = "@samsara_session";

// How long a session can be resumed (in milliseconds)
// Beyond this, we start fresh
const SESSION_EXPIRY_MS = 60 * 1000; // 1 minute

// Minimum interval between saves (debounce)
const SAVE_DEBOUNCE_MS = 2000; // 2 seconds

export interface PersistedSession {
  sessionId: string;
  startedAt: number;
  lastUpdatedAt: number;
  transcriptions: TranscriptionEntry[];
  hasReachedCognitivePhase: boolean;
  cognitivePhaseStartTime: number;
  elapsedTimeMs: number;
}

class SessionPersistenceService {
  private saveTimeout: ReturnType<typeof setTimeout> | null = null;
  private pendingData: PersistedSession | null = null;
  private isSaving = false;

  /**
   * Save session state (debounced, non-blocking)
   * This is fire-and-forget - doesn't block the caller
   */
  saveSession(data: PersistedSession): void {
    this.pendingData = {
      ...data,
      lastUpdatedAt: Date.now(),
    };

    // Debounce saves to avoid too many writes
    if (this.saveTimeout) {
      clearTimeout(this.saveTimeout);
    }

    this.saveTimeout = setTimeout(() => {
      this.flushSave();
    }, SAVE_DEBOUNCE_MS);
  }

  /**
   * Force immediate save (used when session ends or app backgrounds)
   * Still non-blocking - returns immediately
   */
  saveSessionImmediate(data: PersistedSession): void {
    if (this.saveTimeout) {
      clearTimeout(this.saveTimeout);
      this.saveTimeout = null;
    }

    this.pendingData = {
      ...data,
      lastUpdatedAt: Date.now(),
    };

    this.flushSave();
  }

  /**
   * Internal: Actually write to AsyncStorage
   */
  private async flushSave(): Promise<void> {
    if (!this.pendingData || this.isSaving) return;

    const dataToSave = this.pendingData;
    this.pendingData = null;
    this.isSaving = true;

    try {
      await AsyncStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify(dataToSave)
      );
      if (__DEV__) {
        console.log(
          `[SessionPersistence] Saved session with ${dataToSave.transcriptions.length} transcriptions`
        );
      }
    } catch (error) {
      // Non-blocking - just log, don't throw
      if (__DEV__) {
        console.error("[SessionPersistence] Save failed:", error);
      }
    } finally {
      this.isSaving = false;

      // If new data came in while saving, save it
      if (this.pendingData) {
        this.flushSave();
      }
    }
  }

  /**
   * Load persisted session if available and not expired
   * Returns null if no valid session exists
   */
  async loadSession(): Promise<PersistedSession | null> {
    try {
      const stored = await AsyncStorage.getItem(SESSION_STORAGE_KEY);
      if (!stored) return null;

      const session: PersistedSession = JSON.parse(stored);

      // Check if session is expired
      const timeSinceLastUpdate = Date.now() - session.lastUpdatedAt;
      if (timeSinceLastUpdate > SESSION_EXPIRY_MS) {
        if (__DEV__) {
          console.log(
            `[SessionPersistence] Session expired (${Math.round(timeSinceLastUpdate / 1000)}s old)`
          );
        }
        await this.clearSession();
        return null;
      }

      if (__DEV__) {
        console.log(
          `[SessionPersistence] Restored session with ${session.transcriptions.length} transcriptions`
        );
      }

      return session;
    } catch (error) {
      if (__DEV__) {
        console.error("[SessionPersistence] Load failed:", error);
      }
      return null;
    }
  }

  /**
   * Clear persisted session
   */
  async clearSession(): Promise<void> {
    if (this.saveTimeout) {
      clearTimeout(this.saveTimeout);
      this.saveTimeout = null;
    }
    this.pendingData = null;

    try {
      await AsyncStorage.removeItem(SESSION_STORAGE_KEY);
      if (__DEV__) {
        console.log("[SessionPersistence] Session cleared");
      }
    } catch (error) {
      if (__DEV__) {
        console.error("[SessionPersistence] Clear failed:", error);
      }
    }
  }

  /**
   * Build context summary for AI from persisted session
   * This creates a compact summary that can be injected into the AI prompt
   */
  buildContextSummary(session: PersistedSession): string {
    // Guard against null/undefined transcriptions array
    if (!session.transcriptions || session.transcriptions.length === 0) {
      return "";
    }

    // Get last few exchanges (don't overwhelm AI with full history)
    const recentTranscriptions = session.transcriptions.slice(-10);

    // Build a summary
    const lines: string[] = [
      "[RESUMING SESSION - Previous conversation summary:]",
    ];

    for (const t of recentTranscriptions) {
      const speaker = t.role === "user" ? "User" : "Samsara";
      // Truncate long messages
      const text =
        t.text.length > 200 ? t.text.substring(0, 200) + "..." : t.text;
      lines.push(`${speaker}: ${text}`);
    }

    if (session.hasReachedCognitivePhase) {
      lines.push(
        "[Note: User had reached cognitive restructuring phase - continue supportive dialogue]"
      );
    } else {
      lines.push(
        "[Note: User was still in breathing/grounding exercises - continue from where they left off]"
      );
    }

    lines.push("[END SUMMARY - Continue the conversation naturally]");

    return lines.join("\n");
  }

  /**
   * Generate a unique session ID
   */
  generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

export const sessionPersistence = new SessionPersistenceService();
export default sessionPersistence;
