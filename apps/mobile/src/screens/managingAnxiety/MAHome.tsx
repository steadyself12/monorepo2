/**
 * Managing Anxiety - Home Screen
 *
 * Main hub for the Managing Anxiety flow with 4 exercise cards
 * Based on Figma design: node 37-1031
 */
import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Ellipse } from 'react-native-svg';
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
} from '../../primitives';
import { IconButton } from '../../components/IconButton';
import { Button } from '../../components/Button';

// ============================================
// TYPES
// ============================================
export type ExerciseType = 'journalling' | 'breathing' | 'meditation' | 'reframe';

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
        width: 160,
        height: 212,
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      {/* Gradient Spotlight - Bottom Left */}
      <View
        style={{
          position: 'absolute',
          bottom: -50,
          left: -50,
          width: 150,
          height: 150,
          zIndex: 0,
        }}
      >
        <Svg width="150" height="150" viewBox="0 0 150 150">
          <Defs>
            <RadialGradient
              id={`gradient-${type}`}
              cx="50%"
              cy="50%"
              rx="50%"
              ry="50%"
            >
              <Stop offset="0%" stopColor={gradientColor} stopOpacity="0.4" />
              <Stop offset="100%" stopColor={gradientColor} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Ellipse
            cx="75"
            cy="75"
            rx="75"
            ry="75"
            fill={`url(#gradient-${type})`}
          />
        </Svg>
      </View>

      <Flex flex={1} justify="space-between" align="flex-end" style={{ zIndex: 1 }}>
        {/* Title at top, aligned to right */}
        <View style={{ width: '100%' }}>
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
    <Box
      bg={colors.tints.blue08}
      px="md"
      py="xs"
      borderRadius={16}
    >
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
  userName = 'Friend',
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
      type: 'journalling',
      title: 'Micro -\njournalling',
      icon: <HourglassIcon size={60} color={colors.secondary.amber} />,
      backgroundColor: colors.tints.amber08,
      gradientColor: colors.secondary.amber,
    },
    {
      type: 'breathing',
      title: 'Breathing \nexercises',
      icon: <SproutIcon size={58} color={colors.primary.blue} />,
      backgroundColor: colors.tints.blue08,
      gradientColor: colors.primary.blue,
    },
    {
      type: 'meditation',
      title: 'Guided \nmeditation',
      icon: <YinYangIcon size={60} color={colors.accent.purple} />,
      backgroundColor: colors.tints.purple08,
      gradientColor: colors.accent.purple,
    },
    {
      type: 'reframe',
      title: 'Reframe & \nrefocus',
      icon: <SpiralIcon size={60} color="#F2E4BB" />,
      backgroundColor: colors.tints.beige08,
      gradientColor: '#F2E4BB',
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
          Hey <Typography variant="h2-italic" color="accent">
            {userName}
          </Typography>,{'\n'}ready for today's session?
        </Typography>
      </Flex>

      {/* Exercise Cards Grid */}
      <Flex flex={1} px="default" py="xxs" justify="center">
        <Row
          justify="center"
          gap={24}
          style={{ flexWrap: 'wrap' }}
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
        </Row>
      </Flex>

      {/* CTA */}
      <Flex px="default" py="default">
        <Button
          label={`Completed (${completedCount}/4)`}
          variant="filled"
          disabled={!isCompleted}
          onPress={onCompletedPress}
          fullWidth
        />
      </Flex>

      <HomeIndicator />
    </Screen>
  );
};

export default MAHome;
