/**
 * Samsara Voice Input Screen
 *
 * Live voice AI interaction with Samsara using OpenAI's Realtime API.
 * Provides sub-second latency voice conversations via WebRTC.
 *
 * Features:
 * - Direct WebRTC connection to OpenAI
 * - Real-time speech-to-speech interaction
 * - Sub-second response latency
 * - Automatic voice activity detection
 */
import React, { useEffect, useCallback, useState, useRef } from "react";
import { StyleSheet, Alert, Modal, Pressable, Text, View } from "react-native";
import { StatusBar } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import {
  Flex,
  Row,
  HomeIndicator,
  ActiveSamsaraOrb,
  colors,
  XMarkIcon,
  LifebuoyIcon,
  AudioWaveIcon,
  getResponsiveOrbSize,
  scaleVertical,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import { Button } from "../../components/Button";
import { MentalHealthHotlines } from "../settings/MentalHealthHotlines";
import { useSamsaraRealtime } from "../../services/samsara/useSamsaraRealtime";
import { SessionStatus } from "../../services/samsara/types";
import { useUser } from "../../services/hooks/useUser";

// Maximum time user can spend on helpline screen before session ends (10 seconds)
const HELPLINE_TIMEOUT_MS = 10000;

// ============================================
// TYPES
// ============================================
export interface SamsaraVoiceInputProps {
  onClose?: () => void;
  onHelp?: () => void;
  onCantSpeak?: () => void;
  onComplete?: () => void;
}

// ============================================
// SAMSARA VOICE INPUT SCREEN
// ============================================
export const SamsaraVoiceInput: React.FC<SamsaraVoiceInputProps> = ({
  onClose,
  onHelp,
  onCantSpeak,
  onComplete,
}) => {
  const {
    state,
    connect,
    disconnect,
    isAvailable,
    setOnComplete,
    setOnEmergencyDetected,
    setUserName,
    beginUserTurn,
    commitUserTurn,
    cancelUserTurn,
  } = useSamsaraRealtime(false);

  // Signed-in user's name — used to personalize Samsara's greeting
  // ("Hey, I am here with [name]. Would you like to talk or breathe with me
  // today?"). useUser caches the profile in memory, so this is usually
  // available synchronously on first render.
  const { profile } = useUser();

  // Helpline modal state
  const [showHelpline, setShowHelpline] = useState(false);
  const helplineTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Push-to-talk state
  const [isHolding, setIsHolding] = useState(false);
  const pressStartRef = useRef<number>(0);
  const HOLD_MIN_MS = 250; // Ignore accidental taps

  // Guided-breathing orb: the service activates the orb on Samsara's breathing
  // setup line (4-7-8) or box-breathing intro, then runs a CLOCK-driven
  // expand -> freeze -> contract sequence whose durations come from prompt.md
  // (4-7-8 = 4/7/8 counts, box = 4/4/4/4, 2s per count). We feed breathingPhase
  // + breathingTotal into ActiveSamsaraOrb so it smoothly expands on inhale,
  // freezes large on hold, contracts on exhale (and freezes small on box's
  // holdEmpty). No count number is rendered; only the expansion/contraction.

  // Whether the speak button is interactive (only once the session is live)
  const canSpeak = state.status === SessionStatus.ACTIVE;

  // Hold-to-speak handlers
  const handlePressIn = useCallback(() => {
    if (!canSpeak) return;
    pressStartRef.current = Date.now();
    setIsHolding(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    beginUserTurn();
  }, [canSpeak, beginUserTurn]);

  const handlePressOut = useCallback(() => {
    if (!canSpeak) return;
    setIsHolding(false);
    const heldMs = Date.now() - pressStartRef.current;
    if (heldMs >= HOLD_MIN_MS) {
      commitUserTurn();
    } else {
      cancelUserTurn();
    }
  }, [canSpeak, commitUserTurn, cancelUserTurn]);

  // Set up completion callback
  useEffect(() => {
    if (onComplete) {
      setOnComplete(onComplete);
    }
  }, [onComplete, setOnComplete]);

  // Set up emergency detection callback - exits to home when AI recommends crisis services
  useEffect(() => {
    if (onClose) {
      setOnEmergencyDetected(onClose);
    }
  }, [onClose, setOnEmergencyDetected]);

  // Handle helpline timeout - if user spends > 10 seconds, end session
  useEffect(() => {
    if (showHelpline) {
      helplineTimerRef.current = setTimeout(() => {
        if (__DEV__)
          console.log("[SamsaraVoice] Helpline timeout - ending session");
        setShowHelpline(false);
        disconnect();
        onClose?.();
      }, HELPLINE_TIMEOUT_MS);
    } else {
      // Clear timer when modal is closed
      if (helplineTimerRef.current) {
        clearTimeout(helplineTimerRef.current);
        helplineTimerRef.current = null;
      }
    }

    return () => {
      if (helplineTimerRef.current) {
        clearTimeout(helplineTimerRef.current);
      }
    };
  }, [showHelpline, disconnect, onClose]);

  // Determine orb state based on session status
  const isListening =
    state.status === SessionStatus.ACTIVE && !state.isSpeaking;
  const isConnecting = state.status === SessionStatus.CONNECTING;
  const isActive = isListening || isConnecting || state.isSpeaking;

  // Push the user's display name to the service so the opening greeting is
  // personalized. Declared BEFORE the auto-connect effect so it runs first on
  // mount and the name is set before Samsara greets. Also re-applies on
  // profile changes (e.g. once a fresh fetch resolves) so reconnects use it.
  useEffect(() => {
    setUserName(profile?.display_name ?? null);
  }, [profile, setUserName]);

  // Auto-connect when screen mounts
  useEffect(() => {
    if (isAvailable) {
      connect().catch((error) => {
        if (__DEV__) console.error("Voice connection failed:", error);
        Alert.alert(
          "Voice Unavailable",
          "Could not start voice session. Would you like to use text chat instead?",
          [
            { text: "Use Text Chat", onPress: onCantSpeak },
            { text: "Try Again", onPress: () => connect() },
          ],
        );
      });
    } else {
      // Voice not available - offer text chat
      Alert.alert(
        "Voice Unavailable",
        "Voice features are not available on this device. Use text chat instead.",
        [{ text: "Use Text Chat", onPress: onCantSpeak }],
      );
    }

    // Cleanup on unmount
    return () => {
      disconnect();
    };
  }, [isAvailable]);

  // Handle close (X button) - end session immediately and go to post-session feedback
  const handleClose = useCallback(() => {
    disconnect();
    onComplete?.();
  }, [disconnect, onComplete]);

  // Handle help - show helpline modal (session continues in background)
  const handleHelp = useCallback(() => {
    setShowHelpline(true);
  }, []);

  // Handle closing helpline modal - return to session
  const handleCloseHelpline = useCallback(() => {
    setShowHelpline(false);
  }, []);

  // Handle "I can't speak now"
  const handleCantSpeak = useCallback(() => {
    disconnect();
    onCantSpeak?.();
  }, [disconnect, onCantSpeak]);

  return (
    <Flex flex={1} bgColor="black">
      <StatusBar
        barStyle="light-content"
        backgroundColor={colors.product.black}
      />

      {/* Header */}
      <SafeAreaView style={styles.header}>
        <Row
          justify="space-between"
          align="center"
          px="default"
          pt="default"
          mb="xl"
        >
          <IconButton
            icon={<XMarkIcon />}
            variant="ghost"
            size="medium"
            onPress={handleClose}
            accessibilityLabel="Close"
          />
          <IconButton
            icon={<LifebuoyIcon color={colors.text.tertiary} />}
            variant="ghost"
            size="medium"
            onPress={handleHelp}
            accessibilityLabel="Help"
          />
        </Row>
      </SafeAreaView>

      {/* Main Content - the Samsara orb. Idles normally until the service
          reports a guided-breathing phase, then expands on inhale, holds
          expanded, and contracts on exhale (no count number overlay). */}
      <View
        style={[
          styles.orbStage,
          { paddingTop: scaleVertical(80, 0.5, 1.3) },
        ]}
      >
        <ActiveSamsaraOrb
          isListening={isActive || isHolding}
          size={getResponsiveOrbSize()}
          breathingPhase={state.breathingActive ? state.breathingPhase : null}
          breathingCount={state.breathingActive ? state.breathingCount : 0}
          breathingTotal={state.breathingTotal || 4}
        />
      </View>

      {/* CTAs - hold-to-speak button */}
      <Flex align="center" px="default" pt="default" pb="sm" gap="md">
        <Pressable
          disabled={!canSpeak}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          style={({ pressed }) => [
            styles.speakButton,
            isHolding && styles.speakButtonHolding,
            !canSpeak && styles.speakButtonDisabled,
            pressed && canSpeak && !isHolding && styles.speakButtonPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={
            state.isSpeaking
              ? "Hold to interrupt Samsara and speak"
              : "Hold to speak to Samsara, release to send"
          }
          accessibilityState={{ disabled: !canSpeak }}
        >
          <AudioWaveIcon
            size={32}
            color={isHolding ? colors.product.black : colors.product.white}
          />
        </Pressable>

        <Text style={styles.speakHint}>
          {!canSpeak
            ? "Connecting…"
            : isHolding
              ? "Release to send"
              : state.isSpeaking
                ? "Hold to interrupt & speak"
                : "Hold to speak"}
        </Text>

        <Button
          label="I can't speak now"
          variant="ghost"
          onPress={handleCantSpeak}
          fullWidth
        />
      </Flex>

      <HomeIndicator />

      {/* Helpline Modal - session continues in background */}
      <Modal
        visible={showHelpline}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={handleCloseHelpline}
      >
        <MentalHealthHotlines onBack={handleCloseHelpline} />
      </Modal>
    </Flex>
  );
};

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  orbStage: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  speakButton: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.product.white,
    backgroundColor: "rgba(246, 243, 240, 0.08)",
  },
  speakButtonHolding: {
    backgroundColor: colors.primary.purple,
    borderColor: colors.primary.purple,
    transform: [{ scale: 1.08 }],
  },
  speakButtonPressed: {
    backgroundColor: "rgba(246, 243, 240, 0.16)",
  },
  speakButtonDisabled: {
    opacity: 0.4,
  },
  speakHint: {
    color: colors.text.tertiary,
    fontSize: 15,
    fontWeight: "500",
    letterSpacing: 0.3,
  },
});

export default SamsaraVoiceInput;
