/**
 * Settings - Manage Account (Email)
 *
 * Account management screen for users signed in via email
 * Based on Figma design: node 92-1645
 */
import React from "react";
import { TouchableOpacity, ScrollView, ActivityIndicator } from "react-native";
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
} from "../../primitives";
import { IconButton } from "../../components/IconButton";

// ============================================
// TYPES
// ============================================
export interface ManageAccountEmailProps {
  /** User's full name */
  fullName?: string;
  /** User's email */
  email?: string;
  /** Called when back button is pressed */
  onBack?: () => void;
  /** Called when edit name is pressed */
  onEditName?: () => void;
  /** Called when change password is pressed */
  onChangePassword?: () => void;
  /** Called when delete account is pressed */
  onDeleteAccount?: () => void;
  /** Whether password change request is in progress */
  isChangingPassword?: boolean;
  /** Whether user signed in with OAuth (Google/Apple) - hides password option */
  isOAuthUser?: boolean;
}

// ============================================
// INFO ROW COMPONENT
// ============================================
interface InfoRowProps {
  label: string;
  value?: string;
  onPress?: () => void;
  showChevron?: boolean;
  isLoading?: boolean;
}

const InfoRow: React.FC<InfoRowProps> = ({
  label,
  value,
  onPress,
  showChevron,
  isLoading,
}) => {
  const content = (
    <Row
      align="center"
      justify="space-between"
      py="sm"
      style={{ width: "100%" }}
    >
      <Flex>
        <Typography variant="body-semibold">{label}</Typography>
        {value && (
          <Typography variant="body-small" color="secondary">
            {value}
          </Typography>
        )}
      </Flex>
      {isLoading ? (
        <ActivityIndicator
          size="small"
          color={colors.text.primary}
          style={{ marginRight: 12 }}
        />
      ) : showChevron ? (
        <Box style={{ padding: 12 }}>
          <ChevronRightIcon size={24} color={colors.text.primary} />
        </Box>
      ) : null}
    </Row>
  );

  if (onPress && showChevron && !isLoading) {
    return (
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.7}
        style={{ width: "100%" }}
      >
        {content}
      </TouchableOpacity>
    );
  }

  return content;
};

// ============================================
// MANAGE ACCOUNT EMAIL SCREEN
// ============================================
export const ManageAccountEmail: React.FC<ManageAccountEmailProps> = ({
  fullName = "User",
  email = "user@example.com",
  onBack,
  onEditName,
  onChangePassword,
  onDeleteAccount,
  isChangingPassword = false,
  isOAuthUser = false,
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

            {/* Change Password - Only show for email sign-in users */}
            {!isOAuthUser && (
              <InfoRow
                label="Change password"
                onPress={onChangePassword}
                showChevron
                isLoading={isChangingPassword}
              />
            )}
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
            alignItems: "center",
            justifyContent: "center",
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

export default ManageAccountEmail;
