/**
 * useSamsaraRealtime Hook
 *
 * React hook for realtime voice interaction with Samsara AI using OpenAI's Realtime API.
 * Streams raw audio to OpenAI which handles VAD and echo cancellation server-side.
 */
import { useState, useCallback, useEffect, useRef } from "react";
import { AppState, AppStateStatus, Platform } from "react-native";
import { SessionStatus, TranscriptionEntry, SamsaraVoiceState } from "./types";
import { samsaraRealtimeService } from "./samsaraRealtimeService";

export interface UseSamsaraRealtimeReturn {
  state: SamsaraVoiceState;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  endSession: () => Promise<void>;
  isConnected: boolean;
  isAvailable: boolean;
  setOnComplete: (callback: () => void) => void;
  setOnEmergencyDetected: (callback: () => void) => void;
  setUserName: (name: string | null) => void;
  getRemainingTime: () => number;
  // Push-to-talk: hold the speak button to capture audio, release to send.
  beginUserTurn: () => void;
  commitUserTurn: () => void;
  cancelUserTurn: () => void;
}

export const useSamsaraRealtime = (
  autoConnect = false,
): UseSamsaraRealtimeReturn => {
  const [state, setState] = useState<SamsaraVoiceState>({
    status: SessionStatus.IDLE,
    isListening: false,
    isSpeaking: false,
    volume: 0,
    transcriptions: [],
    liveUpdate: { userText: "", modelText: "", volume: 0 },
    error: null,
  });

  const isConnectedRef = useRef(false);
  const wasConnectedBeforeBackgroundRef = useRef(false);
  const appStateRef = useRef(AppState.currentState);
  const backgroundTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  // Set up service callbacks on mount
  useEffect(() => {
    isMountedRef.current = true;

    samsaraRealtimeService.setCallbacks({
      onStatusChange: (status) => {
        setState((prev) => ({
          ...prev,
          status,
          isListening: status === SessionStatus.ACTIVE,
          error: status === SessionStatus.ERROR ? "Connection error" : null,
        }));
        isConnectedRef.current = status === SessionStatus.ACTIVE;
      },
      onTranscriptionUpdate: (transcriptions) => {
        setState((prev) => ({ ...prev, transcriptions }));
      },
      onSpeakingChange: (isSpeaking) => {
        setState((prev) => ({ ...prev, isSpeaking }));
      },
    });

    // Auto-connect if enabled
    if (autoConnect) {
      samsaraRealtimeService.connect().catch((error) => {
        if (__DEV__) console.error("Auto-connect failed:", error);
        setState((prev) => ({
          ...prev,
          status: SessionStatus.ERROR,
          error: error instanceof Error ? error.message : "Failed to connect",
        }));
      });
    }

    // Handle app state changes (disconnect when backgrounded, reconnect when foregrounded)
    // Android: Debounce to avoid false positives from permission dialogs
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      // Clear any pending background timer when state changes
      if (backgroundTimerRef.current) {
        clearTimeout(backgroundTimerRef.current);
        backgroundTimerRef.current = null;
      }

      // Going to background - disconnect but remember we were connected
      if (
        appStateRef.current.match(/active/) &&
        nextAppState.match(/inactive|background/)
      ) {
        if (isConnectedRef.current) {
          // Android: Debounce background detection to avoid false positives
          // from permission dialogs, system UI, etc.
          const delay = Platform.OS === "android" ? 1000 : 0;

          if (delay > 0) {
            backgroundTimerRef.current = setTimeout(() => {
              if (!isMountedRef.current) return;
              if (__DEV__)
                console.log("[RealtimeVoice] App backgrounded - disconnecting");
              wasConnectedBeforeBackgroundRef.current = true;
              samsaraRealtimeService.disconnect();
            }, delay);
          } else {
            if (__DEV__)
              console.log("[RealtimeVoice] App backgrounded - disconnecting");
            wasConnectedBeforeBackgroundRef.current = true;
            samsaraRealtimeService.disconnect();
          }
        }
      }

      // Coming back to foreground - reconnect if we were connected before
      if (
        appStateRef.current.match(/inactive|background/) &&
        nextAppState === "active"
      ) {
        // Cancel any pending background disconnect
        if (backgroundTimerRef.current) {
          clearTimeout(backgroundTimerRef.current);
          backgroundTimerRef.current = null;
        }

        if (wasConnectedBeforeBackgroundRef.current) {
          if (__DEV__)
            console.log("[RealtimeVoice] App foregrounded - reconnecting");
          wasConnectedBeforeBackgroundRef.current = false;

          // Small delay to let audio system settle after phone call
          setTimeout(() => {
            if (!isMountedRef.current) return;
            samsaraRealtimeService.connect().catch((error) => {
              if (__DEV__)
                console.error("[RealtimeVoice] Reconnect failed:", error);
              setState((prev) => ({
                ...prev,
                status: SessionStatus.ERROR,
                error: "Session interrupted. Please restart.",
              }));
            });
          }, 500);
        }
      }

      appStateRef.current = nextAppState;
    };

    const subscription = AppState.addEventListener(
      "change",
      handleAppStateChange,
    );

    // Cleanup on unmount
    return () => {
      isMountedRef.current = false;
      if (backgroundTimerRef.current) {
        clearTimeout(backgroundTimerRef.current);
        backgroundTimerRef.current = null;
      }
      wasConnectedBeforeBackgroundRef.current = false; // Prevent reconnect after unmount
      subscription.remove();
      samsaraRealtimeService.disconnect();
      samsaraRealtimeService.clearCallbacks();
    };
  }, [autoConnect]);

  const connect = useCallback(async () => {
    try {
      setState((prev) => ({ ...prev, error: null }));
      await samsaraRealtimeService.connect();
    } catch (error) {
      setState((prev) => ({
        ...prev,
        status: SessionStatus.ERROR,
        error: error instanceof Error ? error.message : "Failed to connect",
      }));
      throw error;
    }
  }, []);

  const disconnect = useCallback(async () => {
    // Clear reconnect flag - user explicitly disconnected
    wasConnectedBeforeBackgroundRef.current = false;
    await samsaraRealtimeService.disconnect();
  }, []);

  const endSession = useCallback(async () => {
    await samsaraRealtimeService.endSession();
  }, []);

  const setOnComplete = useCallback((callback: () => void) => {
    samsaraRealtimeService.setOnSessionComplete(callback);
  }, []);

  const setOnEmergencyDetected = useCallback((callback: () => void) => {
    samsaraRealtimeService.setOnEmergencyDetected(callback);
  }, []);

  const setUserName = useCallback((name: string | null) => {
    samsaraRealtimeService.setUserName(name);
  }, []);

  const getRemainingTime = useCallback(() => {
    return samsaraRealtimeService.getRemainingTime();
  }, []);

  // Push-to-talk controls (manual turn detection). The UI calls these from a
  // hold-to-speak button's onPressIn/onPressOut handlers.
  const beginUserTurn = useCallback(() => {
    samsaraRealtimeService.beginUserTurn();
  }, []);

  const commitUserTurn = useCallback(() => {
    samsaraRealtimeService.commitUserTurn();
  }, []);

  const cancelUserTurn = useCallback(() => {
    samsaraRealtimeService.cancelUserTurn();
  }, []);

  return {
    state,
    connect,
    disconnect,
    endSession,
    isConnected: isConnectedRef.current,
    isAvailable: samsaraRealtimeService.isVoiceAvailable(),
    setOnComplete,
    setOnEmergencyDetected,
    setUserName,
    getRemainingTime,
    beginUserTurn,
    commitUserTurn,
    cancelUserTurn,
  };
};

export default useSamsaraRealtime;
