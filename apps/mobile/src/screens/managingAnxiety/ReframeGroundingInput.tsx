/**
 * Managing Anxiety - Reframe Grounding Input Screen
 *
 * Instagram story-style 5-4-3-2-1 grounding exercise
 * Swipe to navigate between senses
 * Data persists per day like other exercises
 */
import React, { useState, useRef, useCallback, useEffect } from "react";
import {
  View,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  FlatList,
  Dimensions,
  Keyboard,
  ScrollView,
} from "react-native";
import * as Haptics from "expo-haptics";
import Svg, { Defs, RadialGradient, Stop, Ellipse } from "react-native-svg";
import Animated, { FadeIn } from "react-native-reanimated";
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
  PaperAirplaneIcon,
  EyeOpenIcon,
  FingerPrintIcon,
  MusicalNoteIcon,
  WindIcon,
  CupSteamIcon,
  Logo,
} from "../../primitives";
import { Button } from "../../components/Button";
import { IconButton } from "../../components/IconButton";
import { ProgressBar } from "../../components/ProgressBar";

// ============================================
// TYPES
// ============================================
export type GroundingSense = "see" | "feel" | "hear" | "smell" | "taste";

export interface GroundingItems {
  see: string[];
  feel: string[];
  hear: string[];
  smell: string[];
  taste: string[];
}

export interface ReframeGroundingInputProps {
  /** Called when close button is pressed */
  onClose?: () => void;
  /** Called when "Go to next exercise" is pressed */
  onNextExercise?: (items: GroundingItems) => void;
  /** Called when "Back to today's plan" is pressed */
  onBackToPlan?: (items: GroundingItems) => void;
  /** Initial items (loaded from saved data) */
  initialItems?: GroundingItems;
  /** Called when items change (for auto-save) */
  onItemsChange?: (items: GroundingItems) => void;
}

// ============================================
// CONSTANTS
// ============================================
const { width: SCREEN_WIDTH } = Dimensions.get("window");
const SENSES: GroundingSense[] = ["see", "feel", "hear", "smell", "taste"];
const TOTAL_STEPS = 6; // 5 senses + 1 completion

// ============================================
// SENSE CONFIG
// ============================================
interface SenseConfig {
  count: number;
  verb: string;
  icon: React.ReactNode;
  boldWord: string;
  color: string;
}

const senseConfigs: Record<GroundingSense, SenseConfig> = {
  see: {
    count: 5,
    verb: "see",
    icon: <EyeOpenIcon size={24} color={colors.text.primary} />,
    boldWord: "see",
    color: "#F2E4BB",
  },
  feel: {
    count: 4,
    verb: "physically feel",
    icon: <FingerPrintIcon size={24} color={colors.text.primary} />,
    boldWord: "feel",
    color: "#F2E4BB",
  },
  hear: {
    count: 3,
    verb: "distinctly hear",
    icon: <MusicalNoteIcon size={24} color={colors.text.primary} />,
    boldWord: "hear",
    color: "#F2E4BB",
  },
  smell: {
    count: 2,
    verb: "distinctly smell",
    icon: <WindIcon size={24} color={colors.text.primary} />,
    boldWord: "smell",
    color: "#F2E4BB",
  },
  taste: {
    count: 1,
    verb: "distinctly taste",
    icon: <CupSteamIcon size={24} color={colors.text.primary} />,
    boldWord: "taste",
    color: "#F2E4BB",
  },
};

// ============================================
// BEIGE GRADIENT ELLIPSE COMPONENT
// ============================================
const BeigeGradientEllipse: React.FC = () => {
  return (
    <View
      style={{
        position: "absolute",
        bottom: -80,
        right: -80,
        width: 400,
        height: 400,
      }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 400 400">
        <Defs>
          <RadialGradient
            id="beigeGradientInput"
            cx="50%"
            cy="50%"
            rx="50%"
            ry="50%"
          >
            <Stop offset="0%" stopColor="#F2E4BB" stopOpacity="0.15" />
            <Stop offset="30%" stopColor="#F2E4BB" stopOpacity="0.1" />
            <Stop offset="60%" stopColor="#F2E4BB" stopOpacity="0.05" />
            <Stop offset="100%" stopColor="#F2E4BB" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Ellipse
          cx="200"
          cy="200"
          rx="200"
          ry="200"
          fill="url(#beigeGradientInput)"
        />
      </Svg>
    </View>
  );
};

// ============================================
// SENSE CARD COMPONENT
// ============================================
interface SenseCardProps {
  sense: GroundingSense;
  items: string[];
}

const SenseCard: React.FC<SenseCardProps> = ({ sense, items }) => {
  const config = senseConfigs[sense];

  return (
    <View style={{ width: SCREEN_WIDTH, paddingHorizontal: 16, flex: 1 }}>
      <Box
        bg={colors.tints.beige08}
        borderRadius={radius.card}
        px="lg"
        py="xl"
        style={{ flex: 1, overflow: "hidden" }}
      >
        {/* Icon */}
        <Box
          width={48}
          height={48}
          borderRadius={24}
          bg={colors.neutralDark[200]}
          mb="lg"
          style={{ alignItems: "center", justifyContent: "center" }}
        >
          {config.icon}
        </Box>

        {/* Title */}
        <Box mb="sm">
          <Typography variant="h2">
            Name{" "}
            <Typography variant="h2-italic" style={{ color: "#F2E4BB" }}>
              {config.count}
            </Typography>
            ...
          </Typography>
        </Box>

        {/* Description */}
        <Typography variant="body-default" color="secondary">
          things you can{" "}
          <Typography variant="body-default" style={{ fontWeight: "600" }}>
            {config.boldWord}
          </Typography>{" "}
          around you
        </Typography>

        {/* Items List - shown when items are entered */}
        {items.length > 0 && (
          <Animated.View
            entering={FadeIn.duration(200)}
            style={{ marginTop: spacing.lg }}
          >
            <ScrollView
              style={{ maxHeight: 220 }}
              showsVerticalScrollIndicator={false}
            >
              {items.map((item, index) => (
                <Typography
                  key={index}
                  variant="body-default"
                  style={{ marginBottom: spacing.xs }}
                >
                  {index + 1}. {item}
                </Typography>
              ))}
            </ScrollView>
          </Animated.View>
        )}

        {/* Spacer */}
        <Flex flex={1} />

        {/* Decorative Beige Gradient */}
        <BeigeGradientEllipse />
      </Box>
    </View>
  );
};

// ============================================
// COMPLETION CARD COMPONENT
// ============================================
const CompletionCard: React.FC = () => {
  return (
    <View style={{ width: SCREEN_WIDTH, paddingHorizontal: 16, flex: 1 }}>
      <Box
        bg={colors.tints.beige08}
        borderRadius={radius.card}
        px="lg"
        py="xl"
        style={{ flex: 1, overflow: "hidden" }}
      >
        <Center flex={1}>
          <Logo size="xl" />
          <Box mt="lg">
            <Typography variant="h2" align="center">
              Session complete
            </Typography>
          </Box>
        </Center>

        {/* Decorative Beige Gradient */}
        <BeigeGradientEllipse />
      </Box>
    </View>
  );
};

// ============================================
// REFRAME GROUNDING INPUT SCREEN
// ============================================
export const ReframeGroundingInput: React.FC<ReframeGroundingInputProps> = ({
  onClose,
  onNextExercise,
  onBackToPlan,
  initialItems,
  onItemsChange,
}) => {
  const flatListRef = useRef<FlatList>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [inputText, setInputText] = useState("");
  const [showRequiredHint, setShowRequiredHint] = useState(false);
  const [allItems, setAllItems] = useState<GroundingItems>(
    initialItems || {
      see: [],
      feel: [],
      hear: [],
      smell: [],
      taste: [],
    },
  );

  const isCompletionStep = currentIndex === TOTAL_STEPS - 1;
  const currentSense = isCompletionStep ? "taste" : SENSES[currentIndex];
  const config = senseConfigs[currentSense];
  const currentItems = allItems[currentSense];

  // Notify parent when items change (for auto-save)
  useEffect(() => {
    onItemsChange?.(allItems);
  }, [allItems, onItemsChange]);

  // Hide required hint when user adds an item
  useEffect(() => {
    if (currentItems.length >= 1) {
      setShowRequiredHint(false);
    }
  }, [currentItems.length]);

  // Handle adding an item
  const handleAddItem = () => {
    if (!inputText.trim()) return;

    // Parse comma-separated items or single item
    const newItems = inputText
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    setAllItems((prev) => ({
      ...prev,
      [currentSense]: [...prev[currentSense], ...newItems],
    }));
    setInputText("");
    Keyboard.dismiss();
  };

  // Track if we've warned for this scroll gesture
  const hasWarnedRef = useRef(false);
  const currentIndexRef = useRef(currentIndex);
  currentIndexRef.current = currentIndex;

  // Check if forward scroll is allowed from a given index
  const canScrollForwardFrom = useCallback(
    (index: number): boolean => {
      if (index >= SENSES.length) return true; // Already at completion or beyond
      return allItems[SENSES[index]].length >= 1;
    },
    [allItems],
  );

  // Real-time scroll monitoring - prevent forward scroll without entries
  const handleScroll = useCallback(
    (event: any) => {
      const offsetX = event.nativeEvent.contentOffset.x;
      const currentOffset = currentIndexRef.current * SCREEN_WIDTH;

      // If trying to scroll forward without entries, snap back
      if (
        offsetX > currentOffset + 10 &&
        !canScrollForwardFrom(currentIndexRef.current)
      ) {
        flatListRef.current?.scrollToOffset({
          offset: currentOffset,
          animated: false,
        });
        if (!hasWarnedRef.current) {
          setShowRequiredHint(true);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          hasWarnedRef.current = true;
        }
      }
    },
    [canScrollForwardFrom],
  );

  // Reset warning flag when scroll ends
  const handleScrollBeginDrag = useCallback(() => {
    hasWarnedRef.current = false;
  }, []);

  // Handle scroll end - update current index
  const handleScrollEnd = useCallback(
    (event: any) => {
      const offsetX = event.nativeEvent.contentOffset.x;
      const newIndex = Math.round(offsetX / SCREEN_WIDTH);

      if (
        newIndex !== currentIndex &&
        newIndex >= 0 &&
        newIndex < TOTAL_STEPS
      ) {
        // Going forward - check if current page has entries
        if (newIndex > currentIndex && !canScrollForwardFrom(currentIndex)) {
          // No entries - snap back (shouldn't reach here due to handleScroll, but safety check)
          flatListRef.current?.scrollToIndex({
            index: currentIndex,
            animated: true,
          });
          setShowRequiredHint(true);
          return;
        }

        // Valid navigation (forward with entries, or backward always allowed)
        setCurrentIndex(newIndex);
        setShowRequiredHint(false);
        Keyboard.dismiss();
      }
    },
    [currentIndex, canScrollForwardFrom],
  );

  // Data for FlatList: 5 senses + 1 completion
  const pages = [...SENSES, "complete"] as const;

  // Render each card
  const renderCard = ({ item }: { item: string }) => {
    if (item === "complete") {
      return <CompletionCard />;
    }
    const sense = item as GroundingSense;
    return <SenseCard sense={sense} items={allItems[sense]} />;
  };

  return (
    <Screen bgColor="black">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        {/* Header with Close Button */}
        <Row align="center" justify="space-between" px="default" py="xxs">
          <Box width={48}>
            {!isCompletionStep && (
              <Typography variant="body-sm" color="tertiary">
                {currentItems.length}/{config.count}
              </Typography>
            )}
          </Box>
          <Box />
          <IconButton
            icon={<XMarkIcon />}
            variant="ghost"
            size="medium"
            onPress={onClose}
            accessibilityLabel="Close"
          />
        </Row>

        {/* Progress Bar */}
        <Row px="default" py="xs">
          <ProgressBar
            totalSteps={TOTAL_STEPS}
            currentStep={currentIndex + 1}
            style={{ flex: 1 }}
          />
        </Row>

        {/* Swipeable Cards */}
        <Flex flex={1} py="lg">
          <FlatList
            ref={flatListRef}
            data={pages}
            renderItem={renderCard}
            keyExtractor={(item) => item}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={handleScroll}
            onScrollBeginDrag={handleScrollBeginDrag}
            onMomentumScrollEnd={handleScrollEnd}
            onScrollEndDrag={handleScrollEnd}
            scrollEventThrottle={8}
            getItemLayout={(_, index) => ({
              length: SCREEN_WIDTH,
              offset: SCREEN_WIDTH * index,
              index,
            })}
            snapToInterval={SCREEN_WIDTH}
            decelerationRate="fast"
            contentContainerStyle={{ paddingHorizontal: 0 }}
          />
        </Flex>

        {/* Bottom Section - Input or Buttons */}
        {isCompletionStep ? (
          // Completion buttons
          <Flex px="default" pb="default" gap="sm">
            <Button
              label="Go to next exercise"
              variant="filled"
              onPress={() => onNextExercise?.(allItems)}
              fullWidth
            />
            <Button
              label="Back to today's plan"
              variant="outlined"
              onPress={() => onBackToPlan?.(allItems)}
              fullWidth
            />
          </Flex>
        ) : (
          // Input field for senses
          <Flex px="default" pb="default">
            <Box
              bg={colors.product.white}
              borderRadius={radius.round}
              px="default"
              py="sm"
            >
              <Row align="center">
                <TextInput
                  value={inputText}
                  onChangeText={setInputText}
                  placeholder={`Name something you can ${config.boldWord}...`}
                  placeholderTextColor={colors.text.tertiaryDark}
                  style={{
                    flex: 1,
                    fontFamily: "Rubik-Regular",
                    fontSize: 16,
                    color: colors.text.black,
                  }}
                  onSubmitEditing={handleAddItem}
                  returnKeyType="send"
                />
                <TouchableOpacity
                  onPress={handleAddItem}
                  disabled={!inputText.trim()}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: inputText.trim()
                      ? colors.neutralLight[200]
                      : colors.neutralLight[400],
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <PaperAirplaneIcon
                    size={20}
                    color={
                      inputText.trim()
                        ? colors.text.black
                        : colors.neutralDark[300]
                    }
                  />
                </TouchableOpacity>
              </Row>
            </Box>

            {/* Hint message */}
            <Box mt="sm">
              {showRequiredHint ? (
                <Animated.View entering={FadeIn.duration(200)}>
                  <Typography
                    variant="body-sm"
                    align="center"
                    style={{ color: colors.semantic.warningBright }}
                  >
                    Add at least 1 thing you can {config.boldWord}
                  </Typography>
                </Animated.View>
              ) : currentItems.length >= 1 ? (
                <Typography variant="body-sm" color="tertiary" align="center">
                  Swipe to continue
                </Typography>
              ) : (
                <Typography variant="body-sm" color="tertiary" align="center">
                  Add at least 1 entry to continue
                </Typography>
              )}
            </Box>
          </Flex>
        )}

        <HomeIndicator />
      </KeyboardAvoidingView>
    </Screen>
  );
};

export default ReframeGroundingInput;
