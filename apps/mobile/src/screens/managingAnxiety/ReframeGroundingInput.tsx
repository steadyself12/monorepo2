/**
 * Managing Anxiety - Reframe Grounding Input Screen
 *
 * Input screen for 5-4-3-2-1 grounding method
 * Based on Figma designs: nodes 46-3830, 48-4199, 48-4374, 74-2587
 */
import React, { useState } from 'react';
import { View, TextInput, KeyboardAvoidingView, Platform, TouchableOpacity } from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Ellipse, Path, Circle } from 'react-native-svg';
import {
  Screen,
  HomeIndicator,
  Row,
  Flex,
  Box,
  Typography,
  colors,
  radius,
  spacing,
  XMarkIcon,
  PaperAirplaneIcon,
  EyeOpenIcon,
  FingerPrintIcon,
  MusicalNoteIcon,
  NoseIcon,
  TongueIcon,
} from '../../primitives';
import { IconButton } from '../../components/IconButton';
import { ProgressBar } from '../../components/ProgressBar';

// ============================================
// TYPES
// ============================================
export type GroundingSense = 'see' | 'feel' | 'hear' | 'smell' | 'taste';

export interface ReframeGroundingInputProps {
  /** Which sense we're collecting input for */
  sense: GroundingSense;
  /** Current step (1-7) */
  currentStep: number;
  /** Total steps */
  totalSteps?: number;
  /** Previously entered items (for display mode) */
  items?: string[];
  /** Whether we're in display mode (showing entered items) */
  displayMode?: boolean;
  /** Called when close button is pressed */
  onClose?: () => void;
  /** Called when entry is submitted */
  onSubmit?: (items: string[]) => void;
  /** Called when moving to next in display mode */
  onNext?: () => void;
}

// ============================================
// SENSE CONFIG
// ============================================
interface SenseConfig {
  count: number;
  verb: string;
  icon: React.ReactNode;
  boldWord: string;
}

const senseConfigs: Record<GroundingSense, SenseConfig> = {
  see: {
    count: 5,
    verb: 'see',
    icon: <EyeOpenIcon size={24} color={colors.text.primary} />,
    boldWord: 'see',
  },
  feel: {
    count: 4,
    verb: 'physically feel',
    icon: <FingerPrintIcon size={24} color={colors.text.primary} />,
    boldWord: 'feel',
  },
  hear: {
    count: 3,
    verb: 'distinctly hear',
    icon: <MusicalNoteIcon size={24} color={colors.text.primary} />,
    boldWord: 'hear',
  },
  smell: {
    count: 2,
    verb: 'distinctly smell',
    icon: <NoseIcon size={24} color={colors.text.primary} />,
    boldWord: 'smell',
  },
  taste: {
    count: 1,
    verb: 'distinctly taste',
    icon: <TongueIcon size={24} color={colors.text.primary} />,
    boldWord: 'taste',
  },
};

// ============================================
// BEIGE GRADIENT ELLIPSE COMPONENT
// ============================================
const BeigeGradientEllipse: React.FC = () => {
  return (
    <View
      style={{
        position: 'absolute',
        bottom: -100,
        right: -50,
        width: 290,
        height: 254,
      }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 290 254">
        <Defs>
          <RadialGradient
            id="beigeGradientInput"
            cx="50%"
            cy="50%"
            rx="50%"
            ry="50%"
          >
            <Stop offset="0%" stopColor="#F2E4BB" stopOpacity="0.3" />
            <Stop offset="100%" stopColor="#F2E4BB" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Ellipse
          cx="145"
          cy="127"
          rx="145"
          ry="127"
          fill="url(#beigeGradientInput)"
        />
      </Svg>
    </View>
  );
};

// ============================================
// REFRAME GROUNDING INPUT SCREEN
// ============================================
export const ReframeGroundingInput: React.FC<ReframeGroundingInputProps> = ({
  sense,
  currentStep,
  totalSteps = 7,
  items = [],
  displayMode = false,
  onClose,
  onSubmit,
  onNext,
}) => {
  const [text, setText] = useState('');
  const config = senseConfigs[sense];

  const handleSubmit = () => {
    if (text.trim()) {
      // Parse comma-separated items
      const newItems = text.split(',').map(item => item.trim()).filter(Boolean);
      onSubmit?.(newItems);
    }
  };

  return (
    <Screen bgColor="black">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        {/* Header with Close Button */}
        <Row align="center" justify="flex-end" px="default" py="xxs">
          <IconButton
            icon={<XMarkIcon />}
            variant="ghost"
            size="medium"
            onPress={onClose}
            accessibilityLabel="Close"
          />
        </Row>

        {/* Progress Bar */}
        <Row px="default" py="xs">
          <ProgressBar
            totalSteps={totalSteps}
            currentStep={currentStep}
            style={{ flex: 1 }}
          />
        </Row>

        {/* Content Card */}
        <Flex flex={1} px="default" py="lg">
          <Box
            bg={colors.tints.beige08}
            borderRadius={radius.card}
            px="lg"
            py="xxl"
            style={{ flex: 1, overflow: 'hidden' }}
          >
            {/* Icon */}
            <Box
              width={48}
              height={48}
              borderRadius={24}
              bg={colors.neutralDark[200]}
              mb="lg"
              style={{ alignItems: 'center', justifyContent: 'center' }}
            >
              {config.icon}
            </Box>

            {/* Title */}
            <Box mb="sm">
              <Typography variant="h2">
                Name <Typography variant="h2-italic" color="accent" style={{ color: '#F2E4BB' }}>
                  {config.count}
                </Typography>...
              </Typography>
            </Box>

            {/* Description */}
            <Typography variant="body-default" color="secondary">
              Name {config.count} things you can{' '}
              <Typography variant="body-default" style={{ fontWeight: '600' }}>
                {config.boldWord}
              </Typography>{' '}
              around you
            </Typography>

            {/* Display Mode - Show entered items */}
            {displayMode && items.length > 0 && (
              <Box mt="lg">
                {items.map((item, index) => (
                  <Typography
                    key={index}
                    variant="body-default"
                    style={{ marginBottom: spacing.xs }}
                  >
                    {index + 1}. {item}
                  </Typography>
                ))}
              </Box>
            )}

            {/* Decorative Beige Gradient */}
            <BeigeGradientEllipse />
          </Box>
        </Flex>

        {/* Input Field - Only show in input mode */}
        {!displayMode && (
          <Flex px="default" pb="default">
            <Box
              bg={colors.product.white}
              borderRadius={radius.round}
              px="default"
              py="sm"
            >
              <Row align="center">
                <TextInput
                  value={text}
                  onChangeText={setText}
                  placeholder="Type your message here..."
                  placeholderTextColor={colors.text.tertiaryDark}
                  style={{
                    flex: 1,
                    fontFamily: 'Rubik-Regular',
                    fontSize: 16,
                    color: colors.text.black,
                  }}
                />
                <TouchableOpacity
                  onPress={handleSubmit}
                  disabled={!text.trim()}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: text.trim() ? colors.neutralLight[200] : colors.neutralLight[400],
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <PaperAirplaneIcon
                    size={20}
                    color={text.trim() ? colors.text.black : colors.neutralDark[300]}
                  />
                </TouchableOpacity>
              </Row>
            </Box>
          </Flex>
        )}

        <HomeIndicator />
      </KeyboardAvoidingView>
    </Screen>
  );
};

export default ReframeGroundingInput;
