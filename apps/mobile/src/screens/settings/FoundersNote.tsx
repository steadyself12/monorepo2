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
  "We kept returning to the same question: what support might have helped in the darkest moments, when thinking was hard and asking for help felt impossible?",
  "In moments of real overwhelm, choice becomes friction. Most tools assume you're calm enough to decide, but crisis rarely works that way.",
  "steadyself exists for those moments. It guides you through a simple, voice-led protocol designed to help your body regain steadiness when your mind can't.",
  "This isn't about replacing human connection. It's about holding space until it arrives. About presence. About reminding you that even in your hardest moments, you are still here—and that matters.",
  "May no one else have to feel alone when it matters most.",
];

// ============================================
// FOUNDERS NOTE SCREEN
// ============================================
export const FoundersNote: React.FC<FoundersNoteProps> = ({
  title = "Dear friend,",
  content = defaultContent,
  signature = "With gratitude,\nThe steadyself Team",
  onBack,
}) => {
  return (
    <Screen>
      {/* Header */}
      <Row
        align="center"
        justify="space-between"
        px="default"
        py="xxs"
      >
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
