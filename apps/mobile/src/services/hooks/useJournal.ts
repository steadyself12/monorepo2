/**
 * useJournal Hook
 *
 * React hook for journal entries.
 */
import { useState, useCallback } from "react";
import { api, JournalEntry } from "../api";
import { AppError } from "../types/errors.types";

export interface UseJournalReturn {
  entries: JournalEntry[];
  isLoading: boolean;
  error: string | null;
  fetchEntries: (limit?: number) => Promise<void>;
  createEntry: (params: {
    text?: string;
    promptResponses?: Array<{
      promptId: string;
      promptText: string;
      response: string;
    }>;
    tags?: string[];
    triggerTags?: string[];
    activityId?: string;
    episodeId?: string;
    isPrivate?: boolean;
  }) => Promise<JournalEntry>;
  updateEntry: (params: {
    entryId: string;
    text?: string;
    tags?: string[];
    triggerTags?: string[];
  }) => Promise<JournalEntry>;
  getEntry: (entryId: string) => Promise<JournalEntry>;
  getEntryByProgramDay: (dayNumber: number) => Promise<JournalEntry | null>;
}

export function useJournal(): UseJournalReturn {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchEntries = useCallback(async (limit = 20) => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await api.journal.list(limit);
      setEntries(data);
    } catch (err) {
      const message =
        err instanceof AppError ? err.userMessage : "Failed to load journal";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const createEntry = useCallback(
    async (params: {
      text?: string;
      promptResponses?: Array<{
        promptId: string;
        promptText: string;
        response: string;
      }>;
      tags?: string[];
      triggerTags?: string[];
      activityId?: string;
      episodeId?: string;
      isPrivate?: boolean;
    }): Promise<JournalEntry> => {
      try {
        setError(null);
        const entry = await api.journal.create(params);
        setEntries((prev) => [entry, ...prev]);
        return entry;
      } catch (err) {
        const message =
          err instanceof AppError ? err.userMessage : "Failed to create entry";
        setError(message);
        throw err;
      }
    },
    [],
  );

  const updateEntry = useCallback(
    async (params: {
      entryId: string;
      text?: string;
      tags?: string[];
      triggerTags?: string[];
    }): Promise<JournalEntry> => {
      try {
        setError(null);
        const updated = await api.journal.update(params);
        setEntries((prev) =>
          prev.map((e) => (e.id === updated.id ? updated : e)),
        );
        return updated;
      } catch (err) {
        const message =
          err instanceof AppError ? err.userMessage : "Failed to update entry";
        setError(message);
        throw err;
      }
    },
    [],
  );

  const getEntry = useCallback(
    async (entryId: string): Promise<JournalEntry> => {
      try {
        setError(null);
        return await api.journal.get(entryId);
      } catch (err) {
        const message =
          err instanceof AppError ? err.userMessage : "Failed to load entry";
        setError(message);
        throw err;
      }
    },
    [],
  );

  const getEntryByProgramDay = useCallback(
    async (dayNumber: number): Promise<JournalEntry | null> => {
      try {
        setError(null);
        return await api.journal.getByProgramDay(dayNumber);
      } catch (err) {
        const message =
          err instanceof AppError ? err.userMessage : "Failed to load entry";
        setError(message);
        throw err;
      }
    },
    [],
  );

  return {
    entries,
    isLoading,
    error,
    fetchEntries,
    createEntry,
    updateEntry,
    getEntry,
    getEntryByProgramDay,
  };
}

export default useJournal;
