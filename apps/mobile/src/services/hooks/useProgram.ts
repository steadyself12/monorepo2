/**
 * useProgram Hook
 *
 * React hook for 33-day program progress.
 * Automatically refreshes when app comes to foreground to check day progression.
 */
import { useState, useEffect, useCallback, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { api, ProgramProgress } from '../api';
import { AppError } from '../types/errors.types';
import { authService } from '../auth/authService';

export interface UseProgramReturn {
  progress: ProgramProgress | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  startProgram: () => Promise<void>;
  completeDay: (dayNumber: number) => Promise<void>;
}

export function useProgram(): UseProgramReturn {
  const [progress, setProgress] = useState<ProgramProgress | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProgress = useCallback(async () => {
    // Skip fetch if user is not authenticated
    if (!authService.isAuthenticated()) {
      setIsLoading(false);
      setProgress(null);
      setError(null);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      const data = await api.program.getProgress();
      setProgress(data);
    } catch (err) {
      const message = err instanceof AppError ? err.userMessage : 'Failed to load progress';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProgress();
  }, [fetchProgress]);

  // Refresh progress when app comes back to foreground
  // This ensures day progression is checked after midnight crossings
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);

  useEffect(() => {
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      // App came to foreground from background/inactive
      if (
        appStateRef.current.match(/inactive|background/) &&
        nextAppState === 'active'
      ) {
        if (__DEV__) {
          console.log('[useProgram] App came to foreground, refreshing progress');
        }
        fetchProgress();
      }
      appStateRef.current = nextAppState;
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      subscription.remove();
    };
  }, [fetchProgress]);

  const startProgram = useCallback(async () => {
    try {
      setError(null);
      const updated = await api.program.start();
      setProgress(updated);
    } catch (err) {
      const message = err instanceof AppError ? err.userMessage : 'Failed to start program';
      setError(message);
      throw err;
    }
  }, []);

  const completeDay = useCallback(async (dayNumber: number) => {
    try {
      setError(null);
      const updated = await api.program.completeDay(dayNumber);
      setProgress(updated);
    } catch (err) {
      const message = err instanceof AppError ? err.userMessage : 'Failed to complete day';
      setError(message);
      throw err;
    }
  }, []);

  return {
    progress,
    isLoading,
    error,
    refetch: fetchProgress,
    startProgram,
    completeDay,
  };
}

export default useProgram;
