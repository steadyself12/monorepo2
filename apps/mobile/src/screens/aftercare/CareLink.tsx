/**
 * After Care - Care Link Screen
 *
 * Screen to share a care link with someone
 * Based on Figma design: node 30-1234
 */
import React, { useState, useRef } from "react";
import {
  TextInput,
  Share,
  Keyboard,
  View,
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
  ArrowLeftIcon,
  PaperAirplaneIcon,
  PencilSquareIcon,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import { Button } from "../../components/Button";
import { ProgressBar } from "../../components/ProgressBar";

// ============================================
// TYPES
// ============================================
export interface CareLinkProps {
  /** Called when user goes back */
  onBack?: () => void;
  /** Called when user sends the care link */
  onSendCareLink?: (message: string) => void;
  /** Called when user continues without sending */
  onContinueWithoutSending?: () => void;
  /** Current step in the flow (1-indexed) */
  currentStep?: number;
  /** Total steps in the flow */
  totalSteps?: number;
}

// ============================================
// DEFAULT MESSAGE
// ============================================
const DEFAULT_MESSAGE = `Hey, do you have some time to chat today? I've been using the steadyself app and would love to talk to someone about how I'm feeling.`;

// ============================================
// PURPLE GRADIENT ELLIPSE COMPONENT
// ============================================
const PurpleGradientEllipse: React.FC = () => {
  return (
    <View
      style={{
        position: "absolute",
        top: 100,
        right: -150,
        width: 400,
        height: 600,
        zIndex: 0,
      }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 400 600">
        <Defs>
          <RadialGradient
            id="purpleGradientCareLink"
            cx="50%"
            cy="50%"
            rx="50%"
            ry="50%"
          >
            <Stop
              offset="0%"
              stopColor={colors.accent.purple}
              stopOpacity="0.4"
            />
            <Stop
              offset="25%"
              stopColor={colors.accent.purple}
              stopOpacity="0.3"
            />
            <Stop
              offset="50%"
              stopColor={colors.accent.purple}
              stopOpacity="0.15"
            />
            <Stop
              offset="75%"
              stopColor={colors.accent.purple}
              stopOpacity="0.05"
            />
            <Stop
              offset="100%"
              stopColor={colors.accent.purple}
              stopOpacity="0"
            />
          </RadialGradient>
        </Defs>
        <Ellipse
          cx="200"
          cy="300"
          rx="200"
          ry="300"
          fill="url(#purpleGradientCareLink)"
        />
      </Svg>
    </View>
  );
};

// ============================================
// CARE LINK SCREEN
// ============================================
export const CareLink: React.FC<CareLinkProps> = ({
  onBack,
  onSendCareLink,
  onContinueWithoutSending,
  currentStep = 3,
  totalSteps = 3,
}) => {
  const [message, setMessage] = useState(DEFAULT_MESSAGE);
  const [isEditing, setIsEditing] = useState(false);
  const inputRef = useRef<TextInput>(null);

  const handleDismissKeyboard = () => {
    Keyboard.dismiss();
    setIsEditing(false);
  };

  const handleSendCareLink = async () => {
    try {
      const result = await Share.share({
        message: message,
        title: "SteadySelf Care Link",
      });

      if (result.action === Share.sharedAction) {
        onSendCareLink?.(message);
      }
    } catch (error) {
      if (__DEV__) console.error("Error sharing:", error);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
        keyboardVerticalOffset={0}
      >
        {/* Decorative Purple Gradient */}
        <PurpleGradientEllipse />

        {/* Header with Progress */}
        <Row
          align="center"
          justify="space-between"
          px="default"
          py="xxs"
          style={{ zIndex: 1 }}
        >
          <IconButton
            icon={<ArrowLeftIcon />}
            variant="ghost"
            size="medium"
            onPress={onBack}
            accessibilityLabel="Go back"
          />
          <ProgressBar
            totalSteps={totalSteps}
            currentStep={currentStep}
            style={{ flex: 1, marginHorizontal: 12 }}
          />
          <Box width={48} height={48} />
        </Row>

        {/* Copy - Hide when editing to give more space */}
        {!isEditing && (
          <Flex
            px="default"
            pt="lg"
            align="center"
            gap="xs"
            style={{ zIndex: 1 }}
          >
            <Typography variant="h2" align="center">
              You don't have to do this alone
            </Typography>
            <Typography variant="body" color="secondary" align="center">
              Let someone know you're working on feeling better. They'll get
              gentle reminders to check in and won't see any private details.
            </Typography>
          </Flex>
        )}

        {/* Message Container - Centered */}
        <Flex
          flex={1}
          px="default"
          py="lg"
          justify="center"
          style={{ zIndex: 1 }}
        >
          <Box bg="rgba(246, 243, 240, 0.8)" borderRadius={32} p="md">
            <Flex gap="sm">
              {isEditing ? (
                <TextInput
                  ref={inputRef}
                  style={{
                    fontFamily: "Rubik-Regular",
                    fontSize: 18,
                    lineHeight: 27,
                    color: colors.text.black,
                    minHeight: 120,
                  }}
                  value={message}
                  onChangeText={setMessage}
                  multiline
                  autoFocus
                />
              ) : (
                <Typography variant="body-lg" color="black">
                  {message}
                </Typography>
              )}
              <Row justify="flex-end">
                {isEditing ? (
                  <TouchableOpacity
                    onPress={handleDismissKeyboard}
                    style={{
                      backgroundColor: colors.neutralLight[200],
                      borderRadius: 20,
                      paddingHorizontal: 16,
                      paddingVertical: 8,
                    }}
                  >
                    <Typography variant="body-semibold" color="black">
                      Done
                    </Typography>
                  </TouchableOpacity>
                ) : (
                  <IconButton
                    icon={<PencilSquareIcon color={colors.product.black} />}
                    variant="ghost"
                    size="medium"
                    onPress={() => setIsEditing(true)}
                    accessibilityLabel="Edit message"
                  />
                )}
              </Row>
            </Flex>
          </Box>
        </Flex>

        {/* CTAs - Hide when editing to prevent keyboard issues */}
        {!isEditing && (
          <Flex px="default" pt="default" gap="sm" style={{ zIndex: 1 }}>
            <Button
              label="Send care link"
              variant="filled"
              iconRight={
                <PaperAirplaneIcon size={24} color={colors.product.black} />
              }
              onPress={handleSendCareLink}
              fullWidth
            />
            <Button
              label="Continue without sending"
              variant="ghost"
              onPress={onContinueWithoutSending}
              fullWidth
            />
          </Flex>
        )}

        <HomeIndicator />
      </KeyboardAvoidingView>
    </Screen>
  );
};

export default CareLink;
