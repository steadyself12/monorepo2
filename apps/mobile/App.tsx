/**
 * SteadySelf Mobile App
 *
 * Main entry point for the mobile application
 */
import React, { useEffect, useRef } from 'react';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  DMSerifDisplay_400Regular,
  DMSerifDisplay_400Regular_Italic,
} from '@expo-google-fonts/dm-serif-display';
import {
  DMSerifText_400Regular,
  DMSerifText_400Regular_Italic,
} from '@expo-google-fonts/dm-serif-text';
import {
  Rubik_400Regular,
  Rubik_500Medium,
  Rubik_600SemiBold,
  Rubik_700Bold,
} from '@expo-google-fonts/rubik';
import { OnboardingFlow } from './src/screens/onboarding/OnboardingFlow';
import { useAuth, setupOAuthUrlListener } from './src/services/auth';
import { observability, recordStartupTime } from './src/services/core';
import { ErrorBoundary } from './src/components/ErrorBoundary';

// Keep the splash screen visible while we fetch resources
SplashScreen.preventAutoHideAsync();

// Record app start time for startup metrics
const appStartTime = Date.now();

export default function App() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const startupRecorded = useRef(false);

  const [fontsLoaded] = useFonts({
    'DMSerifDisplay-Regular': DMSerifDisplay_400Regular,
    'DMSerifDisplay-Italic': DMSerifDisplay_400Regular_Italic,
    'DMSerifText-Regular': DMSerifText_400Regular,
    'DMSerifText-Italic': DMSerifText_400Regular_Italic,
    'Rubik-Regular': Rubik_400Regular,
    'Rubik-Medium': Rubik_500Medium,
    'Rubik-SemiBold': Rubik_600SemiBold,
    'Rubik-Bold': Rubik_700Bold,
  });

  // Initialize observability service
  useEffect(() => {
    observability.initialize();

    // Cleanup on unmount
    return () => {
      observability.cleanup();
    };
  }, []);

  useEffect(() => {
    // Hide splash screen once fonts AND auth state are ready
    if (fontsLoaded && !authLoading) {
      SplashScreen.hideAsync();

      // Record startup time (only once)
      if (!startupRecorded.current) {
        const startupTime = Date.now() - appStartTime;
        recordStartupTime(startupTime);
        startupRecorded.current = true;
      }
    }
  }, [fontsLoaded, authLoading]);

  // Set up OAuth URL listener for deep link handling
  useEffect(() => {
    const cleanup = setupOAuthUrlListener((result) => {
      if (!result.success && result.error) {
        console.error('OAuth callback error:', result.error);
      }
      // Auth state will be updated automatically via onAuthStateChange
    });

    return cleanup;
  }, []);

  // Wait for fonts and auth to load
  if (!fontsLoaded || authLoading) {
    return null;
  }

  const handleComplete = () => {
    console.log('Onboarding completed');
  };

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <OnboardingFlow
          onComplete={handleComplete}
          // Always start at splash - OnboardingFlow handles auth-based routing
          initialStep="splash"
        />
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
