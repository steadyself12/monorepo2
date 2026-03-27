/**
 * useActivities Hook
 *
 * React hook for activity tracking.
 */
import { useState, useCallback } from "react";
import { api, Activity } from "../api";
import { AppError } from "../types/errors.types";

export interface UseActivitiesReturn {
  activities: Activity[];
  currentActivity: Activity | null;
  isLoading: boolean;
  error: string | null;
  fetchActivities: (limit?: number) => Promise<void>;
  getCompletedForDay: (programDay: number) => Promise<string[]>;
  startActivity: (params: {
    activityType: "journaling" | "breathing" | "meditation" | "reframe";
    context: string;
    exerciseId?: string;
    episodeId?: string;
    programDay?: number;
    promptedBy?: string;
  }) => Promise<Activity>;
  completeActivity: (params: {
    userRating?: number;
    userNotes?: string;
    activityData?: Record<string, unknown>;
    outcome?: string;
  }) => Promise<Activity>;
  clearCurrentActivity: () => void;
}

export function useActivities(): UseActivitiesReturn {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [currentActivity, setCurrentActivity] = useState<Activity | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchActivities = useCallback(async (limit = 20) => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await api.activities.list(limit);
      setActivities(data);
    } catch (err) {
      const message =
        err instanceof AppError ? err.userMessage : "Failed to load activities";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const getCompletedForDay = useCallback(
    async (programDay: number): Promise<string[]> => {
      try {
        return await api.activities.getCompletedForDay(programDay);
      } catch (err) {
        if (__DEV__) console.error("Failed to get completed exercises:", err);
        return [];
      }
    },
    [],
  );

  const startActivity = useCallback(
    async (params: {
      activityType: "journaling" | "breathing" | "meditation" | "reframe";
      context: string;
      exerciseId?: string;
      episodeId?: string;
      programDay?: number;
      promptedBy?: string;
    }): Promise<Activity> => {
      try {
        setError(null);
        const activity = await api.activities.start(params);
        setCurrentActivity(activity);
        return activity;
      } catch (err) {
        const message =
          err instanceof AppError
            ? err.userMessage
            : "Failed to start activity";
        setError(message);
        throw err;
      }
    },
    [],
  );

  const completeActivity = useCallback(
    async (params: {
      userRating?: number;
      userNotes?: string;
      activityData?: Record<string, unknown>;
      outcome?: string;
    }): Promise<Activity> => {
      if (!currentActivity) {
        throw new Error("No active activity");
      }

      try {
        setError(null);
        const completed = await api.activities.complete({
          activityId: currentActivity.id,
          ...params,
        });
        setCurrentActivity(null);
        setActivities((prev) => [
          completed,
          ...prev.filter((a) => a.id !== completed.id),
        ]);
        return completed;
      } catch (err) {
        const message =
          err instanceof AppError
            ? err.userMessage
            : "Failed to complete activity";
        setError(message);
        throw err;
      }
    },
    [currentActivity],
  );

  const clearCurrentActivity = useCallback(() => {
    setCurrentActivity(null);
  }, []);

  return {
    activities,
    currentActivity,
    isLoading,
    error,
    fetchActivities,
    getCompletedForDay,
    startActivity,
    completeActivity,
    clearCurrentActivity,
  };
}

export default useActivities;
