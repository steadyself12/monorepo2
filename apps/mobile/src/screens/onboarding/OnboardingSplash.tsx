/**
 * Onboarding - Splash Screen
 *
 * Initial splash screen with logo
 * Based on Figma design: node 135-21556
 */
import React from 'react';
import {
  Screen,
  HomeIndicator,
  Center,
  Logo,
} from '../../primitives';

// ============================================
// TYPES
// ============================================
export interface OnboardingSplashProps {
  /** Called when splash is ready to proceed */
  onReady?: () => void;
}

// ============================================
// ONBOARDING SPLASH SCREEN
// ============================================
export const OnboardingSplash: React.FC<OnboardingSplashProps> = ({
  onReady,
}) => {
  React.useEffect(() => {
    // Auto-proceed after a short delay
    const timer = setTimeout(() => {
      onReady?.();
    }, 2000);

    return () => clearTimeout(timer);
  }, [onReady]);

  return (
    <Screen>
      <Center flex={1}>
        <Logo size="xl" />
      </Center>
      <HomeIndicator />
    </Screen>
  );
};

export default OnboardingSplash;
