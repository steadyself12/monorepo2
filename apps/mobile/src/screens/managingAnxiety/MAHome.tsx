/**
 * Managing Anxiety - Home Screen
 *
 * Main hub for the Managing Anxiety flow with 4 exercise cards
 * Based on Figma design: node 37-1031
 */
import React from "react";
import { TouchableOpacity, View, Dimensions } from "react-native";
import Svg, { Defs, RadialGradient, Stop, Ellipse } from "react-native-svg";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
// Calculate card width to fit 2 cards with 24px gap and 20px padding on each side (spacing.default = 20)
const CARD_WIDTH = Math.floor((SCREEN_WIDTH - 40 - 24) / 2);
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
  YinYangIcon,
  HourglassIcon,
  SpiralIcon,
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
  onPress?: () => void;
}

const ExerciseCard: React.FC<ExerciseCardProps> = ({
  type,
  title,
  icon,
  backgroundColor,
  gradientColor,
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
        width: CARD_WIDTH,
        height: 212,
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
  const exercises: Array<{
    type: ExerciseType;
    title: string;
    icon: React.ReactNode;
    backgroundColor: string;
    gradientColor: string;
  }> = [
    {
      type: "journalling",
      title: "Micro-\njournaling",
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
      title: "Guided\nmeditation",
      icon: <YinYangIcon size={60} color={colors.accent.purple} />,
      backgroundColor: colors.tints.purple08,
      gradientColor: colors.accent.purple,
    },
    {
      type: "reframe",
      title: "Reframe &\nrefocus",
      icon: <SpiralIcon size={60} color="#F2E4BB" />,
      backgroundColor: colors.tints.beige08,
      gradientColor: "#F2E4BB",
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
      <Flex px="default" py="md">
        <Typography variant="h2" align="center">
          Hey{" "}
          <Typography variant="h2-italic" color="accent">
            {userName}
          </Typography>
          ,{"\n"}ready for today's session?
        </Typography>
      </Flex>

      {/* Exercise Cards Grid - 2x2 layout */}
      <View
        style={{ paddingHorizontal: spacing.default, paddingTop: spacing.xs }}
      >
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            justifyContent: "center",
            gap: 24,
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
              onPress={() => onExercisePress?.(exercise.type)}
            />
          ))}
        </View>
      </View>

      {/* Spacer to push CTA down */}
      <View style={{ flex: 1 }} />

      {/* CTA */}
      <Flex px="default" pt="lg">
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
