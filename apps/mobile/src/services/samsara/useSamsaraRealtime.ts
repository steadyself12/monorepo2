/**
 * useSamsaraRealtime Hook
 *
 * React hook for realtime voice interaction with Samsara AI using OpenAI's Realtime API.
 * Streams raw audio to OpenAI which handles VAD and echo cancellation server-side.
 */
import { useState, useCallback, useEffect, useRef } from "react";
import { AppState, AppStateStatus } from "react-native";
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
  getRemainingTime: () => number;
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

  // Set up service callbacks on mount
  useEffect(() => {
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
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      // Going to background - disconnect but remember we were connected
      if (
        appStateRef.current.match(/active/) &&
        nextAppState.match(/inactive|background/)
      ) {
        if (isConnectedRef.current) {
          if (__DEV__)
            console.log("[RealtimeVoice] App backgrounded - disconnecting");
          wasConnectedBeforeBackgroundRef.current = true;
          samsaraRealtimeService.disconnect();
        }
      }

      // Coming back to foreground - reconnect if we were connected before
      if (
        appStateRef.current.match(/inactive|background/) &&
        nextAppState === "active"
      ) {
        if (wasConnectedBeforeBackgroundRef.current) {
          if (__DEV__)
            console.log("[RealtimeVoice] App foregrounded - reconnecting");
          wasConnectedBeforeBackgroundRef.current = false;

          // Small delay to let audio system settle after phone call
          setTimeout(() => {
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

  const getRemainingTime = useCallback(() => {
    return samsaraRealtimeService.getRemainingTime();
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
    getRemainingTime,
  };
};

export default useSamsaraRealtime;
