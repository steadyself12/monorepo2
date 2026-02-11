/**
 * Samsara Voice Input Screen
 *
 * Voice input screen with animated orb and Gemini Live AI integration
 * Auto-connects to voice AI when screen mounts
 * Based on Figma design: node 30-2232
 */
import React, { useEffect } from 'react';
import { StatusBar, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Flex,
  Row,
  Center,
  HomeIndicator,
  SamsaraOrb,
  Typography,
  colors,
  XMarkIcon,
  LifebuoyIcon,
  AudioWaveIcon,
} from '../../primitives';
import { IconButton } from '../../components/IconButton';
import { Button } from '../../components/Button';
import { useSamsaraVoice, SessionStatus } from '../../services/samsara';

// ============================================
// TYPES
// ============================================
export interface SamsaraVoiceInputProps {
  /** Called when close button is pressed */
  onClose?: () => void;
  /** Called when help button is pressed */
  onHelp?: () => void;
  /** Called when "I can't speak now" is pressed */
  onCantSpeak?: () => void;
}

// ============================================
// SAMSARA VOICE INPUT SCREEN
// ============================================
export const SamsaraVoiceInput: React.FC<SamsaraVoiceInputProps> = ({
  onClose,
  onHelp,
  onCantSpeak,
}) => {
  const { state, connect, disconnect } = useSamsaraVoice();
  const { status, isSpeaking, liveUpdate } = state;

  // Auto-connect when screen mounts
  useEffect(() => {
    connect();
    return () => {
      disconnect();
    };
  }, [connect, disconnect]);

  const handleClose = () => {
    disconnect();
    onClose?.();
  };

  const handleCantSpeak = () => {
    disconnect();
    onCantSpeak?.();
  };

  // Determine orb variant based on state
  const getOrbVariant = () => {
    if (isSpeaking) return 'active';
    if (status === SessionStatus.ACTIVE) return 'animated';
    return 'static';
  };

  // Get status text
  const getStatusText = () => {
    switch (status) {
      case SessionStatus.CONNECTING:
        return 'Connecting to Samsara...';
      case SessionStatus.ACTIVE:
        return isSpeaking ? 'Samsara is speaking...' : 'Listening...';
      case SessionStatus.ERROR:
        return 'Connection error. Please try again.';
      default:
        return 'Tap to start';
    }
  };

  return (
    <Flex flex={1} bgColor="black">
      <StatusBar barStyle="light-content" backgroundColor={colors.product.black} />

      {/* Header */}
      <SafeAreaView style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 }}>
        <Row justify="space-between" align="center" px="default" pt="default" mb="xl">
          <IconButton
            icon={<XMarkIcon />}
            variant="ghost"
            size="medium"
            onPress={handleClose}
            accessibilityLabel="Close"
          />
          <IconButton
            icon={<LifebuoyIcon color={colors.text.tertiary} />}
            variant="ghost"
            size="medium"
            onPress={onHelp}
            accessibilityLabel="Help"
          />
        </Row>
      </SafeAreaView>

      {/* Orb Container */}
      <Center flex={1} px="default" py="xxl">
        <SamsaraOrb variant={getOrbVariant()} size="lg" />

        {/* Live transcription display */}
        {(liveUpdate.userText || liveUpdate.modelText) && (
          <Flex
            mt="lg"
            px="lg"
            py="md"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.1)',
              borderRadius: 16,
              maxWidth: '90%',
            }}
          >
            <Typography
              variant="body-default"
              style={{
                color: liveUpdate.modelText ? colors.accent.purple : 'rgba(246, 243, 240, 0.87)',
                textAlign: 'center',
                fontStyle: 'italic',
              }}
            >
              {liveUpdate.modelText || liveUpdate.userText}
            </Typography>
          </Flex>
        )}

        {/* Status text */}
        <Typography
          variant="body-small"
          style={{
            color: 'rgba(246, 243, 240, 0.6)',
            marginTop: 24,
          }}
        >
          {getStatusText()}
        </Typography>

        {/* Connecting indicator */}
        {status === SessionStatus.CONNECTING && (
          <ActivityIndicator
            size="small"
            color={colors.accent.purple}
            style={{ marginTop: 16 }}
          />
        )}
      </Center>

      {/* CTAs */}
      <Flex align="center" px="default" pt="default" pb="sm" gap="sm">
        {status === SessionStatus.ACTIVE ? (
          <IconButton
            icon={<AudioWaveIcon color={colors.product.white} />}
            variant="outlined"
            size="large"
            onPress={handleClose}
            accessibilityLabel="End session"
            style={{
              borderColor: 'rgba(246, 243, 240, 0.3)',
            }}
          />
        ) : status === SessionStatus.ERROR ? (
          <Button
            label="Retry Connection"
            variant="filled"
            onPress={connect}
            fullWidth
          />
        ) : null}

        <Button
          label="I can't speak now"
          variant="ghost"
          onPress={handleCantSpeak}
          fullWidth
        />
      </Flex>

      {/* Home Indicator */}
      <HomeIndicator />
    </Flex>
  );
};

export default SamsaraVoiceInput;
