/**
 * Onboarding Flow
 *
 * Main navigation component for the onboarding flow
 * Handles routing between all onboarding screens
 * Connected to backend for user data persistence
 */
import React, { useState, useEffect, useRef } from 'react';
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
  //OnboardingEnableNotifications,
  LoginSignInOptions,
  LoginWelcomeBack,
  LoginForgotPassword,
} from './index';
import { HomeScreen } from '../HomeScreen';
import { MentalHealthHotlines } from '../settings';
import { ManagingAnxietyFlow } from '../ManagingAnxietyFlow';
import { SettingsFlow } from '../SettingsFlow';
import { SamsaraFlow } from '../SamsaraFlow';
import { Alert } from 'react-native';
import { useAuth, useUser, useProgram } from '../../services';
import { signInWithGoogle, signInWithApple } from '../../services/auth';

// ============================================
// TYPES
// ============================================
export type OnboardingStep =
  | 'splash'
  | 'welcome'
  | 'signUpOptions'
  | 'emailSignUp'
  | 'emailVerification'
  | 'termsPrivacy'
  | 'whatBringsYou'
  | 'weAreHere'
  | 'subscription'
  | 'enableMic'
  //| 'enableNotifications'
  | 'home';

export type LoginStep =
  | 'signInOptions'
  | 'welcomeBack'
  | 'forgotPassword'
  | 'home';

export type AppStep =
  | 'settings'
  | 'helpline'
  | 'managingAnxiety'
  | 'samsara';

export interface OnboardingFlowProps {
  /** Called when onboarding is complete */
  onComplete?: () => void;
  /** Initial step (for testing/debugging) */
  initialStep?: OnboardingStep | LoginStep;
}

// ============================================
// ONBOARDING FLOW
// ============================================
export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  onComplete,
  initialStep = 'splash',
}) => {
  const [currentStep, setCurrentStep] = useState<OnboardingStep | LoginStep | AppStep>(initialStep);
  const [isLoginFlow, setIsLoginFlow] = useState(false);
  const [selectedOptions, setSelectedOptions] = useState<string[]>([]);
  const [email, setEmail] = useState('');

  // Backend hooks
  const { signOut, sendPasswordResetEmail, isAuthenticated } = useAuth();
  const { profile, updateContext, updateConsent } = useUser();
  const { progress: programProgress } = useProgram();

  // Track auth state for detecting changes
  const wasAuthenticated = useRef(isAuthenticated);
  // Track if user started signup flow AND was not authenticated when they started
  const [isNewSignup, setIsNewSignup] = useState(false);
  // Track pending email for verification
  const [pendingEmail, setPendingEmail] = useState('');

  // Handle auth state changes
  useEffect(() => {
    const authJustBecameTrue = isAuthenticated && !wasAuthenticated.current;

    console.log('[OnboardingFlow] Auth effect', {
      isAuthenticated,
      wasAuthenticated: wasAuthenticated.current,
      authJustBecameTrue,
      isNewSignup,
      isLoginFlow,
      currentStep,
    });

    if (authJustBecameTrue) {
      // User just became authenticated
      if (isNewSignup) {
        // New signup flow
        if (currentStep === 'signUpOptions') {
          // OAuth signup - go to terms
          console.log('[OnboardingFlow] OAuth signup complete, going to terms');
          setCurrentStep('termsPrivacy');
        } else if (currentStep === 'emailVerification') {
          // Email verified via deep link - go to terms
          console.log('[OnboardingFlow] Email verified, going to terms');
          setCurrentStep('termsPrivacy');
        }
        // For email signup at 'emailSignUp' step, onSubmit will navigate appropriately
      } else if (isLoginFlow) {
        // Login flow - go to home
        console.log('[OnboardingFlow] Login complete, going to home');
        setCurrentStep('home');
      } else {
        // Unexpected auth change (shouldn't happen in normal flow)
        console.log('[OnboardingFlow] Unexpected auth change');
      }
    } else if (isAuthenticated && !isNewSignup && !isLoginFlow) {
      // Already authenticated user (app restart with session)
      const hasCompletedOnboarding = profile?.consent_flags?.dataCollection === true;

      if (hasCompletedOnboarding && currentStep !== 'home' && !['settings', 'helpline', 'managingAnxiety', 'samsara'].includes(currentStep)) {
        console.log('[OnboardingFlow] Returning user with completed onboarding, going to home');
        setCurrentStep('home');
      } else if (!hasCompletedOnboarding && currentStep === 'splash') {
        console.log('[OnboardingFlow] Authenticated but onboarding incomplete, going to welcome');
        setCurrentStep('welcome');
      }
    }

    wasAuthenticated.current = isAuthenticated;
  }, [isAuthenticated, currentStep, profile, isLoginFlow, isNewSignup]);

  // Computed values for HomeScreen
  const currentDay = programProgress?.currentDay || 1;
  const dayProgress = `Day ${currentDay} of 33`;

  // OAuth handlers - use dedicated OAuth functions for proper deep link handling
  const handleGoogleAuth = async () => {
    try {
      const result = await signInWithGoogle();
      if (result.success) {
        // Auth state will be updated via onAuthStateChange, which triggers navigation
        // No need to manually setCurrentStep here
      } else if (result.error !== 'Sign in cancelled') {
        Alert.alert('Sign In Failed', result.error || 'Could not sign in with Google');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to sign in with Google');
    }
  };

  const handleAppleAuth = async () => {
    try {
      const result = await signInWithApple();
      if (result.success) {
        // Auth state will be updated via onAuthStateChange, which triggers navigation
        // No need to manually setCurrentStep here
      } else if (result.error !== 'Sign in cancelled') {
        Alert.alert('Sign In Failed', result.error || 'Could not sign in with Apple');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to sign in with Apple');
    }
  };

  // Forgot password handler
  const handleForgotPassword = () => {
    setCurrentStep('forgotPassword');
  };

  const handleSendResetEmail = async (resetEmail: string) => {
    try {
      const result = await sendPasswordResetEmail(resetEmail);
      if (result.success) {
        Alert.alert('Email Sent', 'Check your email for the password reset link.');
        setCurrentStep('signInOptions');
      } else {
        Alert.alert('Error', result.error || 'Failed to send reset email');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to send reset email');
    }
  };

  // Main onboarding flow handlers
  const handleSplashReady = () => {
    setCurrentStep('welcome');
  };

  const handleGetStarted = () => {
    setCurrentStep('signUpOptions');
    setIsLoginFlow(false);
    // Only mark as new signup if user is NOT already authenticated
    setIsNewSignup(!isAuthenticated);
  };

  const handleHaveAccount = () => {
    setCurrentStep('signInOptions');
    setIsLoginFlow(true);
    setIsNewSignup(false);
  };

  const handleEmailSignUp = () => {
    setCurrentStep('emailSignUp');
  };

  const handleEmailSubmit = (submittedEmail: string, requiresEmailVerification: boolean) => {
    // Auth is handled in the OnboardingEmailSignUp component
    // This is called after successful signup
    setEmail(submittedEmail);
    setPendingEmail(submittedEmail);

    if (requiresEmailVerification) {
      // Email confirmation is required - show verification screen
      setCurrentStep('emailVerification');
    } else {
      // Email confirmation disabled (e.g., local dev) - skip to terms
      setCurrentStep('termsPrivacy');
    }
  };

  const handleEmailVerificationContinue = () => {
    setCurrentStep('termsPrivacy');
  };

  const handleTermsContinue = async () => {
    // Save consent to backend
    try {
      await updateConsent({
        dataCollection: true,
        analytics: true,
        aiFeatures: true,
        crashReporting: true,
      }, '1.0');
    } catch (error) {
      console.error('Failed to save consent:', error);
    }
    setCurrentStep('whatBringsYou');
  };

  const handleWhatBringsYouContinue = async (options: string[]) => {
    setSelectedOptions(options);
    // Save motivations to user context
    try {
      await updateContext({
        motivations: options,
      } as Record<string, unknown>);
    } catch (error) {
      console.error('Failed to save motivations:', error);
    }
    setCurrentStep('weAreHere');
  };

  const handleWeAreHereContinue = () => {
    setCurrentStep('subscription');
  };

  const handleSubscriptionSelect = (plan: string, billing: 'monthly' | 'annual') => {
    setCurrentStep('enableMic');
  };

  const handleEnableMicSkip = () => {
    setIsNewSignup(false); // Onboarding complete
    setCurrentStep('home');
  };

  const handleEnableMicEnable = () => {
    // Request microphone permission
    setIsNewSignup(false); // Onboarding complete
    setCurrentStep('home');
  };

  /*const handleEnableNotificationsMaybeLater = () => {
    setCurrentStep('home');
  };*/

  /*const handleEnableNotificationsAllow = () => {
    // Request notification permission
    setCurrentStep('home');
  };*/

  // Login flow handlers
  const handleEmailSignIn = () => {
    setCurrentStep('welcomeBack');
  };

  const handleLoginSubmit = () => {
    // Auth is handled in the LoginWelcomeBack component
    // This is called after successful login
    setCurrentStep('home');
  };

  const handleBack = () => {
    // Simple back navigation - in a real app, you'd want a proper navigation stack
    switch (currentStep) {
      case 'welcome':
        setCurrentStep('splash');
        break;
      case 'signUpOptions':
      case 'signInOptions':
        setCurrentStep('welcome');
        break;
      case 'emailSignUp':
        setCurrentStep('signUpOptions');
        break;
      case 'emailVerification':
        setCurrentStep('emailSignUp');
        break;
      case 'termsPrivacy':
        setCurrentStep('emailVerification');
        break;
      case 'whatBringsYou':
        setCurrentStep('termsPrivacy');
        break;
      case 'weAreHere':
        setCurrentStep('whatBringsYou');
        break;
      case 'subscription':
        setCurrentStep('weAreHere');
        break;
      case 'enableMic':
        setCurrentStep('subscription');
        break;
      case 'welcomeBack':
        setCurrentStep('signInOptions');
        break;
      case 'forgotPassword':
        setCurrentStep('welcomeBack');
        break;
      case 'settings':
      case 'helpline':
      case 'managingAnxiety':
      case 'samsara':
        setCurrentStep('home');
        break;
      default:
        break;
    }
  };

  const handleHomeComplete = () => {
    onComplete?.();
  };

  // Render current step
  switch (currentStep) {
    case 'splash':
      return <OnboardingSplash onReady={handleSplashReady} />;

    case 'welcome':
      return (
        <OnboardingWelcome
          onGetStarted={handleGetStarted}
          onHaveAccount={handleHaveAccount}
        />
      );

    case 'signUpOptions':
      return (
        <OnboardingSignUpOptions
          onBack={handleBack}
          onEmailSignUp={handleEmailSignUp}
          onGoogleSignUp={handleGoogleAuth}
          onAppleSignUp={handleAppleAuth}
        />
      );

    case 'emailSignUp':
      return (
        <OnboardingEmailSignUp
          onBack={handleBack}
          onSubmit={handleEmailSubmit}
        />
      );

    case 'emailVerification':
      return (
        <OnboardingEmailVerification
          email={pendingEmail || email}
          onBack={handleBack}
          onContinue={handleEmailVerificationContinue}
        />
      );

    case 'termsPrivacy':
      return (
        <OnboardingTermsPrivacy
          onBack={handleBack}
          onContinue={handleTermsContinue}
        />
      );

    case 'whatBringsYou':
      return (
        <OnboardingWhatBringsYou
          onBack={handleBack}
          onContinue={handleWhatBringsYouContinue}
          currentStep={1}
          totalSteps={5}
        />
      );

    case 'weAreHere':
      return (
        <OnboardingWeAreHere
          onBack={handleBack}
          onContinue={handleWeAreHereContinue}
          currentStep={2}
          totalSteps={5}
        />
      );

    case 'subscription':
      return (
        <OnboardingSubscription
          onBack={handleBack}
          onSelectPlan={handleSubscriptionSelect}
          currentStep={3}
          totalSteps={5}
        />
      );

    case 'enableMic':
      return (
        <OnboardingEnableMic
          onBack={handleBack}
          onEnable={handleEnableMicEnable}
          onSkip={handleEnableMicSkip}
          currentStep={5}
          totalSteps={5}
        />
      );

    /*case 'enableNotifications':
      return (
        <OnboardingEnableNotifications
          onBack={handleBack}
          onAllow={handleEnableNotificationsAllow}
          onMaybeLater={handleEnableNotificationsMaybeLater}
        />
      );
*/
    case 'signInOptions':
      return (
        <LoginSignInOptions
          onBack={handleBack}
          onEmailSignIn={handleEmailSignIn}
          onGoogleSignIn={handleGoogleAuth}
          onAppleSignIn={handleAppleAuth}
        />
      );

    case 'welcomeBack':
      return (
        <LoginWelcomeBack
          onBack={handleBack}
          onSubmit={handleLoginSubmit}
          onForgotPassword={handleForgotPassword}
        />
      );

    case 'forgotPassword':
      return (
        <LoginForgotPassword
          onBack={handleBack}
          onEmailSent={() => setCurrentStep('signInOptions')}
        />
      );

    case 'home':
      return (
        <HomeScreen
          onDailyTopic={() => setCurrentStep('managingAnxiety')}
          onSettings={() => setCurrentStep('settings')}
          onHelp={() => setCurrentStep('helpline')}
          onSamsara={() => setCurrentStep('samsara')}
          dayProgress={dayProgress}
          topicTitle="Managing Anxiety"
          topicSubtitle="Your journey to a calmer mind"
        />
      );

    case 'settings':
      return (
        <SettingsFlow
          onExit={handleBack}
          userName={profile?.display_name || 'User'}
          userEmail={profile?.email || ''}
          onLogout={async () => {
            await signOut();
            setCurrentStep('splash');
          }}
        />
      );

    case 'helpline':
      return (
        <MentalHealthHotlines
          onBack={handleBack}
        />
      );

    case 'managingAnxiety':
      return (
        <ManagingAnxietyFlow
          onExit={handleBack}
        />
      );

    case 'samsara':
      return (
        <SamsaraFlow
          onExit={handleBack}
          onComplete={handleBack}
        />
      );

    default:
      return <OnboardingSplash onReady={handleSplashReady} />;
  }
};

export default OnboardingFlow;
