/**
 * Samsara Text Input Screen
 *
 * Text input screen with blurred orb background and AI chat
 * Based on Figma design
 */
import React, { useState, useRef, useEffect } from "react";
import {
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StatusBar,
  View,
  ScrollView,
  StyleSheet,
} from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { BlurView } from "expo-blur";
import {
  Row,
  Flex,
  Center,
  Typography,
  BlurredOrb,
  Logo,
  colors,
  spacing,
  radius,
  XMarkIcon,
  PaperAirplaneIcon,
  scaleVertical,
  screen,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import { useSamsaraText, SamsaraMessage } from "../../services/samsara";

// Delay before auto-transitioning to aftercare (let user read final message)
const AUTO_TRANSITION_DELAY_MS = 3000;

// ============================================
// PULSATING LOGO COMPONENT
// ============================================
const PulsatingLogo: React.FC<{ size?: "sm" | "md" | "lg" }> = ({
  size = "sm",
}) => {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(0.7);

  useEffect(() => {
    // Pulsating scale animation
    scale.value = withRepeat(
      withSequence(
        withTiming(1.15, { duration: 600, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 600, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
    // Pulsating opacity animation
    opacity.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 600, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.7, { duration: 600, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={animatedStyle}>
      <Logo size={size} />
    </Animated.View>
  );
};

// ============================================
// TYPES
// ============================================
export interface SamsaraTextInputProps {
  /** Episode ID for tracking this session */
  episodeId?: string;
  /** Called when close button is pressed */
  onClose?: () => void;
  /** Called when help button is pressed */
  onHelp?: () => void;
  /** Called when session ends to proceed to feelings screen */
  onMessageTap?: () => void;
  /** Called when message is sent (for tracking) */
  onSendMessage?: (message: string) => void;
}

// ============================================
// MESSAGE BUBBLE COMPONENT (Clear Glass Effect)
// ============================================
const MessageBubble: React.FC<{ message: SamsaraMessage }> = ({ message }) => {
  const isUser = message.role === "user";

  return (
    <View
      style={[
        styles.messageBubbleContainer,
        isUser ? styles.userAlign : styles.samsaraAlign,
      ]}
    >
      <View
        style={[
          styles.messageBubble,
          isUser ? styles.userBubble : styles.samsaraBubble,
        ]}
      >
        {/* Clear glass blur background */}
        <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
        {/* Glass overlay for tint */}
        <View
          style={[
            styles.glassOverlay,
            isUser ? styles.userGlassOverlay : styles.samsaraGlassOverlay,
          ]}
        />
        {/* Content */}
        <View style={styles.messageContent}>
          <Typography
            variant="body-default"
            style={[
              styles.messageText,
              isUser ? styles.userText : styles.samsaraText,
            ]}
          >
            {message.content}
          </Typography>
        </View>
      </View>
    </View>
  );
};

// ============================================
// SAMSARA TEXT INPUT SCREEN
// ============================================
export const SamsaraTextInput: React.FC<SamsaraTextInputProps> = ({
  episodeId,
  onClose,
  onHelp,
  onMessageTap,
  onSendMessage,
}) => {
  const [message, setMessage] = useState("");
  const inputRef = useRef<TextInput>(null);
  const scrollViewRef = useRef<ScrollView>(null);
  const hasStartedRef = useRef(false);
  const insets = useSafeAreaInsets();

  const {
    state,
    startSession,
    sendMessage,
    resetConversation,
    isSessionComplete,
  } = useSamsaraText({ episodeId });
  const { messages, isTyping } = state;

  // Auto-transition to aftercare when session completes
  useEffect(() => {
    if (isSessionComplete && onMessageTap) {
      // Give user time to read the final message before transitioning
      const timeoutId = setTimeout(() => {
        onMessageTap();
      }, AUTO_TRANSITION_DELAY_MS);
      return () => clearTimeout(timeoutId);
    }
  }, [isSessionComplete, onMessageTap]);

  // Start session on mount
  useEffect(() => {
    if (!hasStartedRef.current) {
      hasStartedRef.current = true;
      startSession().catch((err) => {
        if (__DEV__) console.error("[SamsaraTextInput] Failed to start session:", err);
      });
    }
  }, [startSession]);

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages.length]);

  const handleInputPress = () => {
    inputRef.current?.focus();
  };

  const handleInputFocus = () => {
    // Scroll to bottom when input is focused (ensures input is visible above keyboard)
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const handleSend = async () => {
    if (message.trim()) {
      const messageText = message.trim();
      setMessage("");
      onSendMessage?.(messageText);
      await sendMessage(messageText);
    }
  };

  const handleClose = () => {
    resetConversation();
    onClose?.();
  };

  const canSend = message.trim().length > 0 && !isTyping;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={0}
    >
      <StatusBar
        barStyle="light-content"
        backgroundColor={colors.product.black}
      />

      {/* Blurred Orb Background - centered */}
      <View
        style={[styles.orbContainer, { top: scaleVertical(-100, 0.7, 1.3) }]}
      >
        <BlurredOrb size={screen.width * 1.2} opacity={0.6} />
      </View>

      {/* Header - Close button only (sticky) */}
      <SafeAreaView style={styles.header}>
        <Row justify="flex-end" align="center" px="default" pt="xs">
          <IconButton
            icon={<XMarkIcon />}
            variant="ghost"
            size="medium"
            onPress={handleClose}
            accessibilityLabel="Close"
          />
        </Row>
      </SafeAreaView>

      {/* Conversation View */}
      <Flex flex={1} style={styles.conversationContainer}>
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Title - Samsara (scrolls with content) */}
          <Center style={styles.titleContainer}>
            <Typography variant="body-lg-semibold" style={styles.title}>
              Samsara
            </Typography>
          </Center>

          {/* Messages */}
          {messages.map((msg) => (
            <MessageBubble key={msg.id} message={msg} />
          ))}

          {/* Typing indicator */}
          {isTyping && (
            <View style={[styles.messageBubbleContainer, styles.samsaraAlign]}>
              <View
                style={[
                  styles.messageBubble,
                  styles.samsaraBubble,
                  styles.typingBubble,
                ]}
              >
                <BlurView
                  intensity={25}
                  tint="dark"
                  style={StyleSheet.absoluteFill}
                />
                <View
                  style={[styles.glassOverlay, styles.samsaraGlassOverlay]}
                />
                <View style={styles.typingContent}>
                  <PulsatingLogo size="sm" />
                </View>
              </View>
            </View>
          )}

          {/* Session completion indicator - shows briefly before auto-transition */}
          {isSessionComplete && (
            <Flex align="center" mt="lg" mb="md">
              <Typography variant="body-small" style={styles.completionText}>
                Session complete. Moving to aftercare...
              </Typography>
            </Flex>
          )}
        </ScrollView>

        {/* Input Field */}
        <Pressable
          style={[
            styles.inputContainer,
            { marginBottom: Math.max(spacing.default, insets.bottom + spacing.xs) },
          ]}
          onPress={handleInputPress}
        >
          <TextInput
            ref={inputRef}
            style={styles.textInput}
            placeholder="Type your message here..."
            placeholderTextColor={colors.text.tertiaryDark}
            value={message}
            onChangeText={setMessage}
            onSubmitEditing={handleSend}
            onFocus={handleInputFocus}
            blurOnSubmit={false}
            multiline={true}
            editable={!isTyping}
          />
          <TouchableOpacity
            style={[styles.sendButton, !canSend && styles.sendButtonDisabled]}
            onPress={handleSend}
            disabled={!canSend}
            activeOpacity={0.8}
            accessibilityLabel="Send message"
            accessibilityRole="button"
          >
            <PaperAirplaneIcon size={24} color={colors.text.black} />
          </TouchableOpacity>
        </Pressable>
      </Flex>
    </KeyboardAvoidingView>
  );
};

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.product.black,
  },
  // Blurred orb background - positioned at top (top value set dynamically)
  orbContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 0,
    alignItems: "center",
  },
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  title: {
    color: "rgba(246, 243, 240, 0.87)",
    fontSize: 17,
    fontWeight: "600",
  },
  titleContainer: {
    paddingTop: 90, // Space below absolute-positioned header
    marginBottom: spacing.md,
  },
  conversationContainer: {
    zIndex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.default,
    paddingBottom: spacing.default,
  },
  // Message bubbles with clear glass effect
  messageBubbleContainer: {
    marginBottom: 12,
  },
  userAlign: {
    alignItems: "flex-end",
  },
  samsaraAlign: {
    alignItems: "flex-start",
  },
  messageBubble: {
    maxWidth: "80%",
    borderRadius: 20,
    overflow: "hidden",
    position: "relative",
  },
  userBubble: {
    borderBottomRightRadius: 4,
    // Clear glass border
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.15)",
  },
  samsaraBubble: {
    borderBottomLeftRadius: 4,
    // Subtle dark glass border
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
  },
  // Glass overlay tints
  glassOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  // User messages: clear glass with subtle grey tint
  userGlassOverlay: {
    backgroundColor: "rgba(60, 60, 70, 0.35)",
  },
  // Samsara messages: dark frosted glass
  samsaraGlassOverlay: {
    backgroundColor: "rgba(30, 30, 35, 0.65)",
  },
  messageContent: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  messageText: {
    fontSize: 16,
    lineHeight: 22,
    fontFamily: "Rubik-Regular",
  },
  userText: {
    color: "rgba(255, 255, 255, 0.95)",
  },
  samsaraText: {
    color: "rgba(255, 255, 255, 0.95)",
  },
  typingBubble: {
    minWidth: 56,
    minHeight: 44,
  },
  typingContent: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  // Input - consistent with AdaptiveInput component
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.background.input,
    borderRadius: radius.xl,
    paddingLeft: spacing.default,
    paddingRight: spacing.xs,
    paddingVertical: spacing.xs,
    gap: spacing.md,
    marginHorizontal: spacing.default,
    marginTop: spacing.sm,
    minHeight: 64,
    maxHeight: 140,
    // marginBottom set dynamically based on safe area insets
  },
  textInput: {
    flex: 1,
    fontFamily: "Rubik-Regular",
    fontSize: 16,
    lineHeight: 24,
    color: colors.text.black,
    paddingVertical: spacing.sm,
  },
  sendButton: {
    width: 48,
    height: 48,
    borderRadius: radius.round,
    backgroundColor: colors.product.white,
    alignItems: "center",
    justifyContent: "center",
  },
  sendButtonDisabled: {
    opacity: 0.4,
  },
  completionText: {
    color: "rgba(246, 243, 240, 0.6)",
    fontStyle: "italic",
  },
});

export default SamsaraTextInput;
