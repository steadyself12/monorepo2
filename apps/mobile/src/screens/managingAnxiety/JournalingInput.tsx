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
  XMarkIcon,
  PaperAirplaneIcon,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";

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
// AMBER GRADIENT ELLIPSE COMPONENT
// ============================================
const AmberGradientEllipse: React.FC = () => {
  return (
    <View
      style={{
        position: "absolute",
        top: 50,
        left: -200,
        width: 500,
        height: 800,
        zIndex: 0,
      }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 500 800">
        <Defs>
          <RadialGradient
            id="amberGradientInput"
            cx="50%"
            cy="50%"
            rx="50%"
            ry="50%"
          >
            <Stop
              offset="0%"
              stopColor={colors.secondary.amber}
              stopOpacity="0.5"
            />
            <Stop
              offset="25%"
              stopColor={colors.secondary.amber}
              stopOpacity="0.35"
            />
            <Stop
              offset="50%"
              stopColor={colors.secondary.amber}
              stopOpacity="0.2"
            />
            <Stop
              offset="75%"
              stopColor={colors.secondary.amber}
              stopOpacity="0.08"
            />
            <Stop
              offset="100%"
              stopColor={colors.secondary.amber}
              stopOpacity="0"
            />
          </RadialGradient>
        </Defs>
        <Ellipse
          cx="250"
          cy="400"
          rx="250"
          ry="400"
          fill="url(#amberGradientInput)"
        />
      </Svg>
    </View>
  );
};

// ============================================
// JOURNALING INPUT SCREEN
// ============================================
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

  // Sync text when initialValue changes (e.g., loading existing entry)
  useEffect(() => {
    setText(initialValue);
  }, [initialValue]);

  const handleSubmit = () => {
    if (text.trim()) {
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
        <AmberGradientEllipse />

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

        {/* Question - Bigger and Centered */}
        <Flex px="default" py="xxl" align="center" style={{ zIndex: 1 }}>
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
        </Flex>

        {/* Input Container - Anchored to middle */}
        <Flex flex={1} px="default" justify="center" style={{ zIndex: 1 }}>
          <Box
            borderRadius={radius.card}
            p="default"
            style={{
              minHeight: 180,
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
                  minHeight: 100,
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
