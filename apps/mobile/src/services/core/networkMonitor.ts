/**
 * Network Monitor
 *
 * Monitors network connectivity status.
 * Uses @react-native-community/netinfo if available, otherwise assumes online.
 */
import { createLogger } from './logger';

const logger = createLogger('NetworkMonitor');

// Try to import NetInfo, provide stub if not available
let NetInfo: {
  fetch: () => Promise<{ isConnected: boolean | null; isInternetReachable: boolean | null; type: string }>;
  addEventListener: (listener: (state: { isConnected: boolean | null; isInternetReachable: boolean | null; type: string }) => void) => () => void;
} | null = null;

try {
  // Dynamic import to handle missing dependency gracefully
  NetInfo = require('@react-native-community/netinfo').default;
} catch {
  logger.warn('initialize', 'NetInfo not available, network monitoring disabled');
}

export interface NetworkStatus {
  isConnected: boolean;
  isInternetReachable: boolean | null;
  type: string;
}

type NetworkStatusListener = (status: NetworkStatus) => void;

class NetworkMonitor {
  private currentStatus: NetworkStatus = {
    isConnected: true,
    isInternetReachable: true,
    type: 'unknown',
  };
  private listeners: Set<NetworkStatusListener> = new Set();
  private unsubscribe: (() => void) | null = null;
  private initialized = false;

  /**
   * Initialize the network monitor
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;

    if (!NetInfo) {
      // If NetInfo isn't available, assume we're always online
      this.initialized = true;
      logger.info('initialize', 'Network monitor initialized (stub mode)');
      return;
    }

    try {
      // Get initial state
      const state = await NetInfo.fetch();
      this.updateStatus(state);

      // Subscribe to changes
      this.unsubscribe = NetInfo.addEventListener((state) => {
        this.updateStatus(state);
      });

      this.initialized = true;
      logger.info('initialize', 'Network monitor initialized');
    } catch (error) {
      logger.error('initialize', 'Failed to initialize network monitor', error);
    }
  }

  /**
   * Update the current status and notify listeners
   */
  private updateStatus(state: { isConnected: boolean | null; isInternetReachable: boolean | null; type: string }): void {
    const newStatus: NetworkStatus = {
      isConnected: state.isConnected ?? false,
      isInternetReachable: state.isInternetReachable,
      type: state.type,
    };

    const wasConnected = this.currentStatus.isConnected;
    this.currentStatus = newStatus;

    // Log connection changes
    if (wasConnected !== newStatus.isConnected) {
      if (newStatus.isConnected) {
        logger.info('updateStatus', 'Network connected');
      } else {
        logger.warn('updateStatus', 'Network disconnected');
      }
    }

    // Notify listeners
    this.listeners.forEach((listener) => {
      try {
        listener(newStatus);
      } catch (error) {
        logger.error('updateStatus', 'Listener error', error);
      }
    });
  }

  /**
   * Get the current network status
   */
  getStatus(): NetworkStatus {
    return { ...this.currentStatus };
  }

  /**
   * Check if the device is connected
   */
  isConnected(): boolean {
    return this.currentStatus.isConnected;
  }

  /**
   * Check if the internet is reachable
   */
  isOnline(): boolean {
    return (
      this.currentStatus.isConnected &&
      this.currentStatus.isInternetReachable !== false
    );
  }

  /**
   * Subscribe to network status changes
   */
  subscribe(listener: NetworkStatusListener): () => void {
    this.listeners.add(listener);

    // Initialize if not already done
    if (!this.initialized) {
      this.initialize();
    }

    // Return unsubscribe function
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Cleanup the network monitor
   */
  cleanup(): void {
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
    this.listeners.clear();
    this.initialized = false;
  }

  /**
   * Force refresh the network status
   */
  async refresh(): Promise<NetworkStatus> {
    if (!NetInfo) {
      return this.currentStatus;
    }

    try {
      const state = await NetInfo.fetch();
      this.updateStatus(state);
      return this.currentStatus;
    } catch (error) {
      logger.error('refresh', 'Failed to refresh network status', error);
      return this.currentStatus;
    }
  }
}

// Export singleton instance
export const networkMonitor = new NetworkMonitor();
