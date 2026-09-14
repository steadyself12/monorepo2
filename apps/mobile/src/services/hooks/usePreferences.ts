/**
 * usePreferences Hook
 *
 * React hook for user preferences.
 */
import { useState, useEffect, useCallback } from 'react';
import { api, UserPreferences } from '../api';
import { AppError } from '../types/errors.types';

export interface UsePreferencesReturn {
  preferences: UserPreferences | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  updatePreferences: (params: {
    hapticsEnabled?: boolean;
    audioEnabled?: boolean;
    dailyCheckinEnabled?: boolean;
    dailyCheckinTime?: string;
    groundingPromptsEnabled?: boolean;
    steadyPlanEnabled?: boolean;
    analyticsEnabled?: boolean;
    crashReportingEnabled?: boolean;
  }) => Promise<void>;
}

export function usePreferences(): UsePreferencesReturn {
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchPreferences = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await api.preferences.get();
      setPreferences(data);
    } catch (err) {
      const message = err instanceof AppError ? err.userMessage : 'Failed to load preferences';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPreferences();
  }, [fetchPreferences]);

  const updatePreferences = useCallback(async (params: {
    hapticsEnabled?: boolean;
    audioEnabled?: boolean;
    dailyCheckinEnabled?: boolean;
    dailyCheckinTime?: string;
    groundingPromptsEnabled?: boolean;
    steadyPlanEnabled?: boolean;
    analyticsEnabled?: boolean;
    crashReportingEnabled?: boolean;
  }) => {
    try {
      setError(null);
      const updated = await api.preferences.update(params);
      setPreferences(updated);
    } catch (err) {
      const message = err instanceof AppError ? err.userMessage : 'Failed to update preferences';
      setError(message);
      throw err;
    }
  }, []);

  return {
    preferences,
    isLoading,
    error,
    refetch: fetchPreferences,
    updatePreferences,
  };
}

export default usePreferences;
