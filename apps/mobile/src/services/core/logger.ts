/**
 * Logger Service
 *
 * Centralized logging for the SteadySelf app.
 * Console logging in development, queued for production.
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  level: LogLevel;
  service: string;
  operation: string;
  message: string;
  data?: Record<string, unknown>;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
  timestamp: string;
}

interface LoggerOptions {
  service: string;
}

// Production log queue (ready for Sentry/LogRocket integration)
const logQueue: LogEntry[] = [];
const MAX_QUEUE_SIZE = 100;

/**
 * Check if we're in development mode
 */
const isDev = __DEV__;

/**
 * Format a log entry for console output
 */
function formatForConsole(entry: LogEntry): string {
  const { level, service, operation, message, data, error } = entry;
  let output = `[${service}] ${operation}: ${message}`;

  if (data && Object.keys(data).length > 0) {
    output += ` ${JSON.stringify(data)}`;
  }

  if (error) {
    output += ` Error: ${error.message}`;
  }

  return output;
}

/**
 * Add to production queue
 */
function queueLog(entry: LogEntry): void {
  logQueue.push(entry);

  // Keep queue bounded
  if (logQueue.length > MAX_QUEUE_SIZE) {
    logQueue.shift();
  }
}

/**
 * Create a structured log entry
 */
function createLogEntry(
  level: LogLevel,
  service: string,
  operation: string,
  message: string,
  data?: Record<string, unknown>,
  error?: unknown
): LogEntry {
  const entry: LogEntry = {
    level,
    service,
    operation,
    message,
    timestamp: new Date().toISOString(),
  };

  if (data) {
    entry.data = data;
  }

  if (error) {
    if (error instanceof Error) {
      entry.error = {
        name: error.name,
        message: error.message,
        stack: error.stack,
      };
    } else {
      entry.error = {
        name: 'Unknown',
        message: String(error),
      };
    }
  }

  return entry;
}

/**
 * Logger class for a specific service
 */
export class ServiceLogger {
  private service: string;

  constructor(options: LoggerOptions) {
    this.service = options.service;
  }

  /**
   * Log a debug message (dev only)
   */
  debug(operation: string, message: string, data?: Record<string, unknown>): void {
    if (!isDev) return;

    const entry = createLogEntry('debug', this.service, operation, message, data);
    console.log(`🔍 ${formatForConsole(entry)}`);
  }

  /**
   * Log an info message
   */
  info(operation: string, message: string, data?: Record<string, unknown>): void {
    const entry = createLogEntry('info', this.service, operation, message, data);

    if (isDev) {
      console.log(`ℹ️  ${formatForConsole(entry)}`);
    } else {
      queueLog(entry);
    }
  }

  /**
   * Log a warning
   */
  warn(operation: string, message: string, data?: Record<string, unknown>): void {
    const entry = createLogEntry('warn', this.service, operation, message, data);

    if (isDev) {
      console.warn(`⚠️  ${formatForConsole(entry)}`);
    } else {
      queueLog(entry);
    }
  }

  /**
   * Log an error
   */
  error(
    operation: string,
    message: string,
    error?: unknown,
    data?: Record<string, unknown>
  ): void {
    const entry = createLogEntry('error', this.service, operation, message, data, error);

    if (isDev) {
      console.error(`❌ ${formatForConsole(entry)}`);
      if (error instanceof Error && error.stack) {
        console.error(error.stack);
      }
    } else {
      queueLog(entry);
    }
  }
}

/**
 * Create a logger for a specific service
 */
export function createLogger(service: string): ServiceLogger {
  return new ServiceLogger({ service });
}

/**
 * Get queued logs (for production reporting)
 */
export function getQueuedLogs(): LogEntry[] {
  return [...logQueue];
}

/**
 * Clear queued logs (after reporting)
 */
export function clearLogQueue(): void {
  logQueue.length = 0;
}

/**
 * Flush logs to external service
 * This is a placeholder - integrate with Sentry/LogRocket here
 */
export async function flushLogs(): Promise<void> {
  const logs = getQueuedLogs();

  if (logs.length === 0) return;

  // TODO: Send to external service
  // await sendToSentry(logs);
  // await sendToLogRocket(logs);

  clearLogQueue();
}

// Default logger instance
export const logger = createLogger('App');
