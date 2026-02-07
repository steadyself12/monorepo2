/**
 * Managing Anxiety - Meditation Playing Screen
 *
 * Audio/video player screen for guided meditation
 * Based on Figma design: node 37-2555
 */
import React, { useState } from 'react';
import { View, TouchableOpacity } from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Ellipse, G } from 'react-native-svg';
import Slider from '@react-native-community/slider';
import {
  Screen,
  HomeIndicator,
  Row,
  Flex,
  Box,
  Center,
  Typography,
  colors,
  radius,
  spacing,
  ArrowLeftIcon,
  PlayIcon,
  PauseIcon,
  BackwardIcon,
  ForwardIcon,
  BlurredLogo,
} from '../../primitives';
import { IconButton } from '../../components/IconButton';

// ============================================
// TYPES
// ============================================
export interface MeditationPlayingProps {
  /** Title of the meditation */
  title?: string;
  /** Subtitle/category */
  subtitle?: string;
  /** Total duration in seconds */
  totalDuration?: number;
  /** Current playback position in seconds */
  currentPosition?: number;
  /** Whether the meditation is playing */
  isPlaying?: boolean;
  /** Called when back button is pressed */
  onBack?: () => void;
  /** Called when play/pause is pressed */
  onPlayPause?: () => void;
  /** Called when skip backward is pressed */
  onSkipBackward?: () => void;
  /** Called when skip forward is pressed */
  onSkipForward?: () => void;
  /** Called when seeking */
  onSeek?: (position: number) => void;
  /** Called when meditation completes */
  onComplete?: () => void;
}

// ============================================
// COLORFUL GRADIENT ORB COMPONENT
// ============================================
const ColorfulGradientOrb: React.FC = () => {
  return (
    <View style={{ width: 280, height: 280 }}>
      <Svg width="280" height="280" viewBox="0 0 280 280">
        <Defs>
          <RadialGradient id="redGrad" cx="30%" cy="40%" r="50%">
            <Stop offset="0%" stopColor="#FF6B6B" stopOpacity="0.8" />
            <Stop offset="100%" stopColor="#FF6B6B" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="orangeGrad" cx="20%" cy="70%" r="50%">
            <Stop offset="0%" stopColor="#FFB347" stopOpacity="0.8" />
            <Stop offset="100%" stopColor="#FFB347" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="greenGrad" cx="80%" cy="70%" r="50%">
            <Stop offset="0%" stopColor="#4CD964" stopOpacity="0.8" />
            <Stop offset="100%" stopColor="#4CD964" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="blueGrad" cx="70%" cy="30%" r="50%">
            <Stop offset="0%" stopColor="#5AC8FA" stopOpacity="0.8" />
            <Stop offset="100%" stopColor="#5AC8FA" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="purpleGrad" cx="50%" cy="30%" r="50%">
            <Stop offset="0%" stopColor="#AF52DE" stopOpacity="0.8" />
            <Stop offset="100%" stopColor="#AF52DE" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <G>
          <Ellipse cx="84" cy="112" rx="80" ry="80" fill="url(#redGrad)" />
          <Ellipse cx="56" cy="196" rx="75" ry="75" fill="url(#orangeGrad)" />
          <Ellipse cx="224" cy="196" rx="75" ry="75" fill="url(#greenGrad)" />
          <Ellipse cx="196" cy="84" rx="75" ry="75" fill="url(#blueGrad)" />
          <Ellipse cx="140" cy="84" rx="70" ry="70" fill="url(#purpleGrad)" />
        </G>
      </Svg>
    </View>
  );
};

// ============================================
// FORMAT TIME HELPER
// ============================================
const formatTime = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

// ============================================
// MEDITATION PLAYING SCREEN
// ============================================
export const MeditationPlaying: React.FC<MeditationPlayingProps> = ({
  title = "Video: You're safe; go inwards",
  subtitle = 'Guided meditation',
  totalDuration = 328, // 5:28
  currentPosition = 145, // 2:25
  isPlaying = true,
  onBack,
  onPlayPause,
  onSkipBackward,
  onSkipForward,
  onSeek,
  onComplete,
}) => {
  const [sliderValue, setSliderValue] = useState(currentPosition / totalDuration);
  const remainingTime = totalDuration - currentPosition;

  const handleSliderChange = (value: number) => {
    setSliderValue(value);
    onSeek?.(value * totalDuration);
  };

  return (
    <Screen bgColor="black">
      {/* Purple Gradient Background */}
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 0,
        }}
      >
        <Svg width="100%" height="100%" viewBox="0 0 400 800">
          <Defs>
            <RadialGradient id="purpleGradientBg" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={colors.accent.purple} stopOpacity="0.4" />
              <Stop offset="100%" stopColor={colors.accent.purple} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Ellipse cx="200" cy="400" rx="200" ry="400" fill="url(#purpleGradientBg)" />
        </Svg>
      </View>

      {/* Header */}
      <Row align="flex-start" px="default" py="xxs" style={{ zIndex: 1 }}>
        <IconButton
          icon={<ArrowLeftIcon />}
          variant="ghost"
          size="medium"
          onPress={onBack}
          accessibilityLabel="Go back"
        />
        <Flex flex={1} ml="xs">
          <Typography variant="body-small" color="secondary">
            {subtitle}
          </Typography>
          <Typography variant="body-default">
            {title}
          </Typography>
        </Flex>
      </Row>

      {/* Blurred Logo - Tap to complete */}
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onComplete}
        style={{ flex: 1, zIndex: 1 }}
      >
        <Flex flex={1} justify="center" align="center">
          <BlurredLogo width={400} height={400} />
        </Flex>
      </TouchableOpacity>

      {/* Player Controls */}
      <Box
        bg={colors.product.darkSurface}
        borderRadius={radius.card}
        mx="default"
        mb="default"
        px="default"
        py="lg"
        style={{ zIndex: 1 }}
      >
        {/* Progress Slider */}
        <Slider
          style={{ width: '100%', height: 40 }}
          minimumValue={0}
          maximumValue={1}
          value={sliderValue}
          onValueChange={handleSliderChange}
          minimumTrackTintColor={colors.product.white}
          maximumTrackTintColor={colors.neutralDark[300]}
          thumbTintColor={colors.product.white}
        />

        {/* Time Labels */}
        <Row justify="space-between" px="xs" mb="lg">
          <Typography variant="body-small" color="secondary">
            {formatTime(currentPosition)}
          </Typography>
          <Typography variant="body-small" color="secondary">
            -{formatTime(remainingTime)}
          </Typography>
        </Row>

        {/* Playback Controls */}
        <Row justify="center" align="center" gap={24}>
          {/* Skip Backward */}
          <TouchableOpacity onPress={onSkipBackward}>
            <Row align="center" gap={4}>
              <Typography variant="body-small" color="secondary">
                10
              </Typography>
              <BackwardIcon size={24} color={colors.text.secondary} />
            </Row>
          </TouchableOpacity>

          {/* Play/Pause */}
          <IconButton
            icon={isPlaying ? <PauseIcon /> : <PlayIcon />}
            variant="filled"
            size="large"
            onPress={onPlayPause}
            accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
          />

          {/* Skip Forward */}
          <TouchableOpacity onPress={onSkipForward}>
            <Row align="center" gap={4}>
              <ForwardIcon size={24} color={colors.text.secondary} />
              <Typography variant="body-small" color="secondary">
                10
              </Typography>
            </Row>
          </TouchableOpacity>
        </Row>
      </Box>

      <HomeIndicator />
    </Screen>
  );
};

export default MeditationPlaying;
