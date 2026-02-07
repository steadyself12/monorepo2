/**
 * Managing Anxiety - Breathing Animation Screen
 *
 * Box breathing animation with 4 phases: inhale, hold, exhale, hold
 * Supports configurable phase durations and haptic feedback
 */
import React, { useState, useEffect, useRef } from 'react';
import { Animated, Easing, View, Platform } from 'react-native';
import Svg, { Rect, Defs, LinearGradient, Stop } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import {
  Screen,
  Flex,
  Center,
  Typography,
  colors,
  HomeIndicator,
  Logo,
} from '../../primitives';

// ============================================
// TYPES
// ============================================
export interface PhaseDurations {
  inhale: number;
  hold1: number;
  exhale: number;
  hold2: number;
}

export interface BreathingAnimationProps {
  /** Number of breathing cycles */
  cycles?: number;
  /** Phase durations in milliseconds */
  phaseDurations?: PhaseDurations;
  /** Whether haptic feedback is enabled */
  hapticsEnabled?: boolean;
  /** Called when exercise is complete */
  onComplete?: () => void;
}

type BreathingPhase = 'inhale' | 'hold1' | 'exhale' | 'hold2';

const phaseLabels: Record<BreathingPhase, string> = {
  inhale: 'Breathe in',
  hold1: 'Hold',
  exhale: 'Breathe out',
  hold2: 'Hold',
};

const DEFAULT_PHASE_DURATION = 4000; // 4 seconds per phase
const DEFAULT_DURATIONS: PhaseDurations = {
  inhale: DEFAULT_PHASE_DURATION,
  hold1: DEFAULT_PHASE_DURATION,
  exhale: DEFAULT_PHASE_DURATION,
  hold2: DEFAULT_PHASE_DURATION,
};

/**
 * Trigger haptic feedback for phase transitions
 */
const triggerPhaseHaptic = async (phase: BreathingPhase) => {
  try {
    // Different haptic patterns for different phases
    switch (phase) {
      case 'inhale':
        // Gentle start for inhale
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        break;
      case 'hold1':
      case 'hold2':
        // Medium pulse for holds
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        break;
      case 'exhale':
        // Soft for exhale
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
        break;
    }
  } catch (error) {
    // Silently fail on platforms without haptics
  }
};

// ============================================
// ANIMATED BOX COMPONENT
// ============================================
interface AnimatedBoxProps {
  phase: BreathingPhase;
  progress: Animated.Value;
}

const AnimatedRect = Animated.createAnimatedComponent(Rect);

const AnimatedBox: React.FC<AnimatedBoxProps> = ({ phase, progress }) => {
  const size = 280;
  const strokeWidth = 6;
  const borderRadius = 24;

  // Calculate the path progress based on the current phase
  // Box has 4 sides, each side corresponds to a phase
  const getStrokeDasharray = () => {
    const perimeter = size * 4;
    return `${perimeter}`;
  };

  const getStrokeDashoffset = () => {
    const perimeter = size * 4;
    const sideLength = size;

    return progress.interpolate({
      inputRange: [0, 1],
      outputRange: (() => {
        switch (phase) {
          case 'inhale':
            return [perimeter, perimeter - sideLength];
          case 'hold1':
            return [perimeter - sideLength, perimeter - sideLength * 2];
          case 'exhale':
            return [perimeter - sideLength * 2, perimeter - sideLength * 3];
          case 'hold2':
            return [perimeter - sideLength * 3, 0];
          default:
            return [perimeter, perimeter];
        }
      })(),
    });
  };

  return (
    <Flex align="center" justify="center" style={{ position: 'relative' }}>
      <Svg width={size + strokeWidth * 2} height={size + strokeWidth * 2} viewBox={`0 0 ${size + strokeWidth * 2} ${size + strokeWidth * 2}`}>
        <Defs>
          <LinearGradient id="boxGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={colors.primary.blue} />
            <Stop offset="100%" stopColor={colors.primary.blue} />
          </LinearGradient>
        </Defs>
        {/* Animated progress box - dark blue */}
        <AnimatedRect
          x={strokeWidth}
          y={strokeWidth}
          width={size}
          height={size}
          rx={borderRadius}
          ry={borderRadius}
          fill="none"
          stroke={colors.primary.blue}
          strokeWidth={strokeWidth}
          strokeDasharray={getStrokeDasharray()}
          strokeDashoffset={getStrokeDashoffset()}
          strokeLinecap="round"
        />
      </Svg>

      {/* Central Logo */}
      <View
        style={{
          position: 'absolute',
          top: size / 2 + strokeWidth - 30,
          left: size / 2 + strokeWidth - 30,
          width: 60,
          height: 60,
          borderRadius: 30,
          backgroundColor: colors.neutralDark[200],
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Logo size="sm" />
      </View>
    </Flex>
  );
};

// ============================================
// BREATHING ANIMATION SCREEN
// ============================================
export const BreathingAnimation: React.FC<BreathingAnimationProps> = ({
  cycles = 3,
  phaseDurations = DEFAULT_DURATIONS,
  hapticsEnabled = true,
  onComplete,
}) => {
  const [currentPhase, setCurrentPhase] = useState<BreathingPhase>('inhale');
  const [currentCycle, setCurrentCycle] = useState(1);
  const [countdown, setCountdown] = useState(Math.round(phaseDurations.inhale / 1000));
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const phases: BreathingPhase[] = ['inhale', 'hold1', 'exhale', 'hold2'];
    let phaseIndex = 0;
    let cycle = 1;
    let timeoutId: NodeJS.Timeout;
    let countdownInterval: NodeJS.Timeout;

    const runPhase = () => {
      const phase = phases[phaseIndex];
      const duration = phaseDurations[phase];
      const countdownStart = Math.round(duration / 1000);

      setCurrentPhase(phase);
      setCountdown(countdownStart);
      progress.setValue(0);

      // Trigger haptic feedback at phase start
      if (hapticsEnabled) {
        triggerPhaseHaptic(phase);
      }

      // Animate progress
      Animated.timing(progress, {
        toValue: 1,
        duration: duration,
        easing: Easing.linear,
        useNativeDriver: false,
      }).start();

      // Countdown timer
      let count = countdownStart;
      countdownInterval = setInterval(() => {
        count--;
        if (count > 0) {
          setCountdown(count);
        }
      }, 1000);

      // Move to next phase
      timeoutId = setTimeout(() => {
        clearInterval(countdownInterval);
        phaseIndex++;

        if (phaseIndex >= phases.length) {
          phaseIndex = 0;
          cycle++;
          setCurrentCycle(cycle);

          if (cycle > cycles) {
            // Final haptic for completion
            if (hapticsEnabled) {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
            onComplete?.();
            return;
          }
        }

        runPhase();
      }, duration);
    };

    runPhase();

    return () => {
      clearTimeout(timeoutId);
      clearInterval(countdownInterval);
    };
  }, [cycles, phaseDurations, hapticsEnabled, onComplete, progress]);

  return (
    <Screen bgColor="black">
      {/* Main content */}
      <Flex flex={1} justify="center" align="center">
        {/* Animated Box */}
        <Center mb="xxl">
          <AnimatedBox phase={currentPhase} progress={progress} />
        </Center>

        {/* Phase label */}
        <Typography variant="h2" align="center">
          {phaseLabels[currentPhase].split(' ')[0]}{' '}
          <Typography variant="h2-italic" color="accent" style={{ color: '#5AC8FA' }}>
            {phaseLabels[currentPhase].split(' ')[1]}
          </Typography>
        </Typography>

        {/* Countdown */}
        <Typography variant="body-large" color="secondary" align="center" style={{ marginTop: 8 }}>
          {countdown}
        </Typography>

        {/* Cycle indicator */}
        <Typography variant="body-small" color="tertiary" align="center" style={{ marginTop: 40 }}>
          Cycle {currentCycle} of {cycles}
        </Typography>
      </Flex>

      <HomeIndicator />
    </Screen>
  );
};

export default BreathingAnimation;
