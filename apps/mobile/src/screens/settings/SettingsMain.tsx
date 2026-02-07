/**
 * Settings - Main Screen
 *
 * Main settings hub with user profile and navigation options
 * Based on Figma design: node 92-1165
 */
import React from 'react';
import { TouchableOpacity, View, ScrollView } from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Ellipse } from 'react-native-svg';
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
  ArrowLeftIcon,
  ChevronRightIcon,
  BellIcon,
  LockClosedIcon,
  QuestionMarkCircleIcon,
  ChatBubbleLeftIcon,
  LifebuoyIcon,
} from '../../primitives';
import { IconButton } from '../../components/IconButton';
import { Button } from '../../components/Button';

// ============================================
// TYPES
// ============================================
export interface SettingsMainProps {
  /** User's full name */
  userName?: string;
  /** User's email */
  userEmail?: string;
  /** Called when back button is pressed */
  onBack?: () => void;
  /** Called when manage account is pressed */
  onManageAccount?: () => void;
  /** Called when notifications is pressed */
  onNotifications?: () => void;
  /** Called when manage subscription is pressed */
  onManageSubscription?: () => void;
  /** Called when mental health hotlines is pressed */
  onMentalHealthHotlines?: () => void;
  /** Called when FAQ is pressed */
  onFAQ?: () => void;
  /** Called when send feedback is pressed */
  onSendFeedback?: () => void;
  /** Called when note from founders is pressed */
  onFoundersNote?: () => void;
  /** Called when logout is pressed */
  onLogout?: () => void;
}

// ============================================
// USER ICON COMPONENT
// ============================================
const UserIcon: React.FC<{ color?: string; size?: number }> = ({
  color = colors.text.primary,
  size = 24
}) => (
  <View style={{ width: size, height: size }}>
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Ellipse cx="12" cy="7" rx="4" ry="4" stroke={color} strokeWidth="1.5" fill="none" />
        <Ellipse cx="12" cy="21" rx="8" ry="4" stroke={color} strokeWidth="1.5" fill="none" />
      </Svg>
    </Svg>
  </View>
);

// ============================================
// CREDIT CARD ICON COMPONENT
// ============================================
const CreditCardIcon: React.FC<{ color?: string; size?: number }> = ({
  color = colors.text.primary,
  size = 24
}) => (
  <View style={{ width: size, height: size }}>
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Ellipse cx="12" cy="12" rx="10" ry="6" stroke={color} strokeWidth="1.5" fill="none" />
          </Svg>
        </Svg>
      </Svg>
    </Svg>
  </View>
);

// ============================================
// GLOBE ICON COMPONENT
// ============================================
const GlobeIcon: React.FC<{ color?: string; size?: number }> = ({
  color = colors.text.primary,
  size = 24
}) => (
  <View style={{ width: size, height: size }}>
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Ellipse cx="12" cy="12" rx="10" ry="10" stroke={color} strokeWidth="1.5" fill="none" />
      <Ellipse cx="12" cy="12" rx="4" ry="10" stroke={color} strokeWidth="1.5" fill="none" />
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Ellipse cx="12" cy="6" rx="8" ry="0" stroke={color} strokeWidth="1.5" fill="none" />
        <Ellipse cx="12" cy="18" rx="8" ry="0" stroke={color} strokeWidth="1.5" fill="none" />
      </Svg>
    </Svg>
  </View>
);

// ============================================
// EXTERNAL LINK ICON COMPONENT
// ============================================
const ExternalLinkIcon: React.FC<{ color?: string; size?: number }> = ({
  color = colors.text.primary,
  size = 24
}) => (
  <View style={{ width: size, height: size }}>
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Svg width={size} height={size} viewBox="0 0 24 24" stroke={color} strokeWidth="1.5">
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Ellipse cx="7" cy="17" rx="0" ry="0" stroke={color} strokeWidth="1.5" fill="none" />
          </Svg>
        </Svg>
      </Svg>
    </Svg>
  </View>
);

// ============================================
// HEART ICON COMPONENT
// ============================================
const HeartIcon: React.FC<{ color?: string; size?: number }> = ({
  color = colors.text.primary,
  size = 24
}) => (
  <View style={{ width: size, height: size }}>
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Svg width={size} height={size} viewBox="0 0 24 24" stroke={color} strokeWidth="1.5" fill="none">
          <Ellipse cx="12" cy="14" rx="8" ry="6" stroke={color} fill="none" />
        </Svg>
      </Svg>
    </Svg>
  </View>
);

// ============================================
// PROFILE CARD COMPONENT
// ============================================
interface ProfileCardProps {
  userName: string;
  userEmail: string;
}

const ProfileCard: React.FC<ProfileCardProps> = ({ userName, userEmail }) => {
  return (
    <Box
      bg={colors.tints.purple08}
      borderRadius={radius.card}
      p="default"
      style={{ overflow: 'hidden' }}
    >
      {/* Purple gradient decoration */}
      <View
        style={{
          position: 'absolute',
          top: -50,
          left: -50,
          width: 200,
          height: 200,
        }}
      >
        <Svg width="100%" height="100%" viewBox="0 0 200 200">
          <Defs>
            <RadialGradient id="profileGradient" cx="50%" cy="50%" rx="50%" ry="50%">
              <Stop offset="0%" stopColor={colors.accent.purple} stopOpacity="0.3" />
              <Stop offset="100%" stopColor={colors.accent.purple} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Ellipse cx="100" cy="100" rx="100" ry="100" fill="url(#profileGradient)" />
        </Svg>
      </View>

      <Row align="center" gap={16}>
        {/* Avatar */}
        <Box
          width={56}
          height={56}
          borderRadius={28}
          borderWidth={2}
          borderColor={colors.accent.purple}
          style={{ alignItems: 'center', justifyContent: 'center' }}
        >
          <Typography variant="h4" style={{ color: colors.accent.purple }}>
            {userName.charAt(0).toUpperCase()}
          </Typography>
        </Box>

        {/* User Info */}
        <Flex flex={1}>
          <Typography variant="body-semibold">{userName}</Typography>
          <Typography variant="body-small" color="secondary">
            {userEmail}
          </Typography>
        </Flex>
      </Row>
    </Box>
  );
};

// ============================================
// SETTINGS ROW COMPONENT
// ============================================
interface SettingsRowProps {
  icon: React.ReactNode;
  label: string;
  onPress?: () => void;
  isExternal?: boolean;
}

const SettingsRow: React.FC<SettingsRowProps> = ({ icon, label, onPress, isExternal }) => {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
      <Row align="center" py="md">
        <Box width={32} style={{ alignItems: 'center' }}>
          {icon}
        </Box>
        <Flex flex={1} ml="sm">
          <Typography variant="body-default">{label}</Typography>
        </Flex>
        {isExternal ? (
          <Box style={{ transform: [{ rotate: '-45deg' }] }}>
            <ChevronRightIcon size={20} color={colors.text.secondary} />
          </Box>
        ) : (
          <ChevronRightIcon size={20} color={colors.text.secondary} />
        )}
      </Row>
    </TouchableOpacity>
  );
};

// ============================================
// SETTINGS MAIN SCREEN
// ============================================
export const SettingsMain: React.FC<SettingsMainProps> = ({
  userName = 'User',
  userEmail = 'user@example.com',
  onBack,
  onManageAccount,
  onNotifications,
  onManageSubscription,
  onMentalHealthHotlines,
  onFAQ,
  onSendFeedback,
  onFoundersNote,
  onLogout,
}) => {
  return (
    <Screen>
      {/* Header with Back Button */}
      <Row align="center" px="default" py="xxs">
        <IconButton
          icon={<ArrowLeftIcon />}
          variant="ghost"
          size="medium"
          onPress={onBack}
          accessibilityLabel="Go back"
        />
      </Row>

      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        {/* Profile Card */}
        <Box px="default" py="md">
          <ProfileCard userName={userName} userEmail={userEmail} />
        </Box>

        {/* Account Settings */}
        <Box px="default">
          <SettingsRow
            icon={<UserIcon color={colors.text.primary} />}
            label="Manage account"
            onPress={onManageAccount}
          />
          <SettingsRow
            icon={<BellIcon size={24} color={colors.text.primary} />}
            label="Notifications"
            onPress={onNotifications}
          />
          <SettingsRow
            icon={<CreditCardIcon color={colors.text.primary} />}
            label="Manage subscription"
            onPress={onManageSubscription}
          />
        </Box>

        {/* Resources Section */}
        <Box px="default" pt="lg">
          <Typography variant="body-semibold" color="secondary" style={{ marginBottom: spacing.sm }}>
            Resources
          </Typography>
          <SettingsRow
            icon={<GlobeIcon color={colors.text.primary} />}
            label="Mental health hotlines"
            onPress={onMentalHealthHotlines}
          />
          <SettingsRow
            icon={<QuestionMarkCircleIcon size={24} color={colors.text.primary} />}
            label="Frequently asked questions"
            onPress={onFAQ}
          />
          <SettingsRow
            icon={<ChatBubbleLeftIcon size={24} color={colors.text.primary} />}
            label="Send feedback"
            onPress={onSendFeedback}
            isExternal
          />
        </Box>

        {/* From the Founders Section */}
        <Box px="default" pt="lg">
          <Typography variant="body-semibold" color="secondary" style={{ marginBottom: spacing.sm }}>
            From the founders
          </Typography>
          <SettingsRow
            icon={<HeartIcon color={colors.text.primary} />}
            label="Maktub (It is written)"
            onPress={onFoundersNote}
          />
        </Box>

        {/* Logout Button */}
        <Box px="default" py="xl" mb="xxl">
          <Button
            label="Log out"
            variant="outlined"
            onPress={onLogout}
            fullWidth
          />
        </Box>
      </ScrollView>

      <HomeIndicator />
    </Screen>
  );
};

export default SettingsMain;
