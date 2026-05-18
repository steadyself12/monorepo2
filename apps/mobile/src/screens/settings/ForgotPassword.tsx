/**
 * Settings - Forgot Password
 *
 * Screen for requesting a password reset email
 * Based on Figma design: node 92-1694
 */
import React, { useState } from 'react';
import { TextInput, KeyboardAvoidingView, Platform } from 'react-native';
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
export interface ForgotPasswordProps {
  /** Pre-filled email address */
  email?: string;
  /** Called when back button is pressed */
  onBack?: () => void;
  /** Called when send email is pressed */
  onSendEmail?: (email: string) => void;
}

// ============================================
// EMAIL INPUT COMPONENT
// ============================================
interface EmailInputProps {
  value: string;
  onChangeText: (text: string) => void;
}

const EmailInput: React.FC<EmailInputProps> = ({ value, onChangeText }) => {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <Box>
      <Typography variant="body-semibold" style={{ marginBottom: spacing.xs }}>
        Email
      </Typography>
      <Box
        borderRadius={16}
        borderWidth={2}
        borderColor={isFocused ? colors.text.primary : colors.neutralDark[400]}
        p="md"
        style={{ opacity: value ? 1 : 0.6 }}
      >
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder="Enter your email"
          placeholderTextColor={colors.neutralDark[400]}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          style={{
            fontFamily: 'Rubik-Regular',
            fontSize: 16,
            color: colors.text.primary,
            padding: 0,
          }}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
        />
      </Box>
    </Box>
  );
};

// ============================================
// FORGOT PASSWORD SCREEN
// ============================================
export const ForgotPassword: React.FC<ForgotPasswordProps> = ({
  email: initialEmail = '',
  onBack,
  onSendEmail,
}) => {
  const [email, setEmail] = useState(initialEmail);

  // Basic email validation
  const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const handleSendEmail = () => {
    if (isValidEmail) {
      onSendEmail?.(email);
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
            Forgot password
          </Typography>
          <Box width={48} height={48} />
        </Row>

        {/* Content */}
        <Flex flex={1} px="default" pt="lg">
          <Flex gap={8}>
            {/* Description */}
            <Typography variant="body-default" color="secondary">
              We'll send you a link to reset your password.
            </Typography>

            {/* Email Input */}
            <EmailInput value={email} onChangeText={setEmail} />
          </Flex>
        </Flex>

        {/* Send Email Button */}
        <Box px="default" p="default">
          <Button
            label="Send email"
            variant="filled"
            onPress={handleSendEmail}
            disabled={!isValidEmail}
            fullWidth
          />
        </Box>

        <HomeIndicator />
      </KeyboardAvoidingView>
    </Screen>
  );
};

export default ForgotPassword;
