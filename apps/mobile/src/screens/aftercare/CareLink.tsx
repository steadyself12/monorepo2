/**
 * After Care - Care Link Screen
 *
 * Screen to share a care link with someone
 * Based on Figma design: node 30-1234
 */
import React, { useState } from 'react';
import { TextInput, Share } from 'react-native';
import {
  Screen,
  HomeIndicator,
  Row,
  Flex,
  Box,
  GradientBackground,
  Typography,
  colors,
  ArrowLeftIcon,
  PaperAirplaneIcon,
  PencilSquareIcon,
} from '../../primitives';
import { IconButton } from '../../components/IconButton';
import { Button } from '../../components/Button';
import { ProgressBar } from '../../components/ProgressBar';

// ============================================
// TYPES
// ============================================
export interface CareLinkProps {
  /** Called when user goes back */
  onBack?: () => void;
  /** Called when user sends the care link */
  onSendCareLink?: (message: string) => void;
  /** Called when user continues without sending */
  onContinueWithoutSending?: () => void;
  /** Current step in the flow (1-indexed) */
  currentStep?: number;
  /** Total steps in the flow */
  totalSteps?: number;
}

// ============================================
// DEFAULT MESSAGE
// ============================================
const DEFAULT_MESSAGE = `Hey, do you have some time to chat today? I've been using the steadyself app and would love to talk to someone about how I'm feeling.`;

// ============================================
// CARE LINK SCREEN
// ============================================
export const CareLink: React.FC<CareLinkProps> = ({
  onBack,
  onSendCareLink,
  onContinueWithoutSending,
  currentStep = 3,
  totalSteps = 3,
}) => {
  const [message, setMessage] = useState(DEFAULT_MESSAGE);
  const [isEditing, setIsEditing] = useState(false);

  const handleSendCareLink = async () => {
    try {
      const result = await Share.share({
        message: message,
        title: 'SteadySelf Care Link',
      });

      if (result.action === Share.sharedAction) {
        onSendCareLink?.(message);
      }
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  return (
    <Screen>
      {/* Header with Progress */}
      <Row align="center" justify="space-between" px="default" py="xxs">
        <IconButton
          icon={<ArrowLeftIcon />}
          variant="ghost"
          size="medium"
          onPress={onBack}
          accessibilityLabel="Go back"
        />
        <ProgressBar
          totalSteps={totalSteps}
          currentStep={currentStep}
          style={{ flex: 1, marginHorizontal: 12 }}
        />
        <Box width={48} height={48} />
      </Row>

      {/* Content */}
      <Flex flex={1} px="default" py="xxl" justify="center" gap="xxl">
        {/* Purple Gradient Background */}
        <GradientBackground variant="careLink" />

        {/* Copy */}
        <Flex align="center" gap="xs">
          <Typography variant="h2" align="center">
            You don't have to do this alone
          </Typography>
          <Typography variant="body" color="secondary" align="center">
            Let someone know you're working on feeling better. They'll get gentle reminders to check in and won't see any private details.
          </Typography>
        </Flex>

        {/* Message Container */}
        <Box bg="rgba(246, 243, 240, 0.6)" borderRadius={32} p="md">
          <Flex gap="sm">
            {isEditing ? (
              <TextInput
                style={{
                  fontFamily: 'Rubik-Regular',
                  fontSize: 18,
                  lineHeight: 27,
                  color: colors.text.black,
                  minHeight: 100,
                }}
                value={message}
                onChangeText={setMessage}
                multiline
                autoFocus
                onBlur={() => setIsEditing(false)}
              />
            ) : (
              <Typography variant="body-lg" color="black">
                {message}
              </Typography>
            )}
            <Row justify="flex-end">
              <IconButton
                icon={<PencilSquareIcon color={colors.product.black} />}
                variant="ghost"
                size="medium"
                onPress={() => setIsEditing(true)}
                accessibilityLabel="Edit message"
              />
            </Row>
          </Flex>
        </Box>
      </Flex>

      {/* CTAs */}
      <Flex px="default" pt="default" gap="sm">
        <Button
          label="Send care link"
          variant="filled"
          iconRight={<PaperAirplaneIcon size={24} color={colors.product.black} />}
          onPress={handleSendCareLink}
          fullWidth
        />
        <Button
          label="Continue without sending"
          variant="ghost"
          onPress={onContinueWithoutSending}
          fullWidth
        />
      </Flex>

      <HomeIndicator />
    </Screen>
  );
};

export default CareLink;
