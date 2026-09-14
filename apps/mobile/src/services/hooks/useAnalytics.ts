/**
 * useAnalytics Hook
 *
 * React hook for tracking analytics events and screens.
 * Provides a convenient interface for components to track user behavior.
 */
import { useCallback, useEffect, useRef } from 'react';
import {
  observability,
  trackScreen,
  trackAction,
  trackTap,
  recordRenderTime,
} from '../core';

export interface UseAnalyticsReturn {
  /** Track a screen view */
  trackScreen: (screenName: string, data?: Record<string, unknown>) => void;
  /** Track a user action */
  trackAction: (action: string, data?: Record<string, unknown>) => void;
  /** Track a button tap */
  trackTap: (buttonName: string) => void;
  /** Add a breadcrumb for crash context */
  addBreadcrumb: (type: string, message: string) => void;
  /** Track component render time */
  measureRender: (componentName: string) => () => void;
}

/**
 * Hook for analytics tracking in components
 *
 * @param screenName - Optional screen name to auto-track on mount
 */
export function useAnalytics(screenName?: string): UseAnalyticsReturn {
  const screenTracked = useRef(false);

  // Auto-track screen on mount
  useEffect(() => {
    if (screenName && !screenTracked.current) {
      trackScreen(screenName);
      screenTracked.current = true;
    }
  }, [screenName]);

  const handleTrackScreen = useCallback(
    (name: string, data?: Record<string, unknown>) => {
      trackScreen(name, data);
    },
    []
  );

  const handleTrackAction = useCallback(
    (action: string, data?: Record<string, unknown>) => {
      trackAction(action, data);
    },
    []
  );

  const handleTrackTap = useCallback(
    (buttonName: string) => {
      trackTap(buttonName, screenName);
    },
    [screenName]
  );

  const addBreadcrumb = useCallback((type: string, message: string) => {
    observability.addBreadcrumb(type, message);
  }, []);

  const measureRender = useCallback((componentName: string) => {
    const startTime = performance.now();

    return () => {
      const duration = performance.now() - startTime;
      recordRenderTime(componentName, duration);
    };
  }, []);

  return {
    trackScreen: handleTrackScreen,
    trackAction: handleTrackAction,
    trackTap: handleTrackTap,
    addBreadcrumb,
    measureRender,
  };
}

export default useAnalytics;
