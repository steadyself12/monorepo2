/**
 * useUser Hook
 *
 * React hook for user profile state and operations.
 * Caches profile in AsyncStorage to prevent UI flicker on screen transitions.
 */
import { useState, useEffect, useCallback, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, UserProfile, UserContext, ConsentFlags } from '../api';
import { AppError } from '../types/errors.types';
import { authService } from '../auth/authService';

const PROFILE_CACHE_KEY = 'steadyself_user_profile_cache';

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

// Module-level cache for instant access across hook instances
let cachedProfile: UserProfile | null = null;

/**
 * Clear the user profile cache (call on logout)
 */
export function clearUserProfileCache(): void {
  cachedProfile = null;
  AsyncStorage.removeItem(PROFILE_CACHE_KEY).catch(() => {});
}

export function useUser(): UseUserReturn {
  // Initialize with cached profile to prevent flicker
  const [profile, setProfile] = useState<UserProfile | null>(cachedProfile);
  const [isLoading, setIsLoading] = useState(cachedProfile === null);
  const [error, setError] = useState<string | null>(null);
  const initialLoadDone = useRef(false);

  // Load from AsyncStorage on first mount (only if no memory cache)
  useEffect(() => {
    if (cachedProfile === null && !initialLoadDone.current) {
      initialLoadDone.current = true;
      AsyncStorage.getItem(PROFILE_CACHE_KEY)
        .then((cached) => {
          if (cached) {
            try {
              const parsed = JSON.parse(cached);
              cachedProfile = parsed;
              setProfile(parsed);
            } catch {
              // Invalid cache, ignore
            }
          }
        })
        .catch(() => {
          // Ignore cache errors
        });
    }
  }, []);

  const fetchProfile = useCallback(async () => {
    // Skip fetch if user is not authenticated
    if (!authService.isAuthenticated()) {
      setIsLoading(false);
      setProfile(null);
      cachedProfile = null;
      setError(null);
      // Clear cache on logout
      AsyncStorage.removeItem(PROFILE_CACHE_KEY).catch(() => {});
      return;
    }

    try {
      // Only show loading if we have no cached data
      if (!cachedProfile) {
        setIsLoading(true);
      }
      setError(null);
      const data = await api.user.getProfile();
      setProfile(data);
      // Update caches
      cachedProfile = data;
      AsyncStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(data)).catch(() => {});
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
      // Update caches
      cachedProfile = updated;
      AsyncStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(updated)).catch(() => {});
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
      setProfile(prev => {
        const newProfile = prev ? { ...prev, user_context: updated } : null;
        // Update caches
        if (newProfile) {
          cachedProfile = newProfile;
          AsyncStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(newProfile)).catch(() => {});
        }
        return newProfile;
      });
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
      setProfile(prev => {
        const newProfile = prev ? { ...prev, consent_flags: updated } : null;
        // Update caches
        if (newProfile) {
          cachedProfile = newProfile;
          AsyncStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(newProfile)).catch(() => {});
        }
        return newProfile;
      });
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
