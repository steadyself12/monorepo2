/**
 * useUser Hook
 *
 * React hook for user profile state and operations.
 */
import { useState, useEffect, useCallback } from 'react';
import { api, UserProfile, UserContext, ConsentFlags } from '../api';
import { AppError } from '../types/errors.types';
import { authService } from '../auth/authService';

export interface UseUserReturn {
  profile: UserProfile | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  updateProfile: (params: {
    displayName?: string;
    timezone?: string;
    region?: string;
  }) => Promise<void>;
  updateContext: (context: Partial<UserContext>) => Promise<void>;
  updateConsent: (flags: Partial<ConsentFlags>, version?: string) => Promise<void>;
}

export function useUser(): UseUserReturn {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProfile = useCallback(async () => {
    // Skip fetch if user is not authenticated
    if (!authService.isAuthenticated()) {
      setIsLoading(false);
      setProfile(null);
      setError(null);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      const data = await api.user.getProfile();
      setProfile(data);
    } catch (err) {
      const message = err instanceof AppError ? err.userMessage : 'Failed to load profile';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const updateProfile = useCallback(async (params: {
    displayName?: string;
    timezone?: string;
    region?: string;
  }) => {
    try {
      setError(null);
      const updated = await api.user.updateProfile(params);
      setProfile(updated);
    } catch (err) {
      const message = err instanceof AppError ? err.userMessage : 'Failed to update profile';
      setError(message);
      throw err;
    }
  }, []);

  const updateContext = useCallback(async (context: Partial<UserContext>) => {
    try {
      setError(null);
      const updated = await api.user.updateContext(context);
      setProfile(prev => prev ? { ...prev, user_context: updated } : null);
    } catch (err) {
      const message = err instanceof AppError ? err.userMessage : 'Failed to update context';
      setError(message);
      throw err;
    }
  }, []);

  const updateConsent = useCallback(async (flags: Partial<ConsentFlags>, version?: string) => {
    try {
      setError(null);
      const updated = await api.user.updateConsent(flags, version);
      setProfile(prev => prev ? { ...prev, consent_flags: updated } : null);
    } catch (err) {
      const message = err instanceof AppError ? err.userMessage : 'Failed to update consent';
      setError(message);
      throw err;
    }
  }, []);

  return {
    profile,
    isLoading,
    error,
    refetch: fetchProfile,
    updateProfile,
    updateContext,
    updateConsent,
  };
}

export default useUser;
