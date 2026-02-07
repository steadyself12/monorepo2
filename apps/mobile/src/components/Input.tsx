/**
 * SteadySelf Design System - Input
 *
 * Input components for onboarding and in-app use
 * Based on Figma design specifications
 */
import React, { useState, useRef } from 'react';
import {
  TextInput as RNTextInput,
  View,
  StyleSheet,
  ViewStyle,
  TextStyle,
  TouchableOpacity,
  Pressable,
  TextInputProps as RNTextInputProps,
} from 'react-native';
import { colors } from '../primitives/colors';
import { radius } from '../primitives/radius';
import { spacing } from '../primitives/spacing';
import { typography } from '../primitives/Typography';
import { EyeIcon, EyeSlashIcon, PaperAirplaneIcon } from '../primitives';

// ============================================
// INPUT TYPES
// ============================================
export type InputVariant = 'onboarding' | 'inApp';
export type InputState = 'default' | 'active' | 'error';

export interface InputProps extends Omit<RNTextInputProps, 'style'> {
  /** Input variant */
  variant?: InputVariant;
  /** Input state (controlled externally or by focus) */
  state?: InputState;
  /** Error message to display */
  error?: string;
  /** Is this a password field */
  isPassword?: boolean;
  /** Show send button (for in-app chat inputs) */
  showSendButton?: boolean;
  /** Send button press handler */
  onSendPress?: () => void;
  /** Custom container style */
  containerStyle?: ViewStyle;
  /** Custom input style */
  inputStyle?: TextStyle;
  /** Test ID for testing */
  testID?: string;
}

// ============================================
// INPUT COMPONENT
// ============================================
export const Input: React.FC<InputProps> = ({
  variant = 'onboarding',
  state: externalState,
  error,
  isPassword = false,
  showSendButton = false,
  onSendPress,
  containerStyle,
  inputStyle,
  placeholder,
  value,
  onChangeText,
  onFocus,
  onBlur,
  testID,
  ...textInputProps
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const inputRef = useRef<RNTextInput>(null);

  // Determine current state
  const currentState = externalState || (error ? 'error' : isFocused ? 'active' : 'default');

  // Handle focus
  const handleFocus = (e: any) => {
    setIsFocused(true);
    onFocus?.(e);
  };

  // Handle blur
  const handleBlur = (e: any) => {
    setIsFocused(false);
    onBlur?.(e);
  };

  // Get border color based on state
  const getBorderColor = (): string => {
    if (currentState === 'error') {
      return colors.semantic.errorBright;
    }
    if (currentState === 'active') {
      return colors.text.primary;
    }
    return colors.neutralLight[500];
  };

  // Get container styles based on variant
  const getContainerStyle = (): ViewStyle => {
    if (variant === 'onboarding') {
      return {
        minWidth: 332,
        borderWidth: 2,
        borderColor: getBorderColor(),
        borderRadius: radius.md,
        padding: spacing.md,
        backgroundColor: 'transparent',
        opacity: currentState === 'default' ? 0.6 : 1,
      };
    }
    // inApp variant
    return {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.background.input,
      borderRadius: radius.round,
      paddingLeft: spacing.lg,
      paddingRight: spacing.xs,
      paddingVertical: spacing.xs,
    };
  };

  // Get placeholder color based on variant and state
  const getPlaceholderColor = (): string => {
    if (variant === 'onboarding') {
      if (currentState === 'error') {
        return colors.semantic.errorBright;
      }
      if (currentState === 'default') {
        return colors.neutralLight[500];
      }
      return colors.text.primary;
    }
    // inApp variant
    return colors.neutralDark[100];
  };

  // Get text color
  const getTextColor = (): string => {
    if (variant === 'onboarding') {
      if (currentState === 'error') {
        return colors.semantic.errorBright;
      }
      return colors.text.primary;
    }
    return colors.text.black;
  };

  // Render send button for inApp variant
  const renderSendButton = () => {
    if (!showSendButton) return null;

    const hasValue = value && value.length > 0;
    return (
      <TouchableOpacity
        style={[styles.sendButton, !hasValue && styles.sendButtonDisabled]}
        onPress={onSendPress}
        disabled={!hasValue}
        accessibilityLabel="Send message"
        accessibilityRole="button"
      >
        <PaperAirplaneIcon
          size={24}
          color={colors.text.black}
        />
      </TouchableOpacity>
    );
  };

  // Render password toggle button
  const renderPasswordToggle = () => {
    if (!isPassword) return null;

    return (
      <TouchableOpacity
        style={styles.passwordToggle}
        onPress={(e) => {
          e.stopPropagation();
          setIsPasswordVisible(!isPasswordVisible);
        }}
        accessibilityLabel={isPasswordVisible ? 'Hide password' : 'Show password'}
        accessibilityRole="button"
      >
        {isPasswordVisible ? (
          <EyeSlashIcon size={16} color={colors.text.primary} />
        ) : (
          <EyeIcon size={16} color={colors.text.primary} />
        )}
      </TouchableOpacity>
    );
  };

  const handleContainerPress = () => {
    inputRef.current?.focus();
  };

  return (
    <Pressable
      onPress={handleContainerPress}
      style={[getContainerStyle(), containerStyle]}
      testID={testID}
    >
      <View style={variant === 'onboarding' ? styles.onboardingInputWrapper : styles.inAppInputWrapper} pointerEvents="box-none">
        <RNTextInput
          ref={inputRef}
          style={[
            variant === 'onboarding' ? styles.onboardingInput : styles.inAppInput,
            { color: getTextColor() },
            inputStyle,
          ]}
          placeholder={placeholder}
          placeholderTextColor={getPlaceholderColor()}
          value={value}
          onChangeText={onChangeText}
          onFocus={handleFocus}
          onBlur={handleBlur}
          secureTextEntry={isPassword && !isPasswordVisible}
          editable={true}
          accessibilityLabel={placeholder}
          {...textInputProps}
        />
        {variant === 'onboarding' && renderPasswordToggle()}
      </View>
      {variant === 'inApp' && renderSendButton()}
    </Pressable>
  );
};

// ============================================
// ADAPTIVE TEXT INPUT (for in-app multi-line)
// ============================================
export interface AdaptiveInputProps extends Omit<InputProps, 'variant'> {
  /** Maximum height before scroll */
  maxHeight?: number;
}

export const AdaptiveInput: React.FC<AdaptiveInputProps> = ({
  maxHeight = 260,
  containerStyle,
  inputStyle,
  ...props
}) => {
  const [height, setHeight] = useState(64);

  return (
    <View
      style={[
        styles.adaptiveContainer,
        { maxHeight },
        containerStyle,
      ]}
    >
      <RNTextInput
        style={[
          styles.adaptiveInput,
          { height: Math.min(height, maxHeight - 48) },
          inputStyle,
        ]}
        multiline
        onContentSizeChange={(e) => {
          setHeight(e.nativeEvent.contentSize.height);
        }}
        placeholder={props.placeholder || 'Type your message here...'}
        placeholderTextColor={colors.neutralDark[100]}
        {...props}
      />
      <TouchableOpacity
        style={[
          styles.sendButton,
          !props.value && styles.sendButtonDisabled,
        ]}
        onPress={props.onSendPress}
        disabled={!props.value}
        accessibilityLabel="Send message"
        accessibilityRole="button"
      >
        <PaperAirplaneIcon size={24} color={colors.text.black} />
      </TouchableOpacity>
    </View>
  );
};

// ============================================
// JOURNAL INPUT
// ============================================
export interface JournalInputProps extends Omit<AdaptiveInputProps, 'showSendButton'> {
  /** Scroll indicator visible */
  showScrollIndicator?: boolean;
}

export const JournalInput: React.FC<JournalInputProps> = ({
  maxHeight = 260,
  showScrollIndicator = true,
  containerStyle,
  inputStyle,
  placeholder = 'Write the first things that come to mind',
  ...props
}) => {
  const [height, setHeight] = useState(153);

  return (
    <View
      style={[
        styles.journalContainer,
        { maxHeight },
        containerStyle,
      ]}
    >
      <View style={styles.journalInputWrapper}>
        <RNTextInput
          style={[
            styles.journalInput,
            { height: Math.min(height, maxHeight - 64) },
            inputStyle,
          ]}
          multiline
          onContentSizeChange={(e) => {
            setHeight(e.nativeEvent.contentSize.height);
          }}
          placeholder={placeholder}
          placeholderTextColor="rgba(16, 16, 16, 0.38)"
          {...props}
        />
        {showScrollIndicator && height > maxHeight - 64 && (
          <View style={styles.scrollIndicatorContainer}>
            <View style={styles.scrollIndicator} />
          </View>
        )}
      </View>
      <TouchableOpacity
        style={[
          styles.sendButton,
          !props.value && styles.sendButtonDisabled,
        ]}
        onPress={props.onSendPress}
        disabled={!props.value}
        accessibilityLabel="Submit journal entry"
        accessibilityRole="button"
      >
        <PaperAirplaneIcon size={24} color={colors.text.black} />
      </TouchableOpacity>
    </View>
  );
};

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
  // Onboarding Input
  onboardingInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  onboardingInput: {
    flex: 1,
    fontSize: typography.fontSize.base,
    fontFamily: 'Rubik-Regular',
    lineHeight: typography.fontSize.base * 1.5,
    padding: 0,
    textAlignVertical: 'center',
  },
  passwordToggle: {
    padding: spacing.xs,
  },

  // In-App Input
  inAppInputWrapper: {
    flex: 1,
  },
  inAppInput: {
    fontSize: typography.fontSize.lg,
    fontFamily: 'Rubik-Regular',
    lineHeight: typography.fontSize.lg * 1.5,
    padding: 0,
  },

  // Send Button
  sendButton: {
    width: 48,
    height: 48,
    borderRadius: radius.round,
    backgroundColor: colors.product.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.4,
  },

  // Adaptive Input
  adaptiveContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: colors.background.input,
    borderRadius: radius.xl,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  adaptiveInput: {
    flex: 1,
    fontSize: typography.fontSize.lg,
    fontFamily: 'Rubik-Regular',
    lineHeight: typography.fontSize.lg * 1.5,
    color: colors.text.black,
    textAlignVertical: 'top',
  },

  // Journal Input
  journalContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: colors.background.input,
    borderRadius: radius.xl,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  journalInputWrapper: {
    flex: 1,
    flexDirection: 'row',
    gap: spacing.xs,
  },
  journalInput: {
    flex: 1,
    fontSize: typography.fontSize.lg,
    fontFamily: 'Rubik-Regular',
    lineHeight: typography.fontSize.lg * 1.5,
    color: colors.text.black,
    textAlignVertical: 'top',
  },
  scrollIndicatorContainer: {
    width: 8,
    backgroundColor: 'rgba(16, 16, 16, 0.04)',
    borderRadius: 4,
  },
  scrollIndicator: {
    width: 8,
    height: 45,
    backgroundColor: 'rgba(16, 16, 16, 0.6)',
    borderRadius: 4,
  },
});

export default Input;
