/**
 * Settings - Main Screen
 *
 * Main settings hub with user profile and navigation options
 * Based on Figma design: node 92-1165
 */
import React from "react";
import { TouchableOpacity, View, ScrollView, Linking } from "react-native";
import { track } from "../../../lib/amplitude";
import Svg, { Defs, RadialGradient, Stop, Ellipse } from "react-native-svg"; // Used by ProfileCard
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
  QuestionMarkCircleIcon,
  UserIcon,
  CreditCardIcon,
  GlobeAltIcon,
  EnvelopeIcon,
  ShieldCheckIcon,
  DocumentTextIcon,
  ExternalLinkIcon,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import { Button } from "../../components/Button";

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
  /** Called when note from founders is pressed */
  onFoundersNote?: () => void;
  /** Called when logout is pressed */
  onLogout?: () => void;
}

// ============================================
// PROFILE CARD COMPONENT
// ============================================
interface ProfileCardProps {
  userName: string;
  userEmail: string;
}

// ============================================
// FEEDBACK CARD COMPONENT
// ============================================
const FeedbackCard: React.FC = () => {
  const handleFeedback = () => {
    track("mobile_give_feedback_clicked");
    Linking.openURL("mailto:hello@steadyself.ai?subject=steadyself%20Feedback");
  };

  return (
    <Box
      borderRadius={radius.card}
      p="default"
      style={{
        borderWidth: 1,
        borderColor: "rgba(246, 243, 240, 0.6)",
        overflow: "hidden",
      }}
    >
      <Flex gap="md">
        {/* Text Content */}
        <Flex gap="xs">
          <Typography variant="h4" color="primary">
            Help shape steadyself
          </Typography>
          <Typography variant="body-small" color="primary">
            We're in early beta. If something feels off or missing, your
            feedback helps us improve.
          </Typography>
        </Flex>

        {/* Give Feedback Button */}
        <TouchableOpacity
          onPress={handleFeedback}
          activeOpacity={0.8}
          style={{
            backgroundColor: colors.product.white,
            paddingVertical: 8,
            paddingHorizontal: 18,
            borderRadius: 999,
            alignSelf: "flex-start",
          }}
        >
          <Typography
            variant="body-semibold"
            style={{ color: colors.product.black }}
          >
            Give feedback
          </Typography>
        </TouchableOpacity>
      </Flex>
    </Box>
  );
};

// ============================================
// PROFILE CARD COMPONENT
// ============================================
const ProfileCard: React.FC<ProfileCardProps> = ({ userName, userEmail }) => {
  // Get initial: prefer name if it's a real name, otherwise use email's first letter
  const getInitial = () => {
    const isDefaultName = !userName || userName.toLowerCase() === "user";
    if (isDefaultName && userEmail) {
      return userEmail.charAt(0).toUpperCase();
    }
    return userName.charAt(0).toUpperCase();
  };

  // Truncate long emails to prevent wrapping
  const truncateEmail = (email: string, maxLength: number = 28): string => {
    if (email.length <= maxLength) return email;

    const atIndex = email.indexOf("@");
    if (atIndex === -1) return email.slice(0, maxLength - 1) + "…";

    const localPart = email.slice(0, atIndex);
    const domainPart = email.slice(atIndex + 1);

    // Calculate how much we need to truncate
    const availableForDomain = maxLength - localPart.length - 2; // -2 for @ and …

    if (availableForDomain >= 4) {
      // Truncate domain: user@gmai…
      return `${localPart}@${domainPart.slice(0, availableForDomain)}…`;
    } else {
      // Domain too short, truncate local part too
      const halfLength = Math.floor((maxLength - 3) / 2); // -3 for @, …, and buffer
      return `${localPart.slice(0, halfLength)}…@${domainPart.slice(0, halfLength)}…`;
    }
  };

  return (
    <Box
      bg={colors.tints.purple08}
      borderRadius={radius.card}
      p="default"
      style={{ overflow: "hidden" }}
    >
      {/* Purple gradient decoration - right side, fading to left */}
      <View
        style={{
          position: "absolute",
          top: -100,
          right: -150,
          width: 400,
          height: 400,
        }}
      >
        <Svg width="400" height="400" viewBox="0 0 400 400">
          <Defs>
            <RadialGradient
              id="profileGradientRight"
              cx="50%"
              cy="50%"
              rx="50%"
              ry="50%"
            >
              <Stop
                offset="0%"
                stopColor={colors.accent.purple}
                stopOpacity="0.35"
              />
              <Stop
                offset="25%"
                stopColor={colors.accent.purple}
                stopOpacity="0.25"
              />
              <Stop
                offset="50%"
                stopColor={colors.accent.purple}
                stopOpacity="0.15"
              />
              <Stop
                offset="75%"
                stopColor={colors.accent.purple}
                stopOpacity="0.06"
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
            cy="200"
            rx="200"
            ry="200"
            fill="url(#profileGradientRight)"
          />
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
          style={{ alignItems: "center", justifyContent: "center" }}
        >
          <Typography variant="h4" style={{ color: colors.accent.purple }}>
            {getInitial()}
          </Typography>
        </Box>

        {/* User Info */}
        <Flex flex={1}>
          <Typography variant="body-semibold">{userName}</Typography>
          <Typography variant="body-small" color="secondary" numberOfLines={1}>
            {truncateEmail(userEmail)}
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

const SettingsRow: React.FC<SettingsRowProps> = ({
  icon,
  label,
  onPress,
  isExternal,
}) => {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
      <Row align="center" py="md">
        <Box width={32} style={{ alignItems: "center" }}>
          {icon}
        </Box>
        <Flex flex={1} ml="sm">
          <Typography variant="body-default">{label}</Typography>
        </Flex>
        {isExternal ? (
          <ExternalLinkIcon size={20} color={colors.text.secondary} />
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
  userName = "User",
  userEmail = "user@example.com",
  onBack,
  onManageAccount,
  onNotifications,
  onManageSubscription,
  onMentalHealthHotlines,
  onFAQ,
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

        {/* Feedback Card */}
        <Box px="default" pb="md">
          <FeedbackCard />
        </Box>

        {/* Account Settings */}
        <Box px="default">
          <SettingsRow
            icon={<UserIcon size={24} color={colors.text.primary} />}
            label="Manage account"
            onPress={onManageAccount}
          />
          <SettingsRow
            icon={<BellIcon size={24} color={colors.text.primary} />}
            label="Notifications"
            onPress={onNotifications}
          />
          <SettingsRow
            icon={<CreditCardIcon size={24} color={colors.text.primary} />}
            label="Manage subscription"
            onPress={onManageSubscription}
          />
        </Box>

        {/* Resources Section */}
        <Box px="default" pt="lg">
          <Typography
            variant="body-semibold"
            color="secondary"
            style={{ marginBottom: spacing.sm }}
          >
            Resources
          </Typography>
          <SettingsRow
            icon={<GlobeAltIcon size={24} color={colors.text.primary} />}
            label="Mental health hotlines"
            onPress={onMentalHealthHotlines}
          />
          <SettingsRow
            icon={
              <QuestionMarkCircleIcon size={24} color={colors.text.primary} />
            }
            label="Frequently asked questions"
            onPress={onFAQ}
          />
        </Box>

        {/* From the Founders Section */}
        <Box px="default" pt="lg">
          <Typography
            variant="body-semibold"
            color="secondary"
            style={{ marginBottom: spacing.sm }}
          >
            From the founders
          </Typography>
          <SettingsRow
            icon={<EnvelopeIcon size={24} color={colors.text.primary} />}
            label="Founder's Note"
            onPress={onFoundersNote}
          />
        </Box>

        {/* Legal Section */}
        <Box px="default" pt="lg">
          <Typography
            variant="body-semibold"
            color="secondary"
            style={{ marginBottom: spacing.sm }}
          >
            Legal
          </Typography>
          <SettingsRow
            icon={<ShieldCheckIcon size={24} color={colors.text.primary} />}
            label="Privacy Policy"
            onPress={() => {
              track("mobile_side_menu_item_clicked", { clicked_item: "privacy_policy" });
              Linking.openURL("https://www.steadyself.ai/privacy-policy");
            }}
            isExternal
          />
          <SettingsRow
            icon={<DocumentTextIcon size={24} color={colors.text.primary} />}
            label="Terms of Service"
            onPress={() => {
              track("mobile_side_menu_item_clicked", { clicked_item: "terms_of_service" });
              Linking.openURL("https://www.steadyself.ai/terms-conditions");
            }}
            isExternal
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
