/**
 * Managing Anxiety - Journaling Input Screen
 *
 * Text input screen for micro-journaling
 * Based on Figma design: nodes 39-3218, 39-3367
 */
import React, { useState, useEffect } from "react";
import {
  View,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  Dimensions,
} from "react-native";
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
  spacing,
  XMarkIcon,
  PaperAirplaneIcon,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import { track } from "../../../lib/amplitude";

// ============================================
// TYPES
// ============================================
export interface JournalingInputProps {
  /** The journaling question */
  question?: string;
  /** Highlighted word in the question */
  highlightedWord?: string;
  /** Suffix after the highlighted word */
  suffix?: string;
  /** Placeholder text */
  placeholder?: string;
  /** Initial text value */
  initialValue?: string;
  /** Called when close button is pressed */
  onClose?: () => void;
  /** Called when entry is submitted */
  onSubmit?: (text: string) => void;
}


// ============================================
// JOURNALING INPUT SCREEN
// ============================================
// Get screen dimensions for responsive sizing
const { height: screenHeight } = Dimensions.get("window");

export const JournalingInput: React.FC<JournalingInputProps> = ({
  question = "What are you",
  highlightedWord = "grateful",
  suffix = "for today?",
  placeholder = "Write the first things that come to mind",
  initialValue = "",
  onClose,
  onSubmit,
}) => {
  const [text, setText] = useState(initialValue);

  // Responsive input height based on screen size (roughly 25% of screen height)
  const inputBoxHeight = Math.max(150, Math.min(250, screenHeight * 0.25));

  // Sync text when initialValue changes (e.g., loading existing entry)
  useEffect(() => {
    setText(initialValue);
  }, [initialValue]);

  const handleSubmit = () => {
    if (text.trim()) {
      track("mobile_micro_journaling_send_message");
      onSubmit?.(text.trim());
    }
  };

  return (
    <Screen bgColor="black">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        {/* Decorative Amber Gradient at top */}
        <GradientEllipse
          color="amber"
          width={500}
          height={800}
          style={{ top: 50, left: -200, bottom: undefined, right: undefined, zIndex: 0 }}
        />

        {/* Header with Close Button */}
        <Row
          align="center"
          justify="flex-end"
          px="default"
          py="xxs"
          style={{ zIndex: 1 }}
        >
          <IconButton
            icon={<XMarkIcon />}
            variant="ghost"
            size="medium"
            onPress={onClose}
            accessibilityLabel="Close"
          />
        </Row>

        {/* Content Container - Top aligned */}
        <Flex flex={1} px="default" justify="flex-start" style={{ zIndex: 1 }}>
          {/* Question at top */}
          <Box mt="xl" mb="lg">
            <Typography variant="h1" align="center">
              {question}{" "}
              <Typography
                variant="h1-italic"
                color="accent"
                style={{ color: colors.secondary.amber }}
              >
                {highlightedWord}
              </Typography>{" "}
              {suffix}
            </Typography>
          </Box>

          {/* Input Container - Below question */}
          <Box
            borderRadius={radius.card}
            p="default"
            style={{
              height: inputBoxHeight,
              backgroundColor: "rgba(255, 255, 255, 0.6)",
            }}
          >
            <Flex style={{ flex: 1 }}>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder={placeholder}
                placeholderTextColor={colors.text.tertiaryDark}
                multiline
                style={{
                  flex: 1,
                  fontFamily: "Rubik-Regular",
                  fontSize: 16,
                  lineHeight: 24,
                  color: colors.text.black,
                  textAlignVertical: "top",
                }}
              />
              {/* Submit Button - Bottom right corner */}
              <Row justify="flex-end" style={{ marginRight: -8 }}>
                <TouchableOpacity
                  onPress={handleSubmit}
                  disabled={!text.trim()}
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 24,
                    backgroundColor: text.trim()
                      ? colors.neutralLight[200]
                      : colors.neutralLight[300],
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <PaperAirplaneIcon
                    size={24}
                    color={
                      text.trim() ? colors.text.black : colors.neutralDark[300]
                    }
                  />
                </TouchableOpacity>
              </Row>
            </Flex>
          </Box>
        </Flex>

        <HomeIndicator />
      </KeyboardAvoidingView>
    </Screen>
  );
};

export default JournalingInput;
