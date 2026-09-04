/**
 * Managing Anxiety - Home Screen
 *
 * Main hub for the Managing Anxiety flow. Today's four core exercises are laid
 * out as a single 2x2 grid, and the Completed counter tracks those four.
 *
 * Based on Figma design: node 37-1031
 */
import React from "react";
import {
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import Svg, { Defs, RadialGradient, Stop, Ellipse } from "react-native-svg";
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
  ArrowLeftIcon,
  SproutIcon,
  MusicalNoteIcon,
  HourglassIcon,
  HeartIcon,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import { Button } from "../../components/Button";

// ============================================
// TYPES
// ============================================
export type ExerciseType =
  | "journalling"
  | "breathing"
  | "meditation"
  | "reframe";

export interface MAHomeProps {
  /** User's name */
  userName?: string;
  /** Current day in the program */
  currentDay?: number;
  /** Total days in the program */
  totalDays?: number;
  /** Number of completed exercises */
  completedCount?: number;
  /** Called when back button is pressed */
  onBack?: () => void;
  /** Called when an exercise card is pressed */
  onExercisePress?: (exercise: ExerciseType) => void;
  /** Called when completed button is pressed */
  onCompletedPress?: () => void;
}

// ============================================
// EXERCISE CARD COMPONENT
// ============================================
interface ExerciseCardProps {
  type: ExerciseType;
  title: string;
  icon: React.ReactNode;
  backgroundColor: string;
  gradientColor: string;
  cardWidth: number;
  cardHeight: number;
  onPress?: () => void;
}

const ExerciseCard: React.FC<ExerciseCardProps> = ({
  type,
  title,
  icon,
  backgroundColor,
  gradientColor,
  cardWidth,
  cardHeight,
  onPress,
}) => {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={{
        backgroundColor,
        borderRadius: radius.card,
        padding: spacing.default,
        width: cardWidth,
        height: cardHeight,
        overflow: "hidden",
        position: "relative",
      }}
    >
      {/* Gradient Spotlight - Bottom Left */}
      <View
        style={{
          position: "absolute",
          bottom: -60,
          left: -60,
          width: 180,
          height: 180,
          zIndex: 0,
        }}
      >
        <Svg width="180" height="180" viewBox="0 0 180 180">
          <Defs>
            <RadialGradient
              id={`gradient-${type}`}
              cx="50%"
              cy="50%"
              rx="50%"
              ry="50%"
            >
              <Stop offset="0%" stopColor={gradientColor} stopOpacity="0.35" />
              <Stop offset="25%" stopColor={gradientColor} stopOpacity="0.25" />
              <Stop offset="50%" stopColor={gradientColor} stopOpacity="0.15" />
              <Stop offset="75%" stopColor={gradientColor} stopOpacity="0.06" />
              <Stop offset="100%" stopColor={gradientColor} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Ellipse
            cx="90"
            cy="90"
            rx="90"
            ry="90"
            fill={`url(#gradient-${type})`}
          />
        </Svg>
      </View>

      <Flex
        flex={1}
        justify="space-between"
        align="flex-end"
        style={{ zIndex: 1 }}
      >
        {/* Title at top, aligned to right */}
        <View style={{ width: "100%" }}>
          <Typography variant="h4" align="left">
            {title}
          </Typography>
        </View>

        {/* Icon at bottom right */}
        <Box width={60} height={60}>
          {icon}
        </Box>
      </Flex>
    </TouchableOpacity>
  );
};

// ============================================
// DAY BADGE COMPONENT
// ============================================
interface DayBadgeProps {
  currentDay: number;
  totalDays: number;
}

const DayBadge: React.FC<DayBadgeProps> = ({ currentDay, totalDays }) => {
  return (
    <Box bg={colors.tints.blue08} px="md" py="xs" borderRadius={16}>
      <Typography variant="body-default">
        Day {currentDay} of {totalDays}
      </Typography>
    </Box>
  );
};

// ============================================
// MA HOME SCREEN
// ============================================
export const MAHome: React.FC<MAHomeProps> = ({
  userName = "Friend",
  currentDay = 1,
  totalDays = 33,
  completedCount = 0,
  onBack,
  onExercisePress,
  onCompletedPress,
}) => {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  // Calculate card dimensions responsively
  // 2 cards per row with 24px gap and 20px padding on each side
  const gap = 24;
  const horizontalPadding = spacing.default * 2; // 40px
  const cardWidth = Math.floor((screenWidth - horizontalPadding - gap) / 2);
  // Height scales with card width to maintain aspect ratio (~1.28), but on
  // short screens the grid plus the header, title and CTA can exceed the
  // viewport — so let the cards squash towards square instead of pushing the
  // CTA off the bottom.
  const maxGridHeight = screenHeight - 360;
  const cardHeight = Math.max(
    Math.floor(cardWidth * 1.05),
    Math.min(
      Math.floor(cardWidth * 1.28),
      Math.floor((maxGridHeight - gap) / 2),
    ),
  );

  const exercises: Array<{
    type: ExerciseType;
    title: string;
    icon: React.ReactNode;
    backgroundColor: string;
    gradientColor: string;
  }> = [
    {
      type: "journalling",
      title: "Reflection\nJar",
      icon: (
        <Box ml="xs">
          <HourglassIcon size={60} color={colors.secondary.amber} />
        </Box>
      ),
      backgroundColor: colors.tints.amber08,
      gradientColor: colors.secondary.amber,
    },
    {
      type: "breathing",
      title: "Breathing\nexercises",
      icon: (
        <Box mb="xs" ml="xs">
          <SproutIcon size={48} color={colors.primary.blue} />
        </Box>
      ),
      backgroundColor: colors.tints.blue08,
      gradientColor: colors.primary.blue,
    },
    {
      type: "meditation",
      title: "Mindfulness\nsounds",
      icon: <MusicalNoteIcon size={48} color={colors.secondary.green} />,
      backgroundColor: colors.tints.green08,
      gradientColor: colors.secondary.green,
    },
    {
      type: "reframe",
      title: "Affirmation\nexercise",
      icon: (
        <Box mb="xs" ml="xs">
          <HeartIcon size={52} color={colors.accent.purple} />
        </Box>
      ),
      backgroundColor: colors.tints.purple08,
      gradientColor: colors.accent.purple,
    },
  ];

  const isCompleted = completedCount >= 4;

  return (
    <Screen>
      {/* Header with Back Button and Day Badge */}
      <Row align="center" justify="space-between" px="default" py="xxs">
        <IconButton
          icon={<ArrowLeftIcon />}
          variant="ghost"
          size="medium"
          onPress={onBack}
          accessibilityLabel="Go back"
        />
        <DayBadge currentDay={currentDay} totalDays={totalDays} />
        {/* Spacer to balance the row */}
        <Box width={48} height={48} />
      </Row>

      {/* Title */}
      <Flex px="default" py="md" justify="center">
        <Typography variant="h2" align="center">
          Hey{" "}
          <Typography variant="h2-italic" color="accent">
            {userName}
          </Typography>
          ,{"\n"}ready for today's{"\n"}session?
        </Typography>
      </Flex>

      {/* Today's four exercises */}
      <View
        style={{
          paddingHorizontal: spacing.default,
          paddingTop: spacing.xs,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            justifyContent: "center",
            gap,
          }}
        >
          {exercises.map((exercise) => (
            <ExerciseCard
              key={exercise.type}
              type={exercise.type}
              title={exercise.title}
              icon={exercise.icon}
              backgroundColor={exercise.backgroundColor}
              gradientColor={exercise.gradientColor}
              cardWidth={cardWidth}
              cardHeight={cardHeight}
              onPress={() => onExercisePress?.(exercise.type)}
            />
          ))}
        </View>
      </View>

      {/* Spacer to push CTA down */}
      <View style={{ flex: 1 }} />

      {/* CTA */}
      <Flex px="default" pt="sm">
        <Button
          label={`Completed (${completedCount}/4)`}
          variant="filled"
          disabled={!isCompleted}
          onPress={onCompletedPress}
          fullWidth
        />
        <HomeIndicator />
      </Flex>
    </Screen>
  );
};

export default MAHome;
