/**
 * Settings - Note from the Founders
 *
 * Screen displaying a personal message from the founders
 * Based on Figma design: node 92-1348
 */
import React from 'react';
import { ScrollView } from 'react-native';
import {
  Screen,
  HomeIndicator,
  Row,
  Flex,
  Box,
  Typography,
  colors,
  ArrowLeftIcon,
} from '../../primitives';
import { IconButton } from '../../components/IconButton';

// ============================================
// TYPES
// ============================================
export interface FoundersNoteProps {
  /** Title/greeting of the note */
  title?: string;
  /** Main content paragraphs */
  content?: string[];
  /** Signature/sign-off */
  signature?: string;
  /** Called when back button is pressed */
  onBack?: () => void;
}

// ============================================
// DEFAULT CONTENT
// ============================================
const defaultContent = [
  "We created SteadySelf because we believe everyone deserves access to tools that help them feel steady in an unsteady world.",
  "Anxiety doesn't discriminate. It touches people from all walks of life, often when they least expect it. We've been there ourselves—those moments when your heart races, your thoughts spiral, and the world feels like it's closing in.",
  "SteadySelf isn't about eliminating anxiety. It's about building a relationship with yourself that allows you to navigate difficult moments with more grace and self-compassion.",
  "Every feature in this app was designed with intention. From the breathing exercises to Samsara, our AI companion, we wanted to create something that feels like having a supportive friend in your pocket—always there when you need it.",
  "Thank you for trusting us with your journey. We're honored to be part of your path toward steadiness.",
];

// ============================================
// FOUNDERS NOTE SCREEN
// ============================================
export const FoundersNote: React.FC<FoundersNoteProps> = ({
  title = "Dear friend,",
  content = defaultContent,
  signature = "With gratitude,\nThe SteadySelf Team",
  onBack,
}) => {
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
        <Typography variant="body-lg-semibold" color="secondary">
          A note from the founders
        </Typography>
        <Box width={32} height={32} />
      </Row>

      {/* Content */}
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        <Box px="default" pt="xl" pb="xxl">
          <Flex gap={4}>
            {/* Title/Greeting */}
            <Typography variant="body-lg-semibold" style={{ marginBottom: 4 }}>
              {title}
            </Typography>

            {/* Content Paragraphs */}
            {content.map((paragraph, index) => (
              <Typography
                key={index}
                variant="body-default"
                color="secondary"
                style={{ marginBottom: index < content.length - 1 ? 16 : 24 }}
              >
                {paragraph}
              </Typography>
            ))}

            {/* Signature */}
            <Typography variant="body-default" color="secondary">
              {signature}
            </Typography>
          </Flex>
        </Box>
      </ScrollView>

      <HomeIndicator />
    </Screen>
  );
};

export default FoundersNote;
