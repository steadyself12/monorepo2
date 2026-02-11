/**
 * Samsara Text Input Screen
 *
 * Text input screen with orb and Gemini AI text-to-text integration
 * Based on Figma design: node 30-1219
 */
import React, { useState, useRef, useEffect } from 'react';
import {
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  Pressable,
  StatusBar,
  View,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Row,
  Flex,
  Center,
  Typography,
  HomeIndicator,
  SamsaraOrb,
  colors,
  radius,
  spacing,
  XMarkIcon,
  LifebuoyIcon,
  PaperAirplaneIcon,
  Box,
} from '../../primitives';
import { IconButton } from '../../components/IconButton';
import { Button } from '../../components/Button';
import { useSamsaraText, SamsaraMessage } from '../../services/samsara';

// ============================================
// TYPES
// ============================================
export interface SamsaraTextInputProps {
  /** Called when close button is pressed */
  onClose?: () => void;
  /** Called when help button is pressed */
  onHelp?: () => void;
  /** Called when "I can't type now" is pressed */
  onCantType?: () => void;
  /** Called when user taps to proceed to feelings screen */
  onMessageTap?: () => void;
  /** Called when message is sent (for tracking) */
  onSendMessage?: (message: string) => void;
}

// ============================================
// MESSAGE BUBBLE COMPONENT
// ============================================
const MessageBubble: React.FC<{ message: SamsaraMessage }> = ({ message }) => {
  const isUser = message.role === 'user';

  return (
    <Flex align={isUser ? 'flex-end' : 'flex-start'} mb="md">
      <Box
        bg={isUser ? 'rgba(246, 243, 240, 0.8)' : 'rgba(163, 141, 242, 0.2)'}
        borderRadius={radius.card}
        px="lg"
        py="md"
        style={{
          maxWidth: '85%',
          borderTopRightRadius: isUser ? 4 : radius.card,
          borderTopLeftRadius: isUser ? radius.card : 4,
        }}
      >
        <Typography
          variant="body-default"
          style={{
            color: isUser ? colors.product.black : colors.product.white,
            fontFamily: 'Rubik-Regular',
            fontSize: 16,
            lineHeight: 22,
          }}
        >
          {message.content}
        </Typography>
      </Box>
    </Flex>
  );
};

// ============================================
// SAMSARA TEXT INPUT SCREEN
// ============================================
export const SamsaraTextInput: React.FC<SamsaraTextInputProps> = ({
  onClose,
  onHelp,
  onCantType,
  onMessageTap,
  onSendMessage,
}) => {
  const [message, setMessage] = useState('');
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [inputHeight, setInputHeight] = useState(48);
  const inputRef = useRef<TextInput>(null);
  const scrollViewRef = useRef<ScrollView>(null);

  const { state, sendMessage, resetConversation } = useSamsaraText();
  const { messages, isTyping } = state;

  useEffect(() => {
    const showSubscription = Keyboard.addListener('keyboardDidShow', () => {
      setIsKeyboardVisible(true);
    });
    const hideSubscription = Keyboard.addListener('keyboardDidHide', () => {
      setIsKeyboardVisible(false);
    });

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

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

  const handleSend = async () => {
    if (message.trim()) {
      const messageText = message.trim();
      setMessage('');
      setInputHeight(48);
      onSendMessage?.(messageText);
      await sendMessage(messageText);
    }
  };

  const handleContinue = () => {
    onMessageTap?.();
  };

  const handleClose = () => {
    resetConversation();
    onClose?.();
  };

  const canSend = message.trim().length > 0 && !isTyping;

  // Calculate dynamic input height (min 48, max 120)
  const handleContentSizeChange = (event: { nativeEvent: { contentSize: { height: number } } }) => {
    const newHeight = Math.min(Math.max(48, event.nativeEvent.contentSize.height + 16), 120);
    setInputHeight(newHeight);
  };

  const hasMessages = messages.length > 0;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.product.black }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={0}
    >
      <StatusBar barStyle="light-content" backgroundColor={colors.product.black} />

      {/* Background */}
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 0,
          backgroundColor: colors.product.black,
        }}
      />

      {/* Header */}
      <SafeAreaView style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 }}>
        <Row justify="space-between" align="center" px="default" pt="default">
          <IconButton
            icon={<XMarkIcon />}
            variant="ghost"
            size="medium"
            onPress={handleClose}
            accessibilityLabel="Close"
          />
          <IconButton
            icon={<LifebuoyIcon color={colors.text.tertiary} />}
            variant="ghost"
            size="medium"
            onPress={onHelp}
            accessibilityLabel="Help"
          />
        </Row>

        {/* Title */}
        <Center pt="default">
          <Typography variant="body-lg-semibold" style={{ color: 'rgba(246, 243, 240, 0.87)' }}>
            Samsara
          </Typography>
        </Center>
      </SafeAreaView>

      {hasMessages ? (
        // Conversation View
        <Flex flex={1} style={{ zIndex: 1 }}>
          <ScrollView
            ref={scrollViewRef}
            contentContainerStyle={{
              flexGrow: 1,
              paddingTop: 120,
              paddingHorizontal: spacing.default,
              paddingBottom: spacing.default,
            }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Messages */}
            {messages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} />
            ))}

            {/* Typing indicator */}
            {isTyping && (
              <Flex align="flex-start" mb="md">
                <Box
                  bg="rgba(163, 141, 242, 0.2)"
                  borderRadius={radius.card}
                  px="lg"
                  py="md"
                  style={{
                    borderTopLeftRadius: 4,
                  }}
                >
                  <Flex direction="row" align="center" gap="sm">
                    <ActivityIndicator size="small" color={colors.accent.purple} />
                    <Typography
                      variant="body-small"
                      style={{
                        color: colors.accent.purple,
                        fontStyle: 'italic',
                      }}
                    >
                      Samsara is thinking...
                    </Typography>
                  </Flex>
                </Box>
              </Flex>
            )}

            {/* Continue button - shows after conversation has started */}
            {messages.length >= 2 && !isTyping && onMessageTap && (
              <Flex align="center" mt="lg" mb="md">
                <Button
                  label="Continue"
                  variant="filled"
                  onPress={handleContinue}
                />
              </Flex>
            )}
          </ScrollView>

          {/* Input Field - Always visible in conversation mode */}
          <Flex px="default" pb="sm" pt="sm" style={{ zIndex: 1 }}>
            <Pressable
              style={{
                flexDirection: 'row',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
                backgroundColor: 'rgba(246, 243, 240, 0.6)',
                borderRadius: 28,
                paddingLeft: 24,
                paddingRight: 8,
                paddingVertical: 8,
                width: '100%',
                maxHeight: 136,
                minHeight: inputHeight,
              }}
              onPress={handleInputPress}
            >
              <TextInput
                ref={inputRef}
                style={{
                  flex: 1,
                  fontFamily: 'Rubik-Regular',
                  fontSize: 18,
                  lineHeight: 25.2,
                  color: colors.neutralDark[100],
                  paddingVertical: 8,
                  minHeight: inputHeight - 16,
                }}
                placeholder="Type your message..."
                placeholderTextColor={colors.neutralDark[300]}
                value={message}
                onChangeText={setMessage}
                onSubmitEditing={handleSend}
                blurOnSubmit={false}
                multiline={true}
                textAlignVertical="center"
                onContentSizeChange={handleContentSizeChange}
                editable={!isTyping}
              />
              <TouchableOpacity
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 999,
                  backgroundColor: colors.product.white,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: canSend ? 1 : 0.4,
                }}
                onPress={handleSend}
                disabled={!canSend}
                activeOpacity={0.8}
              >
                {isTyping ? (
                  <ActivityIndicator size="small" color={colors.product.black} />
                ) : (
                  <PaperAirplaneIcon size={24} color={colors.product.black} />
                )}
              </TouchableOpacity>
            </Pressable>
          </Flex>

          {/* Home Indicator */}
          {!isKeyboardVisible && <HomeIndicator />}
        </Flex>
      ) : (
        // Initial Input View (with Orb)
        <>
          {/* Orb Container - shrinks when keyboard shows */}
          <Center
            flex={isKeyboardVisible ? 0.5 : 1}
            px="default"
            pt={isKeyboardVisible ? 80 : 115}
            style={{ zIndex: 1 }}
          >
            <SamsaraOrb variant="static" size="lg" />
          </Center>

          {/* CTAs */}
          <Flex align="center" px="default" pt="default" pb="sm" gap="sm" style={{ zIndex: 1 }}>
            {/* Input Field */}
            <Pressable
              style={{
                flexDirection: 'row',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
                backgroundColor: 'rgba(246, 243, 240, 0.6)',
                borderRadius: 28,
                paddingLeft: 24,
                paddingRight: 8,
                paddingVertical: 8,
                width: '100%',
                maxHeight: 136,
                minHeight: inputHeight,
              }}
              onPress={handleInputPress}
            >
              <TextInput
                ref={inputRef}
                style={{
                  flex: 1,
                  fontFamily: 'Rubik-Regular',
                  fontSize: 18,
                  lineHeight: 25.2,
                  color: colors.neutralDark[100],
                  paddingVertical: 8,
                  minHeight: inputHeight - 16,
                }}
                placeholder="Type your message here..."
                placeholderTextColor={colors.neutralDark[300]}
                value={message}
                onChangeText={setMessage}
                onSubmitEditing={handleSend}
                blurOnSubmit={false}
                multiline={true}
                textAlignVertical="center"
                onContentSizeChange={handleContentSizeChange}
              />
              <TouchableOpacity
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 999,
                  backgroundColor: colors.product.white,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: canSend ? 1 : 0.4,
                }}
                onPress={handleSend}
                disabled={!canSend}
                activeOpacity={0.8}
              >
                <PaperAirplaneIcon size={24} color={colors.product.black} />
              </TouchableOpacity>
            </Pressable>

            {/* Can't Type Button */}
            {!isKeyboardVisible && (
              <Button
                label="I can't type now"
                variant="ghost"
                onPress={onCantType}
                fullWidth
              />
            )}
          </Flex>

          {/* Home Indicator */}
          {!isKeyboardVisible && <HomeIndicator />}
        </>
      )}
    </KeyboardAvoidingView>
  );
};

export default SamsaraTextInput;
