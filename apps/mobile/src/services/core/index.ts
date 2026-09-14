/**
 * Core Services Barrel Export
 */
export { createLogger, logger, getQueuedLogs, clearLogQueue, flushLogs, type LogLevel, type LogEntry } from './logger';
export { BaseService, type SupabaseError } from './baseService';
export { networkMonitor, type NetworkStatus } from './networkMonitor';
export {
  observability,
  trackScreen,
  trackAction,
  trackTap,
  recordStartupTime,
  recordApiLatency,
  recordRenderTime,
  type DeviceInfo,
  type AnalyticsEvent,
  type PerformanceMetric,
  type CrashReport,
} from './observability';
