/**
 * Samsara & After Care Flow
 *
 * Complete flow from Samsara session to After Care
 * Connected to backend for episode tracking
 */
import React, { useState, useEffect, useRef } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { SamsaraVoiceInput } from "./samsara/SamsaraVoiceInput";
import { SamsaraTextInput } from "./samsara/SamsaraTextInput";
import { colors } from "../primitives";
import { FeelingsBefore } from "./aftercare/FeelingsBefore";
import { FeelingsAfter } from "./aftercare/FeelingsAfter";
import { CareLink } from "./aftercare/CareLink";
import { QuoteScreen } from "./aftercare/QuoteScreen";
import { LoadingScreen } from "../components/LoadingScreen";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { useEpisodes, useUser } from "../services/hooks";
import { getQuoteForToday } from "./aftercare/quotes";
import { track } from "../../lib/amplitude";

// Custom fallback UI for Samsara errors
const SamsaraErrorFallback: React.FC<{
  onRetry: () => void;
  onSwitchToText: () => void;
}> = ({ onRetry, onSwitchToText }) => (
  <View style={samsaraErrorStyles.container}>
    <Text style={samsaraErrorStyles.title}>Something went wrong</Text>
    <Text style={samsaraErrorStyles.message}>
      We had trouble with the voice session. Would you like to try again or use
      text chat?
    </Text>
    <TouchableOpacity
      style={samsaraErrorStyles.primaryButton}
      onPress={onRetry}
    >
      <Text style={samsaraErrorStyles.primaryButtonText}>Try Again</Text>
    </TouchableOpacity>
    <TouchableOpacity
      style={samsaraErrorStyles.secondaryButton}
      onPress={onSwitchToText}
    >
      <Text style={samsaraErrorStyles.secondaryButtonText}>Use Text Chat</Text>
    </TouchableOpacity>
  </View>
);

const samsaraErrorStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.product.black,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: "600",
    color: "#FFFFFF",
    marginBottom: 12,
    textAlign: "center",
  },
  message: {
    fontSize: 16,
    color: "#888888",
    textAlign: "center",
    marginBottom: 32,
    lineHeight: 24,
  },
  primaryButton: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 24,
    marginBottom: 12,
    minWidth: 200,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#101010",
    textAlign: "center",
  },
  secondaryButton: {
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 24,
    minWidth: 200,
  },
  secondaryButtonText: {
    fontSize: 16,
    color: "#FFFFFF",
    textAlign: "center",
  },
});

// ============================================
// TYPES
// ============================================
type FlowScreen =
  | "voice-input"
  | "text-input"
  | "feelings-before"
  | "feelings-after"
  | "care-link"
  | "quote";

export interface SamsaraFlowProps {
  /** Called when the entire flow is completed */
  onComplete?: () => void;
  /** Called when user exits the flow */
  onExit?: () => void;
  /** Called when user wants to start today's session (Managing Anxiety) */
  onStartSession?: () => void;
  /** Called when user presses emergency/help button or AI recommends emergency services */
  onEmergency?: () => void;
  /** Initial screen to show */
  initialScreen?: FlowScreen;
  /** User's name for personalization */
  userName?: string;
  /**
   * Which session script to run. "test" is the breathing-first Samsara
   * (promptTest.md) with the phase indicator — this is now the REAL session and
   * so is the default. "default" is the older conversation-first script
   * (prompt.md), kept reachable for comparison rather than deleted.
   */
  variant?: "default" | "test";
}

// ============================================
// SAMSARA FLOW COMPONENT
// ============================================
export const SamsaraFlow: React.FC<SamsaraFlowProps> = ({
  onComplete,
  onExit,
  onStartSession,
  onEmergency,
  initialScreen = "voice-input",
  userName = "You",
  variant = "test",
}) => {
  const [currentScreen, setCurrentScreen] = useState<FlowScreen>(initialScreen);
  const [feelingBefore, setFeelingBefore] = useState<number>(0);
  const [feelingAfter, setFeelingAfter] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(false);
  const [showLoadingScreen, setShowLoadingScreen] = useState(false);
  const loadingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Show loading screen only after 3 seconds of loading
  useEffect(() => {
    if (isLoading) {
      loadingTimerRef.current = setTimeout(() => {
        setShowLoadingScreen(true);
      }, 3000);
    } else {
      if (loadingTimerRef.current) {
        clearTimeout(loadingTimerRef.current);
        loadingTimerRef.current = null;
      }
      setShowLoadingScreen(false);
    }

    return () => {
      if (loadingTimerRef.current) {
        clearTimeout(loadingTimerRef.current);
      }
    };
  }, [isLoading]);

  // Smooth transition helper
  const navigateTo = (screen: FlowScreen) => {
    setCurrentScreen(screen);
  };

  // Backend hooks
  const { profile, updateContext } = useUser();
  const { currentEpisode, startEpisode, updateEpisode, endEpisode } =
    useEpisodes();

  // Mark first session as completed (only if not already marked)
  const markFirstSessionCompleted = async () => {
    if (!profile?.user_context?.hasCompletedSamsaraSession) {
      try {
        await updateContext({ hasCompletedSamsaraSession: true });
      } catch {
        // Non-critical - continue anyway
      }
    }
  };

  // Use profile name if available
  const displayName = profile?.display_name || userName;

  // Get today's quote (same quote all day regardless of session count)
  const dailyQuote = getQuoteForToday();

  // Create episode when flow starts
  useEffect(() => {
    const initEpisode = async () => {
      if (!currentEpisode) {
        try {
          await startEpisode({
            initialIntensity: 5, // Default middle intensity
          });
        } catch {
          // Episode creation failed - continue without tracking
        }
      }
    };
    initEpisode();

    // Track session started
    track("Samsara_SessionStarted", {
      mode: initialScreen === "text-input" ? "text" : "voice",
    });
  }, []);

  const handleClose = () => {
    onExit?.();
  };

  const handleHelp = () => {
    // Navigate to mental health hotlines
    onEmergency?.();
  };

  // Navigate based on current screen
  const renderScreen = () => {
    switch (currentScreen) {
      case "voice-input":
        return (
          <ErrorBoundary
            fallback={
              <SamsaraErrorFallback
                onRetry={() => setCurrentScreen("voice-input")}
                onSwitchToText={() => {
                  track("Samsara_SwitchedToText", { from: "error_fallback" });
                  navigateTo("text-input");
                }}
              />
            }
          >
            <SamsaraVoiceInput
              variant={variant}
              onClose={handleClose}
              onHelp={handleHelp}
              onCantSpeak={() => {
                track("Samsara_SwitchedToText", { from: "cant_speak" });
                navigateTo("text-input");
              }}
              onComplete={() => {
                track("Samsara_SessionEnded", { mode: "voice" });
                markFirstSessionCompleted();
                navigateTo("feelings-before");
              }}
            />
          </ErrorBoundary>
        );

      case "text-input":
        return (
          <ErrorBoundary
            fallback={
              <SamsaraErrorFallback
                onRetry={() => setCurrentScreen("text-input")}
                onSwitchToText={() => navigateTo("text-input")}
              />
            }
          >
            <SamsaraTextInput
              episodeId={currentEpisode?.id}
              onClose={handleClose}
              onHelp={handleHelp}
              onSendMessage={() => {
                track("Samsara_MessageSent");
              }}
              onMessageTap={() => {
                track("Samsara_SessionEnded", { mode: "text" });
                markFirstSessionCompleted();
                navigateTo("feelings-before");
              }}
            />
          </ErrorBoundary>
        );

      case "feelings-before":
        return (
          <FeelingsBefore
            currentStep={1}
            totalSteps={3}
            onClose={handleClose}
            onNext={async (value) => {
              setFeelingBefore(value);
              track("Aftercare_FeelingRated", { type: "before", rating: value });
              setIsLoading(true);
              if (currentEpisode) {
                try {
                  // Map 0-5 slider to 10-1 intensity (0=worst→10, 5=best→1)
                  // Clamp to 1-10 to satisfy database constraint
                  const intensity = Math.min(10, Math.max(1, 10 - value * 2));
                  await updateEpisode({
                    currentIntensity: intensity,
                  });
                } catch {
                  // Update failed - continue anyway
                }
              }
              setIsLoading(false);
              navigateTo("feelings-after");
            }}
          />
        );

      case "feelings-after":
        return (
          <FeelingsAfter
            currentStep={2}
            totalSteps={3}
            onBack={() => navigateTo("feelings-before")}
            onClose={handleClose}
            onNext={async (value) => {
              setFeelingAfter(value);
              track("Aftercare_FeelingRated", {
                type: "after",
                rating: value,
                improvement: value - feelingBefore,
              });
              setIsLoading(true);
              if (currentEpisode) {
                try {
                  // Map 0-5 slider to 10-1 intensity (0=worst→10, 5=best→1)
                  // Clamp to 1-10 to satisfy database constraint
                  const intensity = Math.min(10, Math.max(1, 10 - value * 2));
                  await endEpisode({
                    finalIntensity: intensity,
                    aftercareRating: value,
                  });
                } catch {
                  // End failed - continue anyway
                }
              }
              setIsLoading(false);
              navigateTo("care-link");
            }}
          />
        );

      case "care-link":
        return (
          <CareLink
            currentStep={3}
            totalSteps={3}
            onBack={() => navigateTo("feelings-after")}
            onClose={handleClose}
            onSendCareLink={() => {
              track("Aftercare_CareLinkSent");
              navigateTo("quote");
            }}
            onContinueWithoutSending={() => navigateTo("quote")}
          />
        );

      case "quote":
        return (
          <QuoteScreen
            onBack={() => navigateTo("care-link")}
            onClose={() => {
              track("Aftercare_QuoteViewed");
              handleClose();
            }}
            onStartSession={() => {
              track("Aftercare_QuoteViewed");
              track("mobile_quote_of_the_day_action_taken", { action: "go_to_the_next_exercise" });
              onStartSession?.();
            }}
            onShare={() => {
              track("mobile_quote_of_the_day_action_taken", { action: "share" });
            }}
            quote={dailyQuote.text}
            highlight={dailyQuote.highlight}
            userName={displayName}
          />
        );

      default:
        return (
          <ErrorBoundary
            fallback={
              <SamsaraErrorFallback
                onRetry={() => setCurrentScreen("voice-input")}
                onSwitchToText={() => navigateTo("text-input")}
              />
            }
          >
            <SamsaraVoiceInput
              variant={variant}
              onClose={handleClose}
              onHelp={handleHelp}
              onCantSpeak={() => navigateTo("text-input")}
            />
          </ErrorBoundary>
        );
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.product.black }}>
      <Animated.View
        key={currentScreen}
        entering={FadeIn.duration(200)}
        exiting={FadeOut.duration(150)}
        style={{ flex: 1 }}
      >
        {renderScreen()}
      </Animated.View>

      {showLoadingScreen && <LoadingScreen />}
    </View>
  );
};

export default SamsaraFlow;
