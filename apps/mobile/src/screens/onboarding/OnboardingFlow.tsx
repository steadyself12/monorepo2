/**
 * Onboarding Flow
 *
 * Main navigation component for the onboarding flow
 * Handles routing between all onboarding screens
 * Connected to backend for user data persistence
 */
import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  Suspense,
  lazy,
} from "react";
import { Alert, View, BackHandler } from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
} from "react-native-reanimated";
import {
  OnboardingSplash,
  OnboardingWelcome,
  OnboardingSignUpOptions,
  OnboardingEmailSignUp,
  OnboardingEmailVerification,
  OnboardingTermsPrivacy,
  OnboardingWhatBringsYou,
  OnboardingWeAreHere,
  OnboardingSubscription,
  OnboardingEnableMic,
  OnboardingEnableNotifications,
  LoginSignInOptions,
  LoginWelcomeBack,
  LoginForgotPassword,
} from "./index";
import { HomeScreen } from "../HomeScreen";
import { MentalHealthHotlines } from "../settings";
import { ManagingAnxietyFlow } from "../ManagingAnxietyFlow";
import { SettingsFlow } from "../SettingsFlow";
import { SamsaraFlow } from "../SamsaraFlow";
import { LoadingScreen } from "../../components/LoadingScreen";
import { useAuth, useUser, useProgram } from "../../services";
import { signInWithGoogle, signInWithApple } from "../../services/auth";
import { colors } from "../../primitives";

// ============================================
// TYPES
// ============================================
export type OnboardingStep =
  | "splash"
  | "welcome"
  | "signUpOptions"
  | "emailSignUp"
  | "emailVerification"
  | "termsPrivacy"
  | "whatBringsYou"
  | "weAreHere"
  | "subscription"
  | "enableMic"
  | "enableNotifications"
  | "home";

export type LoginStep =
  | "signInOptions"
  | "welcomeBack"
  | "forgotPassword"
  | "home";

export type AppStep = "settings" | "helpline" | "managingAnxiety" | "samsara";

export interface OnboardingFlowProps {
  /** Called when onboarding is complete */
  onComplete?: () => void;
  /** Initial step (for testing/debugging) */
  initialStep?: OnboardingStep | LoginStep;
  /** True if email verification just completed via deep link */
  emailVerificationCompleted?: boolean;
  /** Called after email verification navigation is handled */
  onEmailVerificationHandled?: () => void;
}

// ============================================
// ONBOARDING FLOW
// ============================================
export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  onComplete,
  initialStep = "splash",
  emailVerificationCompleted = false,
  onEmailVerificationHandled,
}) => {
  const [currentStep, setCurrentStep] = useState<
    OnboardingStep | LoginStep | AppStep
  >(initialStep);
  const [isLoginFlow, setIsLoginFlow] = useState(false);
  const [selectedOptions, setSelectedOptions] = useState<string[]>([]);
  const [email, setEmail] = useState("");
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
  const navigateTo = (step: OnboardingStep | LoginStep | AppStep) => {
    setCurrentStep(step);
  };

  // Backend hooks
  const {
    signOut,
    sendPasswordResetEmail,
    isAuthenticated,
    isLoading: authLoading,
  } = useAuth();
  const { profile, updateContext, updateConsent } = useUser();
  const { progress: programProgress, refetch: refetchProgress } = useProgram();

  // Track pending email for verification
  const [pendingEmail, setPendingEmail] = useState("");

  // Use refs to track auth flow state (refs don't cause re-renders and persist across renders)
  const isInAuthFlowRef = useRef(false);
  const wasAuthenticatedRef = useRef(isAuthenticated);

  // Track minimum splash display time to prevent visual flash
  const [splashMinTimeElapsed, setSplashMinTimeElapsed] = useState(false);
  const splashStartTimeRef = useRef(Date.now());

  // Start minimum splash timer on mount
  useEffect(() => {
    const MINIMUM_SPLASH_TIME = 1000; // 1 second minimum
    const elapsed = Date.now() - splashStartTimeRef.current;
    const remaining = Math.max(0, MINIMUM_SPLASH_TIME - elapsed);

    const timer = setTimeout(() => {
      setSplashMinTimeElapsed(true);
    }, remaining);

    return () => clearTimeout(timer);
  }, []);

  // Handle email verification deep link - navigate to next screen when on emailVerification
  useEffect(() => {
    if (emailVerificationCompleted && currentStep === "emailVerification") {
      if (__DEV__) {
        console.log("[OnboardingFlow] Email verification completed via deep link - navigating to termsPrivacy");
      }
      navigateTo("termsPrivacy");
      onEmailVerificationHandled?.();
    } else if (emailVerificationCompleted) {
      // Clear the flag if we're not on email verification screen (e.g., login flow)
      onEmailVerificationHandled?.();
    }
  }, [emailVerificationCompleted, currentStep, onEmailVerificationHandled]);

  // Handle auth state changes
  useEffect(() => {
    const justBecameAuthenticated =
      isAuthenticated && !wasAuthenticatedRef.current;

    // Update ref for next render
    wasAuthenticatedRef.current = isAuthenticated;

    // Don't navigate while auth is still loading
    if (authLoading) {
      return;
    }

    // Case 1: App restart - user is authenticated but on splash -> go to home
    if (
      isAuthenticated &&
      currentStep === "splash" &&
      !isInAuthFlowRef.current
    ) {
      if (!splashMinTimeElapsed) {
        // Wait for minimum time to elapse
        return;
      }
      navigateTo("home");
      return;
    }

    // Case 1b: Auth finished loading but user is not authenticated - go to welcome
    if (!isAuthenticated && currentStep === "splash" && splashMinTimeElapsed) {
      navigateTo("welcome");
      return;
    }

    // Case 2: User just verified email via deep link - on emailVerification screen
    if (justBecameAuthenticated && currentStep === "emailVerification") {
      navigateTo("termsPrivacy");
      return;
    }
  }, [isAuthenticated, authLoading, currentStep, splashMinTimeElapsed]);

  // Computed values for HomeScreen
  const currentDay = programProgress?.currentDay || 1;
  const dayProgress = `Day ${currentDay} of 33`;

  // OAuth handlers - validate user type based on isNewUser from OAuth result
  const handleGoogleAuth = async () => {
    setIsLoading(true);
    try {
      const result = await signInWithGoogle();
      if (result.success) {
        await handleOAuthSuccess(result.isNewUser ?? false);
      } else if (result.error !== "Sign in cancelled") {
        Alert.alert(
          "Sign In Failed",
          result.error || "Could not sign in with Google",
        );
      }
    } catch (error) {
      Alert.alert("Error", "Failed to sign in with Google");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAppleAuth = async () => {
    setIsLoading(true);
    try {
      const result = await signInWithApple();
      if (result.success) {
        await handleOAuthSuccess(result.isNewUser ?? false);
      } else if (result.error !== "Sign in cancelled") {
        Alert.alert(
          "Sign In Failed",
          result.error || "Could not sign in with Apple",
        );
      }
    } catch (error) {
      Alert.alert("Error", "Failed to sign in with Apple");
    } finally {
      setIsLoading(false);
    }
  };

  // Handle OAuth success - validate user type matches the flow
  const handleOAuthSuccess = async (isNewUser: boolean) => {
    if (!isLoginFlow) {
      // SIGNUP FLOW
      if (!isNewUser) {
        // Existing user tried to sign up - error and sign out
        Alert.alert(
          "Account Already Exists",
          "An account with this email already exists. Please sign in instead.",
          [{ text: "OK" }],
        );
        await signOut();
        isInAuthFlowRef.current = false;
        navigateTo("welcome");
      } else {
        // New user - continue to onboarding
        navigateTo("termsPrivacy");
      }
    } else {
      // SIGNIN FLOW
      if (isNewUser) {
        // New user tried to sign in - account was created by OAuth
        // Redirect them to complete onboarding instead of erroring
        Alert.alert("Welcome!", "Let's complete your account setup.", [
          { text: "Continue", onPress: () => {} },
        ]);
        // Treat as new signup and go through onboarding
        setIsLoginFlow(false);
        navigateTo("termsPrivacy");
      } else {
        // Existing user - go to home
        isInAuthFlowRef.current = false;
        navigateTo("home");
      }
    }
  };

  // Forgot password handler
  const handleForgotPassword = () => {
    navigateTo("forgotPassword");
  };

  const handleSendResetEmail = async (resetEmail: string) => {
    setIsLoading(true);
    try {
      const result = await sendPasswordResetEmail(resetEmail);
      if (result.success) {
        Alert.alert(
          "Email Sent",
          "Check your email for the password reset link.",
        );
        navigateTo("signInOptions");
      } else {
        Alert.alert("Error", result.error || "Failed to send reset email");
      }
    } catch (error) {
      Alert.alert("Error", "Failed to send reset email");
    } finally {
      setIsLoading(false);
    }
  };

  // Main onboarding flow handlers
  const handleSplashReady = () => {
    // If auth is still loading, don't navigate yet - useEffect will handle it
    if (authLoading) {
      return;
    }
    // If user is already authenticated, go straight to home
    if (isAuthenticated) {
      navigateTo("home");
      return;
    }
    // Not authenticated - go to welcome screen
    navigateTo("welcome");
  };

  const handleGetStarted = () => {
    setIsLoginFlow(false);
    isInAuthFlowRef.current = true; // Mark that we're starting an auth flow
    navigateTo("signUpOptions");
  };

  const handleHaveAccount = () => {
    setIsLoginFlow(true);
    isInAuthFlowRef.current = true; // Mark that we're starting an auth flow
    navigateTo("signInOptions");
  };

  const handleEmailSignUp = () => {
    navigateTo("emailSignUp");
  };

  const handleEmailSubmit = (
    submittedEmail: string,
    requiresEmailVerification: boolean,
  ) => {
    // Auth is handled in the OnboardingEmailSignUp component
    // This is called after successful signup
    setEmail(submittedEmail);
    setPendingEmail(submittedEmail);

    // Always go to email verification screen for email signup
    // User can resend verification email from there if needed
    navigateTo("emailVerification");
  };

  const handleEmailVerificationContinue = () => {
    navigateTo("termsPrivacy");
  };

  const handleTermsContinue = async () => {
    setIsLoading(true);
    // Save consent to backend
    try {
      await updateConsent(
        {
          dataCollection: true,
          analytics: true,
          aiFeatures: true,
          crashReporting: true,
        },
        "1.0",
      );
    } catch (error) {
      if (__DEV__) {
        console.error("Failed to save consent:", error);
      }
    } finally {
      setIsLoading(false);
    }
    navigateTo("whatBringsYou");
  };

  const handleWhatBringsYouContinue = async (options: string[]) => {
    setSelectedOptions(options);
    setIsLoading(true);
    // Save motivations to user context
    try {
      await updateContext({
        motivations: options,
      } as Record<string, unknown>);
    } catch (error) {
      if (__DEV__) {
        console.error("Failed to save motivations:", error);
      }
    } finally {
      setIsLoading(false);
    }
    navigateTo("weAreHere");
  };

  const handleWeAreHereContinue = () => {
    navigateTo("subscription");
  };

  const handleSubscriptionSelect = async (
    plan: string,
    billing: "monthly" | "annual",
  ) => {
    setIsLoading(true);
    // Save subscription preference to user context
    try {
      await updateContext({
        subscription: {
          plan,
          billing,
          selectedAt: new Date().toISOString(),
        },
      } as Record<string, unknown>);
    } catch (error) {
      if (__DEV__) {
        console.error("Failed to save subscription:", error);
      }
    } finally {
      setIsLoading(false);
    }
    navigateTo("enableMic");
  };

  const handleEnableMicSkip = async () => {
    setIsLoading(true);
    // Save mic preference as skipped
    try {
      await updateContext({
        micEnabled: false,
      } as Record<string, unknown>);
    } catch (error) {
      if (__DEV__) {
        console.error("Failed to save mic preference:", error);
      }
    } finally {
      setIsLoading(false);
    }
    navigateTo("enableNotifications");
  };

  const handleEnableMicEnable = async () => {
    setIsLoading(true);

    let micPermissionGranted = false;
    let speechPermissionGranted = false;

    // Request microphone permission (for audio recording)
    try {
      const { requestRecordingPermissionsAsync } = require("expo-audio");
      const { granted } = await requestRecordingPermissionsAsync();
      micPermissionGranted = granted;
    } catch (error) {
      // expo-audio not available or error
    }

    // Request speech recognition permission (for voice-to-text) - optional
    try {
      const ExpoSpeechRecognition = require("expo-speech-recognition");
      if (
        ExpoSpeechRecognition &&
        typeof ExpoSpeechRecognition.requestPermissionsAsync === "function"
      ) {
        const result = await ExpoSpeechRecognition.requestPermissionsAsync();
        speechPermissionGranted = result.granted;
      } else {
        // Module exists but function not available - skip
        speechPermissionGranted = true; // Don't block onboarding
      }
    } catch (error) {
      // expo-speech-recognition not available - continue without it
      speechPermissionGranted = true; // Don't block onboarding
    }

    const allPermissionsGranted =
      micPermissionGranted && speechPermissionGranted;

    // Save mic preference based on permission result
    try {
      await updateContext({
        micEnabled: allPermissionsGranted,
      } as Record<string, unknown>);
    } catch (error) {
      // Failed to save preference
    } finally {
      setIsLoading(false);
    }

    if (!allPermissionsGranted) {
      const missingPermissions = [];
      if (!micPermissionGranted) missingPermissions.push("microphone");
      if (!speechPermissionGranted)
        missingPermissions.push("speech recognition");

      Alert.alert(
        "Permissions Required",
        `Please enable ${missingPermissions.join(" and ")} access in Settings to use voice features.`,
        [{ text: "OK" }],
      );
    }

    navigateTo("enableNotifications");
  };

  const handleEnableNotificationsMaybeLater = () => {
    isInAuthFlowRef.current = false; // Onboarding complete
    navigateTo("home");
  };

  const handleEnableNotificationsAllow = () => {
    // Settings will be opened by the component, then navigate
    isInAuthFlowRef.current = false; // Onboarding complete
    navigateTo("home");
  };

  // Login flow handlers
  const handleEmailSignIn = () => {
    navigateTo("welcomeBack");
  };

  const handleLoginSubmit = () => {
    // Auth is handled in the LoginWelcomeBack component
    // This is called after successful login
    isInAuthFlowRef.current = false; // Login complete
    navigateTo("home");
  };

  const handleBack = () => {
    // Simple back navigation - in a real app, you'd want a proper navigation stack
    switch (currentStep) {
      case "welcome":
        navigateTo("splash");
        break;
      case "signUpOptions":
      case "signInOptions":
        navigateTo("welcome");
        break;
      case "emailSignUp":
        navigateTo("signUpOptions");
        break;
      case "emailVerification":
        navigateTo("emailSignUp");
        break;
      case "termsPrivacy":
        navigateTo("emailVerification");
        break;
      case "whatBringsYou":
        navigateTo("termsPrivacy");
        break;
      case "weAreHere":
        navigateTo("whatBringsYou");
        break;
      case "subscription":
        navigateTo("weAreHere");
        break;
      case "enableMic":
        navigateTo("subscription");
        break;
      case "enableNotifications":
        navigateTo("enableMic");
        break;
      case "welcomeBack":
        navigateTo("signInOptions");
        break;
      case "forgotPassword":
        navigateTo("welcomeBack");
        break;
      case "settings":
      case "helpline":
        navigateTo("home");
        break;
      case "managingAnxiety":
      case "samsara":
        // Refetch progress when returning from flows that may update it
        refetchProgress();
        navigateTo("home");
        break;
      default:
        break;
    }
  };

  const handleHomeComplete = () => {
    onComplete?.();
  };

  // Handle Android hardware back button
  useEffect(() => {
    const backAction = () => {
      // Prevent back on splash and home screens
      if (currentStep === "splash") {
        return true; // Prevent default behavior (exiting app)
      }
      if (currentStep === "home") {
        return false; // Allow default behavior (may exit app or minimize)
      }
      // For all other screens, navigate back within the flow
      handleBack();
      return true; // Prevent default behavior
    };

    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      backAction,
    );
    return () => backHandler.remove();
  }, [currentStep]);

  // Render screen content based on current step
  const renderScreen = () => {
    switch (currentStep) {
      case "splash":
        return <OnboardingSplash onReady={handleSplashReady} />;

      case "welcome":
        return (
          <OnboardingWelcome
            onGetStarted={handleGetStarted}
            onHaveAccount={handleHaveAccount}
          />
        );

      case "signUpOptions":
        return (
          <OnboardingSignUpOptions
            onBack={handleBack}
            onEmailSignUp={handleEmailSignUp}
            onGoogleSignUp={handleGoogleAuth}
            onAppleSignUp={handleAppleAuth}
          />
        );

      case "emailSignUp":
        return (
          <OnboardingEmailSignUp
            onBack={handleBack}
            onSubmit={handleEmailSubmit}
          />
        );

      case "emailVerification":
        return (
          <OnboardingEmailVerification
            email={pendingEmail || email}
            onBack={handleBack}
            onContinue={handleEmailVerificationContinue}
          />
        );

      case "termsPrivacy":
        return (
          <OnboardingTermsPrivacy
            onBack={handleBack}
            onContinue={handleTermsContinue}
          />
        );

      case "whatBringsYou":
        return (
          <OnboardingWhatBringsYou
            onBack={handleBack}
            onContinue={handleWhatBringsYouContinue}
            currentStep={1}
            totalSteps={5}
          />
        );

      case "weAreHere":
        return (
          <OnboardingWeAreHere
            onBack={handleBack}
            onContinue={handleWeAreHereContinue}
            currentStep={2}
            totalSteps={5}
          />
        );

      case "subscription":
        return (
          <OnboardingSubscription
            onBack={handleBack}
            onSelectPlan={handleSubscriptionSelect}
            currentStep={3}
            totalSteps={5}
          />
        );

      case "enableMic":
        return (
          <OnboardingEnableMic
            onBack={handleBack}
            onEnable={handleEnableMicEnable}
            onSkip={handleEnableMicSkip}
            currentStep={5}
            totalSteps={6}
          />
        );

      case "enableNotifications":
        return (
          <OnboardingEnableNotifications
            onBack={handleBack}
            onAllow={handleEnableNotificationsAllow}
            onMaybeLater={handleEnableNotificationsMaybeLater}
          />
        );

      case "signInOptions":
        return (
          <LoginSignInOptions
            onBack={handleBack}
            onEmailSignIn={handleEmailSignIn}
            onGoogleSignIn={handleGoogleAuth}
            onAppleSignIn={handleAppleAuth}
          />
        );

      case "welcomeBack":
        return (
          <LoginWelcomeBack
            onBack={handleBack}
            onSubmit={handleLoginSubmit}
            onForgotPassword={handleForgotPassword}
          />
        );

      case "forgotPassword":
        return (
          <LoginForgotPassword
            onBack={handleBack}
            onEmailSent={() => navigateTo("signInOptions")}
          />
        );

      case "home":
        return (
          <HomeScreen
            onDailyTopic={() => navigateTo("managingAnxiety")}
            onSettings={() => navigateTo("settings")}
            onHelp={() => navigateTo("helpline")}
            onSamsara={() => navigateTo("samsara")}
            dayProgress={dayProgress}
            topicTitle="Managing Anxiety"
            topicSubtitle="Your journey to a calmer mind"
            hasCompletedSamsaraSession={profile?.user_context?.hasCompletedSamsaraSession ?? false}
          />
        );

      case "settings":
        return (
          <SettingsFlow
            onExit={handleBack}
            userName={profile?.display_name || "User"}
            userEmail={profile?.email || ""}
            onLogout={async () => {
              setIsLoading(true);
              await signOut();
              setIsLoading(false);
              navigateTo("splash");
            }}
          />
        );

      case "helpline":
        return <MentalHealthHotlines onBack={handleBack} />;

      case "managingAnxiety":
        return <ManagingAnxietyFlow onExit={handleBack} />;

      case "samsara":
        return (
          <SamsaraFlow
            onExit={handleBack}
            onComplete={handleBack}
            onStartSession={() => navigateTo("managingAnxiety")}
            onEmergency={() => navigateTo("helpline")}
          />
        );

      default:
        return <OnboardingSplash onReady={handleSplashReady} />;
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.product.black }}>
      {/* Screen content with smooth cross-fade transition */}
      <Animated.View
        key={currentStep}
        entering={FadeIn.duration(300)}
        exiting={FadeOut.duration(200)}
        layout={LinearTransition.duration(250)}
        style={{
          flex: 1,
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
        }}
      >
        {renderScreen()}
      </Animated.View>

      {/* Loading overlay - only shows after 3 seconds */}
      {showLoadingScreen && <LoadingScreen />}
    </View>
  );
};

export default OnboardingFlow;
