/**
 * Services Barrel Export
 *
 * Architecture:
 * - Auth: Direct Supabase SDK (supabase.auth.*)
 * - Profile creation: Database trigger (automatic on signup)
 * - Business logic: RPC functions (supabase.rpc)
 * - Simple reads: Direct SDK (supabase.from().select())
 * - AI/Admin: Edge Functions
 */

// Core utilities
export * from "./core";

// Error types
export * from "./types";

// API client (thin wrapper for RPC + SDK calls)
export * from "./api";

// Auth service (uses direct Supabase Auth SDK)
export * from "./auth";

// React hooks
export * from "./hooks";

// Samsara AI services (existing)
export { samsaraTextService } from "./samsara/samsaraTextService";
export { useSamsaraText } from "./samsara/useSamsaraText";
export type {
  SamsaraMessage,
  SamsaraTextState,
  SamsaraVoiceState,
} from "./samsara/types";

// Notifications service
export * from "./notifications";
export { useNotifications } from "./notifications/useNotifications";
export type {
  NotificationPreferences,
  NotificationType,
} from "./notifications/notificationService";
