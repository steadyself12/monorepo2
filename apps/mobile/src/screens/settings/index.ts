/**
 * Settings Flow - Screen Exports
 *
 * All settings-related screens for the steadyself app
 */

// Main Settings
export { SettingsMain } from "./SettingsMain";
export type { SettingsMainProps } from "./SettingsMain";

// Account Management - OAuth (Google/Apple sign-in)
export { ManageAccountOAuth } from "./ManageAccountOAuth";
export type {
  ManageAccountOAuthProps,
  SignInMethod,
} from "./ManageAccountOAuth";

// Account Management - Email sign-in
export { ManageAccountEmail } from "./ManageAccountEmail";
export type { ManageAccountEmailProps } from "./ManageAccountEmail";

// Edit Profile Name
export { EditProfileName } from "./EditProfileName";
export type { EditProfileNameProps } from "./EditProfileName";

// Change Password (Email users only)
export { ChangePassword } from "./ChangePassword";
export type { ChangePasswordProps } from "./ChangePassword";

// Forgot Password
export { ForgotPassword } from "./ForgotPassword";
export type { ForgotPasswordProps } from "./ForgotPassword";

// Notifications Settings
export { NotificationsSettings } from "./NotificationsSettings";
export type { NotificationsSettingsProps } from "./NotificationsSettings";
export type { NotificationPreferences } from "../../services/notifications";

// Mental Health Hotlines (also accessible from Samsara flow)
export { MentalHealthHotlines } from "./MentalHealthHotlines";
export type {
  MentalHealthHotlinesProps,
  Hotline,
} from "./MentalHealthHotlines";

// FAQ with collapsible accordion
export { FAQ } from "./FAQ";
export type { FAQProps, FAQItem } from "./FAQ";

// Note from Founders
export { FoundersNote } from "./FoundersNote";
export type { FoundersNoteProps } from "./FoundersNote";
