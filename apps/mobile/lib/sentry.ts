/**
 * Sentry Crash Reporting Configuration
 *
 * Initializes Sentry for error tracking and crash reporting.
 */
import * as Sentry from "@sentry/react-native";

const SENTRY_DSN =
  "https://52e4ccb81a344189898c1eb6b90f6297@o4511117381533696.ingest.us.sentry.io/4511117394575360";

// Initialize Sentry
export function initSentry(): void {
  Sentry.init({
    dsn: SENTRY_DSN,

    // Adds more context data to events (IP address, cookies, user, etc.)
    sendDefaultPii: true,

    // Disable Sentry Logs (we have our own observability)
    enableLogs: false,

    // Set environment
    environment: __DEV__ ? "development" : "production",

    // Don't send events in development
    enabled: !__DEV__,

    // Ignore common non-actionable errors
    ignoreErrors: ["Network request failed", "Failed to fetch", "AbortError"],
  });
}

// Re-export Sentry utilities for use throughout the app
export { Sentry };

// Convenience function to capture exceptions with context
export function captureException(
  error: unknown,
  context?: Record<string, unknown>,
): void {
  if (context) {
    Sentry.setContext("custom", context);
  }
  Sentry.captureException(error);
}

// Convenience function to capture messages
export function captureMessage(
  message: string,
  level: Sentry.SeverityLevel = "info",
): void {
  Sentry.captureMessage(message, level);
}

// Set user context for better error attribution
export function setUser(user: { id: string; email?: string } | null): void {
  if (user) {
    Sentry.setUser({ id: user.id, email: user.email });
  } else {
    Sentry.setUser(null);
  }
}

// Add custom breadcrumb for debugging
export function addBreadcrumb(
  category: string,
  message: string,
  data?: Record<string, unknown>,
): void {
  Sentry.addBreadcrumb({
    category,
    message,
    data,
    level: "info",
  });
}

// Wrap component with Sentry error boundary
export const withSentryErrorBoundary = Sentry.wrap;
