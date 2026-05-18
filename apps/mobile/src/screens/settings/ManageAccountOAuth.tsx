/**
 * Settings - Manage Account (OAuth)
 *
 * Account management screen for users signed in via Google/Apple
 * Based on Figma design: node 92-1619
 */
import React from 'react';
import { TouchableOpacity, View, ScrollView } from 'react-native';
import Svg, { Path, Rect, Circle } from 'react-native-svg';
import {
  Screen,
  HomeIndicator,
  Row,
  Flex,
  Box,
  Typography,
  colors,
  ArrowLeftIcon,
  ChevronRightIcon,
} from '../../primitives';
import { IconButton } from '../../components/IconButton';

// ============================================
// TYPES
// ============================================
export type SignInMethod = 'google' | 'apple';

export interface ManageAccountOAuthProps {
  /** User's full name */
  fullName?: string;
  /** User's email */
  email?: string;
  /** Sign-in method used */
  signInMethod?: SignInMethod;
  /** Called when back button is pressed */
  onBack?: () => void;
  /** Called when edit name is pressed */
  onEditName?: () => void;
  /** Called when delete account is pressed */
  onDeleteAccount?: () => void;
}

// ============================================
// GOOGLE ICON COMPONENT
// ============================================
const GoogleIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <View style={{ width: size, height: size }}>
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <Path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <Path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <Path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </Svg>
  </View>
);

// ============================================
// APPLE ICON COMPONENT
// ============================================
const AppleIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 24,
  color = colors.text.primary,
}) => (
  <View style={{ width: size, height: size }}>
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"
        fill={color}
      />
    </Svg>
  </View>
);

// ============================================
// INFO ROW COMPONENT
// ============================================
interface InfoRowProps {
  label: string;
  value: string;
  onPress?: () => void;
  showChevron?: boolean;
}

const InfoRow: React.FC<InfoRowProps> = ({ label, value, onPress, showChevron }) => {
  const content = (
    <Row align="center" justify="space-between" py="sm" style={{ width: '100%' }}>
      <Flex>
        <Typography variant="body-semibold">{label}</Typography>
        <Typography variant="body-small" color="secondary">
          {value}
        </Typography>
      </Flex>
      {showChevron && (
        <IconButton
          icon={<ChevronRightIcon size={24} color={colors.text.primary} />}
          variant="ghost"
          size="medium"
          onPress={onPress}
          accessibilityLabel={`Edit ${label}`}
        />
      )}
    </Row>
  );

  if (onPress && showChevron) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.7} style={{ width: '100%' }}>
        {content}
      </TouchableOpacity>
    );
  }

  return content;
};

// ============================================
// SIGN-IN METHOD ROW COMPONENT
// ============================================
interface SignInMethodRowProps {
  method: SignInMethod;
}

const SignInMethodRow: React.FC<SignInMethodRowProps> = ({ method }) => {
  return (
    <Box py="sm">
      <Typography variant="body-semibold" style={{ marginBottom: 12 }}>
        Sign-in method
      </Typography>
      <Row align="center" gap={4}>
        {method === 'google' ? <GoogleIcon size={24} /> : <AppleIcon size={24} />}
        <Typography variant="body-default">
          {method === 'google' ? 'Google' : 'Apple'}
        </Typography>
      </Row>
    </Box>
  );
};

// ============================================
// MANAGE ACCOUNT OAUTH SCREEN
// ============================================
export const ManageAccountOAuth: React.FC<ManageAccountOAuthProps> = ({
  fullName = 'User',
  email = 'user@example.com',
  signInMethod = 'google',
  onBack,
  onEditName,
  onDeleteAccount,
}) => {
  return (
    <Screen>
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
          Manage account
        </Typography>
        <Box width={48} height={48} />
      </Row>

      {/* Content */}
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        <Box px="default" pt="xl" pb="lg" style={{ flex: 1 }}>
          {/* Profile Section */}
          <Flex gap={20}>
            {/* Full Name - Editable */}
            <InfoRow
              label="Full name"
              value={fullName}
              onPress={onEditName}
              showChevron
            />

            {/* Email - Display only */}
            <InfoRow label="Email" value={email} />

            {/* Sign-in Method */}
            <SignInMethodRow method={signInMethod} />
          </Flex>
        </Box>
      </ScrollView>

      {/* Delete Account Button */}
      <Box px="default" py="lg">
        <TouchableOpacity
          onPress={onDeleteAccount}
          activeOpacity={0.7}
          style={{
            paddingVertical: 18,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Typography
            variant="body-semibold"
            style={{ color: colors.semantic.errorBright }}
          >
            Delete account
          </Typography>
        </TouchableOpacity>
      </Box>

      <HomeIndicator />
    </Screen>
  );
};

export default ManageAccountOAuth;
