/**
 * useSamsaraRealtime Hook
 *
 * React hook for realtime voice interaction with Samsara AI using OpenAI's Realtime API.
 * Streams raw audio to OpenAI which handles VAD and echo cancellation server-side.
 */
import { useState, useCallback, useEffect, useRef } from "react";
import { AppState, AppStateStatus, Platform } from "react-native";
import {
  SessionStatus,
  TranscriptionEntry,
  SamsaraVoiceState,
  BREATHING_PHASE_TOTALS,
} from "./types";
import { samsaraRealtimeService } from "./samsaraRealtimeService";
import type { SamsaraPromptVariant } from "./promptLoader";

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
  /** Choose the session script ("test" = breathing-first). Before connect. */
  setVariant: (variant: SamsaraPromptVariant) => void;
  /**
   * TEST variant: user tapped "Let's regulate together" to begin breathing.
   * Returns whether the tap was accepted (started, or latched until the session
   * is ready). The screen does not need the answer — `state.breathingCommitted`
   * carries it — but a caller that wants to act on a redundant tap can use it.
   */
  startBreathing: () => boolean;
  /**
   * TEST variant, Phase 3: user tapped "Done" on the relaxation point they were
   * just given. Speaks the next one (or the closing line). Phase 3 has no
   * microphone, so this is the only thing that advances it.
   */
  advanceRelaxation: () => void;
  /**
   * DEV ONLY: jump straight to Phase 4 (Reframe), skipping everything before
   * it. No-op in a release build — see skipToReframe in the service.
   */
  skipToReframe: () => void;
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
    breathingActive: false,
    breathingPhase: null,
    breathingPattern: null,
    breathingCount: 0,
    breathingTotal: 0,
    breathingPhaseDurationMs: 0,
    sessionPhase: "breathe",
    relaxationPoint: null,
    reframeSecondsLeft: null,
    isReady: false,
    breathingCommitted: false,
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
      onBreathingActiveChange: (breathingActive) => {
        setState((prev) => {
          if (prev.breathingActive === breathingActive) return prev;
          // Reset phase/count when the orb turns off so a stale label never
          // lingers on the idle orb.
          return breathingActive
            ? { ...prev, breathingActive }
            : {
                ...prev,
                breathingActive,
                breathingPhase: null,
                breathingPattern: null,
                breathingCount: 0,
                breathingTotal: 0,
                breathingPhaseDurationMs: 0,
              };
        });
      },
      onReadyChange: (isReady) => {
        setState((prev) => (prev.isReady === isReady ? prev : { ...prev, isReady }));
      },
      onBreathingCommittedChange: (breathingCommitted) => {
        setState((prev) =>
          prev.breathingCommitted === breathingCommitted
            ? prev
            : { ...prev, breathingCommitted },
        );
      },
      onSessionPhaseChange: (sessionPhase) => {
        setState((prev) =>
          prev.sessionPhase === sessionPhase ? prev : { ...prev, sessionPhase },
        );
      },
      onRelaxationPointChange: (relaxationPoint) => {
        setState((prev) =>
          prev.relaxationPoint === relaxationPoint
            ? prev
            : { ...prev, relaxationPoint },
        );
      },
      onReframeRemainingChange: (reframeSecondsLeft) => {
        setState((prev) =>
          prev.reframeSecondsLeft === reframeSecondsLeft
            ? prev
            : { ...prev, reframeSecondsLeft },
        );
      },
      onBreathingPhaseChange: (
        breathingPhase,
        breathingPattern,
        durationMs,
      ) => {
        setState((prev) => ({
          ...prev,
          breathingPhase,
          breathingPattern,
          // The orb tweens over the phase duration. When the deterministic
          // breathingController drives the phase it passes an exact durationMs
          // — prefer it so the orb matches the scripted audio on a fixed clock.
          // Otherwise fall back to the count-derived total (legacy cue path).
          breathingCount: 0,
          breathingTotal:
            breathingPhase && breathingPattern
              ? BREATHING_PHASE_TOTALS[breathingPattern][breathingPhase]
              : 0,
          breathingPhaseDurationMs: durationMs ?? 0,
        }));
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
    //
    // CRITICAL: only disconnect on a REAL `background` transition — never on
    // iOS's transient `inactive` state. iOS fires `inactive` for momentary UI
    // interruptions that don't actually leave the foreground: Control Center,
    // Notification Center, an incoming notification banner, the multitasking
    // gesture preview, Siri, etc. Treating `inactive` as "backgrounded" caused
    // the realtime session to disconnect on those momentary dips, then
    // reconnect when the overlay was dismissed — which throws away the entire
    // conversation (the OpenAI Realtime session is ephemeral and can't be
    // resumed) and re-greets the user from the intro mid-conversation
    // ("Hey [name]… would you like to talk or breathe?"). Reconnect stays
    // gated on `wasConnectedBeforeBackgroundRef`, so a transient `inactive`
    // dip that never actually disconnected won't trigger a reconnect either.
    // Android: some OEMs route active -> inactive -> background, so we still
    // watch `inactive` there but debounce it so transient system UI
    // (permission dialogs) doesn't trigger a disconnect.
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      const prevAppState = appStateRef.current;

      // Clear any pending background timer when state changes
      if (backgroundTimerRef.current) {
        clearTimeout(backgroundTimerRef.current);
        backgroundTimerRef.current = null;
      }

      // Real background = active -> background (iOS) or active -> inactive/
      // background (Android, debounced). iOS `inactive` alone is NOT a
      // background transition — see the note above.
      const goingBackground =
        prevAppState === "active" && nextAppState === "background";
      const goingBackgroundAndroid =
        Platform.OS === "android" &&
        prevAppState === "active" &&
        nextAppState === "inactive";

      // Going to background - disconnect but remember we were connected
      if (isConnectedRef.current && (goingBackground || goingBackgroundAndroid)) {
        // Android: Debounce background detection to avoid false positives
        // from permission dialogs, system UI, etc.
        const delay = goingBackgroundAndroid ? 1000 : 0;

        if (delay > 0) {
          backgroundTimerRef.current = setTimeout(() => {
            if (!isMountedRef.current) return;
            // Re-check at fire time: if the app returned to the foreground
            // before the debounce elapsed (transient system UI), don't
            // disconnect.
            if (
              appStateRef.current !== "background" &&
              appStateRef.current !== "inactive"
            )
              return;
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

      // Coming back to foreground - reconnect if we were connected before.
      // Only fires when we genuinely backgrounded (wasConnectedBeforeBackground
      // is set only in the disconnect path above), so a transient `inactive`
      // dip that never disconnected is a no-op here.
      if (
        prevAppState.match(/inactive|background/) &&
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

  const setVariant = useCallback((variant: SamsaraPromptVariant) => {
    samsaraRealtimeService.setVariant(variant);
  }, []);

  const startBreathing = useCallback(
    () => samsaraRealtimeService.startBreathingNow(),
    [],
  );

  const skipToReframe = useCallback(() => {
    samsaraRealtimeService.skipToReframe();
  }, []);

  const advanceRelaxation = useCallback(() => {
    samsaraRealtimeService.advanceRelaxation();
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
    setVariant,
    startBreathing,
    skipToReframe,
    advanceRelaxation,
    getRemainingTime,
    beginUserTurn,
    commitUserTurn,
    cancelUserTurn,
  };
};

export default useSamsaraRealtime;
