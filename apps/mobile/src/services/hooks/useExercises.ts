/**
 * useExercises Hook
 *
 * React hook for fetching daily exercise configurations
 * for the 33-day Managing Anxiety program.
 */
import { useState, useEffect, useCallback } from 'react';
import {
  api,
  Exercise,
  JournalingConfig,
  BreathingConfig,
} from '../api';
import { AppError } from '../types/errors.types';
import { authService } from '../auth/authService';

export interface DailyExercises {
  journaling: JournalingConfig | null;
  breathing: BreathingConfig | null;
  meditation: Exercise | null;
  reframe: Exercise | null;
  all: Exercise[];
}

export interface UseExercisesReturn {
  exercises: DailyExercises | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

const defaultExercises: DailyExercises = {
  journaling: null,
  breathing: {
    pattern: 'box',
    inhale: 4,
    hold1: 4,
    exhale: 4,
    hold2: 4,
    cycles: 4,
    haptics: true,
  },
  meditation: null,
  reframe: null,
  all: [],
};

/**
 * Hook for fetching daily exercises
 *
 * @param dayNumber - The current program day (1-33)
 */
export function useExercises(dayNumber: number): UseExercisesReturn {
  const [exercises, setExercises] = useState<DailyExercises | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchExercises = useCallback(async () => {
    // Skip fetch if user is not authenticated
    if (!authService.isAuthenticated()) {
      setIsLoading(false);
      setExercises(defaultExercises);
      setError(null);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      // Fetch all exercise types in parallel
      const [journaling, breathing, meditation, allExercises] = await Promise.all([
        api.exercises.getDailyJournaling(dayNumber).catch(() => null),
        api.exercises.getDailyBreathing(dayNumber).catch(() => defaultExercises.breathing),
        api.exercises.getDailyMeditation(dayNumber).catch(() => null),
        api.exercises.getDaily(dayNumber).catch(() => []),
      ]);

      // Find reframe exercise from all exercises
      const reframe = allExercises.find((e) => e.type === 'reframe') || null;

      setExercises({
        journaling,
        breathing,
        meditation,
        reframe,
        all: allExercises,
      });
    } catch (err) {
      const message = err instanceof AppError ? err.userMessage : 'Failed to load exercises';
      setError(message);
      setExercises(defaultExercises);
    } finally {
      setIsLoading(false);
    }
  }, [dayNumber]);

  useEffect(() => {
    fetchExercises();
  }, [fetchExercises]);

  return {
    exercises,
    isLoading,
    error,
    refetch: fetchExercises,
  };
}

export default useExercises;
