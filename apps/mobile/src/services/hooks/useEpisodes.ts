/**
 * useEpisodes Hook
 *
 * React hook for episode tracking (anxiety/panic episodes).
 */
import { useState, useCallback } from 'react';
import { api, Episode } from '../api';
import { AppError } from '../types/errors.types';

export interface UseEpisodesReturn {
  episodes: Episode[];
  currentEpisode: Episode | null;
  isLoading: boolean;
  error: string | null;
  fetchEpisodes: (limit?: number) => Promise<void>;
  startEpisode: (params: {
    initialIntensity: number;
    triggerTags?: string[];
    location?: string;
    situation?: string;
    physicalSymptoms?: string[];
    emotionalState?: string[];
  }) => Promise<Episode>;
  updateEpisode: (params: {
    currentIntensity?: number;
    intervention?: {
      type: string;
      activityId?: string;
      startedAt: string;
      durationMs?: number;
      completed: boolean;
      helpfulness?: number;
      notes?: string;
    };
  }) => Promise<Episode>;
  endEpisode: (params: {
    finalIntensity: number;
    aftercareRating?: number;
    aiSummary?: string;
  }) => Promise<Episode>;
  clearCurrentEpisode: () => void;
}

export function useEpisodes(): UseEpisodesReturn {
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [currentEpisode, setCurrentEpisode] = useState<Episode | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchEpisodes = useCallback(async (limit = 20) => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await api.episodes.list(limit);
      setEpisodes(data);
    } catch (err) {
      const message = err instanceof AppError ? err.userMessage : 'Failed to load episodes';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const startEpisode = useCallback(async (params: {
    initialIntensity: number;
    triggerTags?: string[];
    location?: string;
    situation?: string;
    physicalSymptoms?: string[];
    emotionalState?: string[];
  }): Promise<Episode> => {
    try {
      setError(null);
      const episode = await api.episodes.create(params);
      setCurrentEpisode(episode);
      return episode;
    } catch (err) {
      const message = err instanceof AppError ? err.userMessage : 'Failed to start episode';
      setError(message);
      throw err;
    }
  }, []);

  const updateEpisode = useCallback(async (params: {
    currentIntensity?: number;
    intervention?: {
      type: string;
      activityId?: string;
      startedAt: string;
      durationMs?: number;
      completed: boolean;
      helpfulness?: number;
      notes?: string;
    };
  }): Promise<Episode> => {
    if (!currentEpisode) {
      throw new Error('No active episode');
    }

    try {
      setError(null);
      const updated = await api.episodes.update({
        episodeId: currentEpisode.id,
        ...params,
      });
      setCurrentEpisode(updated);
      return updated;
    } catch (err) {
      const message = err instanceof AppError ? err.userMessage : 'Failed to update episode';
      setError(message);
      throw err;
    }
  }, [currentEpisode]);

  const endEpisode = useCallback(async (params: {
    finalIntensity: number;
    aftercareRating?: number;
    aiSummary?: string;
  }): Promise<Episode> => {
    if (!currentEpisode) {
      throw new Error('No active episode');
    }

    try {
      setError(null);
      const ended = await api.episodes.end({
        episodeId: currentEpisode.id,
        ...params,
      });
      setCurrentEpisode(null);
      setEpisodes(prev => [ended, ...prev]);
      return ended;
    } catch (err) {
      const message = err instanceof AppError ? err.userMessage : 'Failed to end episode';
      setError(message);
      throw err;
    }
  }, [currentEpisode]);

  const clearCurrentEpisode = useCallback(() => {
    setCurrentEpisode(null);
  }, []);

  return {
    episodes,
    currentEpisode,
    isLoading,
    error,
    fetchEpisodes,
    startEpisode,
    updateEpisode,
    endEpisode,
    clearCurrentEpisode,
  };
}

export default useEpisodes;
