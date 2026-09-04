/**
 * Managing Anxiety - Mindfulness Sounds Start Screen
 *
 * Introduction to the day's mindfulness sound, replacing the Confidence Garden
 * intro. Green card + musical-note icon, matching the exercise's card on
 * MAHome.
 *
 * One sound is assigned per program day. It comes from the `meditation` row in
 * `exercise_library` for that day: `media_url` is the audio, `title` and
 * `duration_minutes` describe it. Until an audio file is uploaded for a day,
 * `media_url` is null — this screen says so plainly rather than pushing the
 * user into a player with nothing to play.
 */
import React from "react";
import { GradientEllipse } from "../../components/GradientEllipse";
import {
  Screen,
  HomeIndicator,
  Row,
  Flex,
  Box,
  Typography,
  colors,
  radius,
  ArrowLeftIcon,
  MusicalNoteIcon,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import { Button } from "../../components/Button";

// ============================================
// TYPES
// ============================================
export interface MindfulnessSoundsStartProps {
  /** Title of today's sound (from the day's meditation exercise). */
  soundTitle?: string | null;
  /** One-line description of today's sound. */
  soundDescription?: string | null;
  /** Length of today's sound, in whole minutes. */
  durationMinutes?: number | null;
  /** False when no audio has been uploaded for this day yet. */
  hasSound?: boolean;
  /** Called when back button is pressed */
  onBack?: () => void;
  /** Called when begin button is pressed */
  onBegin?: () => void;
}

// ============================================
// MINDFULNESS SOUNDS START SCREEN
// ============================================
export const MindfulnessSoundsStart: React.FC<MindfulnessSoundsStartProps> = ({
  soundTitle,
  soundDescription,
  durationMinutes,
  hasSound = false,
  onBack,
  onBegin,
}) => {
  const title = soundTitle?.trim() || "Today's sound";
  const minutes =
    durationMinutes && durationMinutes > 0
      ? `${durationMinutes} min`
      : null;

  return (
    <Screen>
      {/* Header with Back Button */}
      <Row align="center" px="default" py="xxs">
        <IconButton
          icon={<ArrowLeftIcon />}
          variant="ghost"
          size="medium"
          onPress={onBack}
          accessibilityLabel="Go back"
        />
      </Row>

      {/* Content Card - fills available space */}
      <Flex flex={1} px="default" py="xl">
        <Box
          bg={colors.tints.green08}
          borderRadius={radius.card}
          px="lg"
          py="xxl"
          style={{ flex: 1, overflow: "hidden" }}
        >
          {/* Icon */}
          <Box mb="default">
            <MusicalNoteIcon size={48} color={colors.secondary.green} />
          </Box>

          {/* Title */}
          <Box mb="sm">
            <Typography variant="h2">Mindfulness sounds</Typography>
          </Box>

          {/* Description */}
          <Flex gap={0}>
            <Typography variant="body-default" color="secondary">
              Find somewhere comfortable, put your headphones in, and let the
              sound do the work. Nothing to follow along with.
            </Typography>

            <Box height={24} />

            {hasSound ? (
              <>
                <Typography variant="body-default">{title}</Typography>
                {(soundDescription || minutes) && (
                  <Box mt="xxs">
                    <Typography variant="body-sm" color="tertiary">
                      {[soundDescription?.trim(), minutes]
                        .filter(Boolean)
                        .join(" · ")}
                    </Typography>
                  </Box>
                )}
              </>
            ) : (
              <Typography variant="body-default" color="secondary">
                Today's sound hasn't been added yet. Check back soon.
              </Typography>
            )}
          </Flex>

          {/* Decorative Green Gradient */}
          <GradientEllipse color="green" />
        </Box>
      </Flex>

      {/* CTA */}
      <Flex px="default" py="default" gap="sm">
        <Button
          label="Begin"
          variant="filled"
          disabled={!hasSound}
          onPress={onBegin}
          fullWidth
        />
      </Flex>

      <HomeIndicator />
    </Screen>
  );
};

export default MindfulnessSoundsStart;
