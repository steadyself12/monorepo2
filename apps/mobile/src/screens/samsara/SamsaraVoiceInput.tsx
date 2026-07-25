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
import { StyleSheet, Alert, Modal } from "react-native";
import { StatusBar } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Flex,
  Row,
  HomeIndicator,
  ActiveSamsaraOrb,
  colors,
  XMarkIcon,
  LifebuoyIcon,
  getResponsiveOrbSize,
  scaleVertical,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import { Button } from "../../components/Button";
import { MentalHealthHotlines } from "../settings/MentalHealthHotlines";
import { useSamsaraRealtime } from "../../services/samsara/useSamsaraRealtime";
import { SessionStatus } from "../../services/samsara/types";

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
  } = useSamsaraRealtime(false);

  // Helpline modal state
  const [showHelpline, setShowHelpline] = useState(false);
  const helplineTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

      {/* Main Content - Active Orb */}
      <Flex
        flex={1}
        justify="center"
        align="center"
        style={{ paddingTop: scaleVertical(80, 0.5, 1.3) }}
      >
        <ActiveSamsaraOrb
          isListening={isActive}
          size={getResponsiveOrbSize()}
        />
      </Flex>

      {/* CTAs */}
      <Flex align="center" px="default" pt="default" pb="sm" gap="sm">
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
});

export default SamsaraVoiceInput;
