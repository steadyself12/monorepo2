/**
 * Observability Service
 *
 * Centralized observability for the SteadySelf app.
 * Handles logging, analytics, performance metrics, and crash reporting.
 * Sends data to Supabase AND Amplitude.
 */
import { Platform } from "react-native";
import { supabase } from "../../../lib/supabase";
import { LogEntry, getQueuedLogs, clearLogQueue } from "./logger";
import {
  initializeAmplitude,
  track as amplitudeTrack,
  trackScreen as amplitudeTrackScreen,
  type AmplitudeEvent,
} from "../../../lib/amplitude";

// Lazy load expo modules to avoid crashes when native modules aren't available
function getDeviceModule() {
  try {
    return require("expo-device");
  } catch {
    return null;
  }
}

function getConstants() {
  try {
    return require("expo-constants").default;
  } catch {
    return { expoConfig: { version: "1.0.0" } };
  }
}

// ============================================
// Types
// ============================================

export interface DeviceInfo {
  platform: string;
  osVersion: string | null;
  deviceName: string | null;
  deviceModel: string | null;
  isDevice: boolean;
  brand: string | null;
}

export interface AnalyticsEvent {
  eventName: string;
  eventCategory?: string;
  eventData?: Record<string, unknown>;
  screenName?: string;
}

export interface PerformanceMetric {
  metricName: string;
  metricValue: number;
  metricUnit?: string;
  context?: Record<string, unknown>;
}

export interface CrashReport {
  errorType: string;
  errorMessage: string;
  errorStack?: string;
  componentStack?: string;
  breadcrumbs?: Array<{ type: string; message: string; timestamp: string }>;
  isFatal?: boolean;
}

// ============================================
// Observability Service
// ============================================

class ObservabilityService {
  private sessionId: string;
  private appVersion: string;
  private deviceInfo: DeviceInfo;
  private flushInterval: NodeJS.Timeout | null = null;
  private breadcrumbs: Array<{
    type: string;
    message: string;
    timestamp: string;
  }> = [];
  private maxBreadcrumbs = 50;
  private isInitialized = false;

  constructor() {
    this.sessionId = this.generateSessionId();
    const Constants = getConstants();
    this.appVersion = Constants.expoConfig?.version || "1.0.0";
    this.deviceInfo = this.getDeviceInfo();
  }

  /**
   * Initialize the observability service
   */
  initialize(): void {
    if (this.isInitialized) return;

    // Initialize Amplitude analytics
    initializeAmplitude();

    // Start periodic log flushing in production
    if (!__DEV__) {
      this.startLogFlushing();
    }

    this.isInitialized = true;
  }

  /**
   * Generate a unique session ID
   */
  private generateSessionId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get device information
   */
  private getDeviceInfo(): DeviceInfo {
    const Device = getDeviceModule();
    return {
      platform: Platform.OS,
      osVersion: Platform.Version?.toString() || null,
      deviceName: Device?.deviceName || null,
      deviceModel: Device?.modelName || null,
      isDevice: Device?.isDevice ?? false,
      brand: Device?.brand || null,
    };
  }

  /**
   * Start periodic log flushing
   */
  private startLogFlushing(): void {
    // Flush logs every 30 seconds
    this.flushInterval = setInterval(() => {
      this.flushLogs();
    }, 30000);
  }

  /**
   * Stop log flushing
   */
  stopLogFlushing(): void {
    if (this.flushInterval) {
      clearInterval(this.flushInterval);
      this.flushInterval = null;
    }
  }

  /**
   * Add a breadcrumb for crash context
   */
  addBreadcrumb(type: string, message: string): void {
    this.breadcrumbs.push({
      type,
      message,
      timestamp: new Date().toISOString(),
    });

    // Keep breadcrumbs bounded
    if (this.breadcrumbs.length > this.maxBreadcrumbs) {
      this.breadcrumbs.shift();
    }
  }

  /**
   * Flush queued logs to Supabase
   */
  async flushLogs(): Promise<void> {
    const logs = getQueuedLogs();

    if (logs.length === 0) return;

    try {
      // Add session and device info to logs
      const enrichedLogs = logs.map((log) => ({
        ...log,
        session_id: this.sessionId,
        device_info: this.deviceInfo,
        app_version: this.appVersion,
      }));

      const { error } = await supabase.rpc("batch_insert_logs", {
        p_logs: enrichedLogs,
      });

      if (error) {
        if (__DEV__) {
          console.error("[Observability] Failed to flush logs:", error);
        }
        return;
      }

      clearLogQueue();
    } catch (error) {
      if (__DEV__) {
        console.error("[Observability] Error flushing logs:", error);
      }
    }
  }

  /**
   * Track an analytics event
   */
  async trackEvent(event: AnalyticsEvent): Promise<void> {
    // Add breadcrumb
    this.addBreadcrumb(
      "event",
      `${event.eventCategory || "app"}:${event.eventName}`,
    );

    // Also send to Amplitude (works in both dev and prod)
    // Convert event name to Amplitude format if it's a screen view
    if (event.eventName === "screen_view" && event.screenName) {
      amplitudeTrackScreen(event.screenName, event.eventData as Record<string, string | number | boolean> | undefined);
    } else {
      // For other events, send as-is or map to Amplitude event type
      const amplitudeEventName = this.mapToAmplitudeEvent(event);
      if (amplitudeEventName) {
        amplitudeTrack(amplitudeEventName, {
          ...event.eventData,
          screen_name: event.screenName,
        } as Record<string, string | number | boolean>);
      }
    }

    // Skip Supabase in development
    if (__DEV__) {
      console.log("[Analytics]", event.eventName, event.eventData);
      return;
    }

    try {
      const { error } = await supabase.rpc("track_event", {
        p_event_name: event.eventName,
        p_event_category: event.eventCategory || null,
        p_event_data: event.eventData || {},
        p_screen_name: event.screenName || null,
        p_session_id: this.sessionId,
        p_device_info: this.deviceInfo,
        p_app_version: this.appVersion,
      });

      if (error && __DEV__) {
        console.error("[Observability] Failed to track event:", error);
      }
    } catch (error) {
      if (__DEV__) {
        console.error("[Observability] Error tracking event:", error);
      }
    }
  }

  /**
   * Map observability event names to Amplitude event types
   */
  private mapToAmplitudeEvent(event: AnalyticsEvent): AmplitudeEvent | null {
    // Map common event patterns to Amplitude events
    const eventMap: Record<string, AmplitudeEvent> = {
      // User actions
      button_tap: "Screen_Viewed", // Button taps tracked via screen context
      // Add more mappings as needed
    };

    return eventMap[event.eventName] || null;
  }

  /**
   * Record a performance metric
   */
  async recordMetric(metric: PerformanceMetric): Promise<void> {
    // Skip in development
    if (__DEV__) {
      console.log(
        "[Performance]",
        metric.metricName,
        metric.metricValue,
        metric.metricUnit,
      );
      return;
    }

    try {
      const { error } = await supabase.rpc("record_metric", {
        p_metric_name: metric.metricName,
        p_metric_value: metric.metricValue,
        p_metric_unit: metric.metricUnit || null,
        p_context: metric.context || {},
        p_session_id: this.sessionId,
        p_device_info: this.deviceInfo,
        p_app_version: this.appVersion,
      });

      if (error && __DEV__) {
        console.error("[Observability] Failed to record metric:", error);
      }
    } catch (error) {
      if (__DEV__) {
        console.error("[Observability] Error recording metric:", error);
      }
    }
  }

  /**
   * Report a crash or error
   */
  async reportCrash(crash: CrashReport): Promise<void> {
    // Log crashes in development only
    if (__DEV__) {
      console.error("[Crash]", crash.errorType, crash.errorMessage);
    }

    // Skip sending in development (but still log)
    if (__DEV__) {
      return;
    }

    try {
      const { error } = await supabase.rpc("report_crash", {
        p_error_type: crash.errorType,
        p_error_message: crash.errorMessage,
        p_error_stack: crash.errorStack || null,
        p_component_stack: crash.componentStack || null,
        p_breadcrumbs: crash.breadcrumbs || this.breadcrumbs,
        p_is_fatal: crash.isFatal || false,
        p_session_id: this.sessionId,
        p_device_info: this.deviceInfo,
        p_app_version: this.appVersion,
      });

      if (error && __DEV__) {
        console.error("[Observability] Failed to report crash:", error);
      }
    } catch (error) {
      if (__DEV__) {
        console.error("[Observability] Error reporting crash:", error);
      }
    }
  }

  /**
   * Get the current session ID
   */
  getSessionId(): string {
    return this.sessionId;
  }

  /**
   * Start a new session
   */
  startNewSession(): void {
    this.sessionId = this.generateSessionId();
    this.breadcrumbs = [];
  }

  /**
   * Cleanup on app close
   */
  async cleanup(): Promise<void> {
    this.stopLogFlushing();
    await this.flushLogs();
  }
}

// Export singleton instance
export const observability = new ObservabilityService();

// ============================================
// Convenience functions
// ============================================

/**
 * Track a screen view
 */
export function trackScreen(
  screenName: string,
  data?: Record<string, unknown>,
): void {
  observability.trackEvent({
    eventName: "screen_view",
    eventCategory: "navigation",
    eventData: { ...data },
    screenName,
  });
}

/**
 * Track a user action
 */
export function trackAction(
  action: string,
  data?: Record<string, unknown>,
): void {
  observability.trackEvent({
    eventName: action,
    eventCategory: "user_action",
    eventData: data,
  });
}

/**
 * Track a button tap
 */
export function trackTap(buttonName: string, screenName?: string): void {
  observability.trackEvent({
    eventName: "button_tap",
    eventCategory: "interaction",
    eventData: { button: buttonName },
    screenName,
  });
}

/**
 * Record app startup time
 */
export function recordStartupTime(durationMs: number): void {
  observability.recordMetric({
    metricName: "app_startup",
    metricValue: durationMs,
    metricUnit: "ms",
  });
}

/**
 * Record API response time
 */
export function recordApiLatency(
  endpoint: string,
  durationMs: number,
  success: boolean,
): void {
  observability.recordMetric({
    metricName: "api_latency",
    metricValue: durationMs,
    metricUnit: "ms",
    context: { endpoint, success },
  });
}

/**
 * Record a render time
 */
export function recordRenderTime(component: string, durationMs: number): void {
  observability.recordMetric({
    metricName: "render_time",
    metricValue: durationMs,
    metricUnit: "ms",
    context: { component },
  });
}

export default observability;
