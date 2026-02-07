/**
 * After Care - Quote Screen
 *
 * Final screen showing an inspirational quote
 * Based on Figma design: node 30-1252 / 30-1259
 */
import React from 'react';
import { Text } from 'react-native';
import {
  Screen,
  HomeIndicator,
  Row,
  Flex,
  Box,
  Center,
  GradientBackground,
  Typography,
  colors,
  ArrowLeftIcon,
  XMarkIcon,
  Logo,
} from '../../primitives';
import { IconButton } from '../../components/IconButton';
import { Button } from '../../components/Button';

// ============================================
// TYPES
// ============================================
export interface QuoteScreenProps {
  /** Called when user goes back */
  onBack?: () => void;
  /** Called when user closes the flow */
  onClose?: () => void;
  /** Called when user taps primary CTA */
  onGetBackIntoWorld?: () => void;
  /** Called when user wants to start today's session */
  onStartSession?: () => void;
  /** Quote text */
  quote?: string;
  /** User's name */
  userName?: string;
}

// ============================================
// QUOTE SCREEN
// ============================================
export const QuoteScreen: React.FC<QuoteScreenProps> = ({
  onBack,
  onClose,
  onGetBackIntoWorld,
  onStartSession,
  quote = "It's easy to miss the quiet good things. Today you noticed them",
  userName = "Kailash Sarma",
}) => {
  // Parse quote to highlight "you"
  const renderQuote = () => {
    const youIndex = quote.indexOf('you');
    if (youIndex === -1) {
      return <Typography variant="h1">{quote}</Typography>;
    }

    const before = quote.substring(0, youIndex);
    const after = quote.substring(youIndex + 3);

    return (
      <Text style={{
        fontFamily: 'DMSerifDisplay-Regular',
        fontSize: 36,
        lineHeight: 43.2,
        color: colors.text.primary,
        position: 'absolute',
        top: '50%',
        left: 4,
        right: 4,
        transform: [{ translateY: -85 }],
      }}>
        {before}
        <Text style={{
          fontFamily: 'DMSerifDisplay-Italic',
          fontStyle: 'italic',
          color: colors.accent.purple,
          letterSpacing: 0.72,
        }}>you</Text>
        {after}
      </Text>
    );
  };

  return (
    <Screen>
      {/* Header */}
      <Row align="center" justify="space-between" px="default" py="xxs">
        <IconButton
          icon={<ArrowLeftIcon />}
          variant="ghost"
          size="medium"
          onPress={onBack}
          accessibilityLabel="Go back"
        />
        <IconButton
          icon={<XMarkIcon />}
          variant="ghost"
          size="medium"
          onPress={onClose}
          accessibilityLabel="Close"
        />
      </Row>

      {/* Quote Container */}
      <Center flex={1} px="default">
        {/* Purple Gradient Background */}
        <GradientBackground variant="quote" />

        {/* Quote Card */}
        <Box
          bgColor="elevated"
          borderRadius="lg"
          p="lg"
          width="100%"
        >
          <Flex gap="xl">
            {/* Quote Content with marks */}
            <Box position="relative" minHeight={283}>
              {/* Opening Quote Mark */}
              <Text style={{
                fontFamily: 'DMSerifDisplay-Regular',
                fontSize: 66,
                lineHeight: 66,
                color: colors.accent.purple,
                position: 'absolute',
                top: 0,
                left: 0,
              }}>"</Text>

              {/* Quote Text */}
              {renderQuote()}

              {/* Closing Quote Mark */}
              <Box position="absolute" bottom={0} right={0}>
                <Text style={{
                  fontFamily: 'DMSerifDisplay-Regular',
                  fontSize: 66,
                  lineHeight: 66,
                  color: colors.accent.purple,
                  transform: [{ rotate: '180deg' }],
                }}>"</Text>
              </Box>
            </Box>

            {/* Attribution */}
            <Flex>
              <Typography variant="body-lg" color="secondary">
                — Curated by steadyself for
              </Typography>
              <Row>
                <Text style={{ color: colors.product.darkElevated }}>— </Text>
                <Typography variant="body-lg-semibold" color="accent">
                  {userName}
                </Typography>
              </Row>
            </Flex>

            {/* Logo */}
            <Row justify="flex-end">
              <Logo size="sm" />
            </Row>
          </Flex>
        </Box>
      </Center>

      {/* CTAs */}
      <Flex px="default" pt="sm" gap="default">
        <Button
          label="Get back into the world and feel steady"
          variant="filled"
          onPress={onGetBackIntoWorld}
          fullWidth
        />
        <Button
          label="Start today's session"
          variant="outlined"
          onPress={onStartSession}
          fullWidth
        />
      </Flex>

      <HomeIndicator />
    </Screen>
  );
};

export default QuoteScreen;
