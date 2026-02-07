/**
 * Managing Anxiety - Journaling Complete Screen
 *
 * Quote card screen with share functionality
 * Based on Figma design: node 39-1716
 */
import React from 'react';
import { View, Share, Platform } from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Ellipse, Path } from 'react-native-svg';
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
  XMarkIcon,
  Logo,
} from '../../primitives';
import { IconButton } from '../../components/IconButton';
import { Button } from '../../components/Button';

// ============================================
// TYPES
// ============================================
export interface JournalingCompleteProps {
  /** The quote to display */
  quote?: string;
  /** User's name for personalization */
  userName?: string;
  /** Called when close button is pressed */
  onClose?: () => void;
  /** Called when "Go to the next exercise" is pressed */
  onNextExercise?: () => void;
}

// ============================================
// QUOTE MARK ICON COMPONENT
// ============================================
interface QuoteMarkProps {
  variant: 'open' | 'close';
  color?: string;
}

const QuoteMark: React.FC<QuoteMarkProps> = ({ variant, color = colors.secondary.amber }) => {
  return (
    <View style={{ width: 40, height: 32 }}>
      <Svg width="40" height="32" viewBox="0 0 40 32" fill="none">
        {variant === 'open' ? (
          <Path
            d="M0 20.5714C0 28.5714 5.71429 32 11.4286 32C15.4286 32 18.2857 29.7143 18.2857 25.7143C18.2857 22.2857 15.4286 19.4286 12 19.4286C10.8571 19.4286 9.71429 19.7143 8.85714 20.2857C8.85714 14.8571 12.5714 9.14286 18.2857 5.71429L14.8571 0C5.71429 4.57143 0 12 0 20.5714ZM21.7143 20.5714C21.7143 28.5714 27.4286 32 33.1429 32C37.1429 32 40 29.7143 40 25.7143C40 22.2857 37.1429 19.4286 33.7143 19.4286C32.5714 19.4286 31.4286 19.7143 30.5714 20.2857C30.5714 14.8571 34.2857 9.14286 40 5.71429L36.5714 0C27.4286 4.57143 21.7143 12 21.7143 20.5714Z"
            fill={color}
          />
        ) : (
          <Path
            d="M40 11.4286C40 3.42857 34.2857 0 28.5714 0C24.5714 0 21.7143 2.28571 21.7143 6.28571C21.7143 9.71429 24.5714 12.5714 28 12.5714C29.1429 12.5714 30.2857 12.2857 31.1429 11.7143C31.1429 17.1429 27.4286 22.8571 21.7143 26.2857L25.1429 32C34.2857 27.4286 40 20 40 11.4286ZM18.2857 11.4286C18.2857 3.42857 12.5714 0 6.85714 0C2.85714 0 0 2.28571 0 6.28571C0 9.71429 2.85714 12.5714 6.28571 12.5714C7.42857 12.5714 8.57143 12.2857 9.42857 11.7143C9.42857 17.1429 5.71429 22.8571 0 26.2857L3.42857 32C12.5714 27.4286 18.2857 20 18.2857 11.4286Z"
            fill={color}
          />
        )}
      </Svg>
    </View>
  );
};

// ============================================
// SHARE ICON COMPONENT
// ============================================
const ShareIcon: React.FC<{ color?: string }> = ({ color = colors.text.black }) => {
  return (
    <View style={{ width: 24, height: 24 }}>
      <Svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <Path
          d="M18 16.08C17.24 16.08 16.56 16.38 16.04 16.85L8.91 12.7C8.96 12.47 9 12.24 9 12C9 11.76 8.96 11.53 8.91 11.3L15.96 7.19C16.5 7.69 17.21 8 18 8C19.66 8 21 6.66 21 5C21 3.34 19.66 2 18 2C16.34 2 15 3.34 15 5C15 5.24 15.04 5.47 15.09 5.7L8.04 9.81C7.5 9.31 6.79 9 6 9C4.34 9 3 10.34 3 12C3 13.66 4.34 15 6 15C6.79 15 7.5 14.69 8.04 14.19L15.16 18.35C15.11 18.56 15.08 18.78 15.08 19C15.08 20.61 16.39 21.92 18 21.92C19.61 21.92 20.92 20.61 20.92 19C20.92 17.39 19.61 16.08 18 16.08Z"
          fill={color}
        />
      </Svg>
    </View>
  );
};

// ============================================
// AMBER GRADIENT ELLIPSE COMPONENT
// ============================================
const AmberGradientEllipse: React.FC = () => {
  return (
    <View
      style={{
        position: 'absolute',
        top: -50,
        left: -100,
        width: 300,
        height: 300,
        zIndex: 0,
      }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 300 300">
        <Defs>
          <RadialGradient
            id="amberGradientQuote"
            cx="50%"
            cy="50%"
            rx="50%"
            ry="50%"
          >
            <Stop offset="0%" stopColor={colors.secondary.amber} stopOpacity="0.4" />
            <Stop offset="100%" stopColor={colors.secondary.amber} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Ellipse
          cx="150"
          cy="150"
          rx="150"
          ry="150"
          fill="url(#amberGradientQuote)"
        />
      </Svg>
    </View>
  );
};

// ============================================
// JOURNALING COMPLETE SCREEN
// ============================================
export const JournalingComplete: React.FC<JournalingCompleteProps> = ({
  quote = "It's easy to miss the quiet good things. Today you noticed them",
  userName = 'Kailash Sarma',
  onClose,
  onNextExercise,
}) => {
  const handleShare = async () => {
    try {
      const shareMessage = `"${quote}"\n\n— Curated by steadyself for ${userName}`;

      await Share.share({
        message: shareMessage,
        title: 'Quote of the day',
      });
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  // Parse quote to highlight "you" in italic
  const renderQuote = () => {
    const parts = quote.split('you');
    if (parts.length === 2) {
      return (
        <Typography variant="h2">
          {parts[0]}
          <Typography variant="h2-italic" color="accent">you</Typography>
          {parts[1]}
        </Typography>
      );
    }
    return <Typography variant="h2">{quote}</Typography>;
  };

  return (
    <Screen bgColor="black">
      {/* Header */}
      <Row align="center" justify="space-between" px="default" py="xxs">
        <Box width={48} />
        <Typography variant="body-default">Quote of the day</Typography>
        <IconButton
          icon={<XMarkIcon />}
          variant="ghost"
          size="medium"
          onPress={onClose}
          accessibilityLabel="Close"
        />
      </Row>

      {/* Quote Card */}
      <Flex flex={1} px="default" py="lg">
        <Box
          bg={colors.neutralDark[100]}
          borderRadius={radius.card}
          p="lg"
          style={{ flex: 1, overflow: 'hidden' }}
        >
          {/* Decorative gradient */}
          <AmberGradientEllipse />

          {/* Opening quote mark */}
          <Box mb="lg" style={{ zIndex: 1 }}>
            <QuoteMark variant="open" />
          </Box>

          {/* Quote text */}
          <Flex flex={1} justify="flex-start" style={{ zIndex: 1 }}>
            {renderQuote()}
          </Flex>

          {/* Closing quote mark */}
          <Row justify="flex-end" mb="xl" style={{ zIndex: 1 }}>
            <QuoteMark variant="close" />
          </Row>

          {/* Attribution */}
          <Flex style={{ zIndex: 1 }}>
            <Typography variant="body-default" color="secondary">
              — Curated by steadyself for
            </Typography>
            <Typography variant="body-default" style={{ color: colors.secondary.amber }}>
              {userName}
            </Typography>
          </Flex>

          {/* Logo */}
          <Row justify="flex-end" mt="md" style={{ zIndex: 1 }}>
            <Logo size="md" />
          </Row>
        </Box>
      </Flex>

      {/* CTAs */}
      <Flex px="default" py="default" gap="sm">
        <Button
          label="Share"
          variant="filled"
          iconLeft={<ShareIcon />}
          onPress={handleShare}
          fullWidth
        />
        <Button
          label="Go to the next exercise"
          variant="outlined"
          onPress={onNextExercise}
          fullWidth
        />
      </Flex>

      <HomeIndicator />
    </Screen>
  );
};

export default JournalingComplete;
