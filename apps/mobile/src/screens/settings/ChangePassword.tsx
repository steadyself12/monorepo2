/**
 * Settings - Change Password
 *
 * Screen for changing user's password (email sign-in users only)
 * Based on Figma design: node 92-1668
 */
import React, { useState } from 'react';
import { TextInput, KeyboardAvoidingView, Platform, TouchableOpacity, View, ScrollView } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import {
  Screen,
  HomeIndicator,
  Row,
  Flex,
  Box,
  Typography,
  colors,
  spacing,
  ArrowLeftIcon,
} from '../../primitives';
import { IconButton } from '../../components/IconButton';
import { Button } from '../../components/Button';

// ============================================
// TYPES
// ============================================
export interface ChangePasswordProps {
  /** Called when back button is pressed */
  onBack?: () => void;
  /** Called when change password is pressed with current and new password */
  onChangePassword?: (currentPassword: string, newPassword: string) => void;
  /** Called when forgot password is pressed */
  onForgotPassword?: () => void;
}

// ============================================
// EYE ICON COMPONENT
// ============================================
const EyeIcon: React.FC<{ size?: number; color?: string; closed?: boolean }> = ({
  size = 24,
  color = colors.neutralDark[400],
  closed = false,
}) => (
  <View style={{ width: size, height: size }}>
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {closed ? (
        <>
          <Path
            d="M3 3L21 21"
            stroke={color}
            strokeWidth={1.5}
            strokeLinecap="round"
          />
          <Path
            d="M10.584 10.587C10.2087 10.962 9.99778 11.4708 9.99756 12.0013C9.99734 12.5318 10.2078 13.0408 10.5828 13.4161C10.9578 13.7914 11.4666 14.0023 11.9971 14.0025C12.5276 14.0028 13.0366 13.7923 13.412 13.4173"
            stroke={color}
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M9.363 5.365C10.2204 5.11972 11.1082 4.99684 12 5C16 5 19.333 7.333 22 12C21.222 13.361 20.388 14.524 19.497 15.488M17.357 17.349C15.726 18.449 13.942 19 12 19C8 19 4.667 16.667 2 12C3.369 9.605 4.913 7.825 6.632 6.659"
            stroke={color}
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <>
          <Path
            d="M12 5C16 5 19.333 7.333 22 12C19.333 16.667 16 19 12 19C8 19 4.667 16.667 2 12C4.667 7.333 8 5 12 5Z"
            stroke={color}
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M12 15C13.6569 15 15 13.6569 15 12C15 10.3431 13.6569 9 12 9C10.3431 9 9 10.3431 9 12C9 13.6569 10.3431 15 12 15Z"
            stroke={color}
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </Svg>
  </View>
);

// ============================================
// PASSWORD INPUT COMPONENT
// ============================================
interface PasswordInputProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
}

const PasswordInput: React.FC<PasswordInputProps> = ({
  label,
  value,
  onChangeText,
  placeholder = '● ● ● ● ● ● ● ●',
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <Box>
      <Typography variant="body-default" style={{ marginBottom: spacing.xs }}>
        {label}
      </Typography>
      <Box
        borderRadius={16}
        borderWidth={2}
        borderColor={isFocused ? colors.text.primary : colors.neutralDark[400]}
        p="md"
      >
        <Row align="center" justify="space-between">
          <TextInput
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor={colors.neutralDark[400]}
            secureTextEntry={!showPassword}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            style={{
              flex: 1,
              fontFamily: 'Rubik-Regular',
              fontSize: 16,
              color: colors.text.primary,
              padding: 0,
            }}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TouchableOpacity
            onPress={() => setShowPassword(!showPassword)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <EyeIcon closed={!showPassword} />
          </TouchableOpacity>
        </Row>
      </Box>
    </Box>
  );
};

// ============================================
// CHANGE PASSWORD SCREEN
// ============================================
export const ChangePassword: React.FC<ChangePasswordProps> = ({
  onBack,
  onChangePassword,
  onForgotPassword,
}) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Validation
  const isValid =
    currentPassword.length > 0 &&
    newPassword.length >= 8 &&
    newPassword === confirmPassword;

  const handleChangePassword = () => {
    if (isValid) {
      onChangePassword?.(currentPassword, newPassword);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        {/* Header */}
        <Row
          align="center"
          justify="space-between"
          px="default"
          py="xxs"
        >
          <IconButton
            icon={<ArrowLeftIcon />}
            variant="ghost"
            size="medium"
            onPress={onBack}
            accessibilityLabel="Go back"
          />
          <Typography variant="body-lg-semibold" color="secondary">
            Change password
          </Typography>
          <Box width={48} height={48} />
        </Row>

        {/* Content */}
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: spacing.default, paddingTop: spacing.xl }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Flex gap={32}>
            {/* Current Password */}
            <PasswordInput
              label="Current password"
              value={currentPassword}
              onChangeText={setCurrentPassword}
            />

            {/* New Password */}
            <PasswordInput
              label="New password"
              value={newPassword}
              onChangeText={setNewPassword}
            />

            {/* Confirm New Password */}
            <PasswordInput
              label="Confirm new password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />
          </Flex>
        </ScrollView>

        {/* Change Password Button */}
        <Box px="default" pt="default">
          <Button
            label="Change password"
            variant="filled"
            onPress={handleChangePassword}
            disabled={!isValid}
            fullWidth
          />
        </Box>

        <HomeIndicator />
      </KeyboardAvoidingView>
    </Screen>
  );
};

export default ChangePassword;
