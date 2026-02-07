/**
 * useSamsaraVoice Hook
 *
 * React hook for voice-to-voice interaction with Samsara AI
 */
import { useState, useCallback, useEffect, useRef } from 'react';
import { SessionStatus, TranscriptionEntry, LiveUpdate, SamsaraVoiceState } from './types';
import { samsaraVoiceService } from './samsaraVoiceService';

export interface UseSamsaraVoiceReturn {
  state: SamsaraVoiceState;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  isConnected: boolean;
}

export const useSamsaraVoice = (autoConnect = false): UseSamsaraVoiceReturn => {
  const [state, setState] = useState<SamsaraVoiceState>({
    status: SessionStatus.IDLE,
    isListening: false,
    isSpeaking: false,
    volume: 0,
    transcriptions: [],
    liveUpdate: { userText: '', modelText: '', volume: 0 },
    error: null,
  });

  const isConnectedRef = useRef(false);

  // Set up callbacks on mount
  useEffect(() => {
    samsaraVoiceService.setCallbacks({
      onStatusChange: (status) => {
        setState((prev) => ({
          ...prev,
          status,
          isListening: status === SessionStatus.ACTIVE,
          error: status === SessionStatus.ERROR ? 'Connection error' : null,
        }));
        isConnectedRef.current = status === SessionStatus.ACTIVE;
      },
      onTranscriptionUpdate: (transcriptions) => {
        setState((prev) => ({ ...prev, transcriptions }));
      },
      onLiveUpdate: (liveUpdate) => {
        setState((prev) => ({ ...prev, liveUpdate }));
      },
      onVolumeChange: (volume) => {
        setState((prev) => ({ ...prev, volume }));
      },
      onSpeakingChange: (isSpeaking) => {
        setState((prev) => ({ ...prev, isSpeaking }));
      },
    });

    // Auto-connect if enabled
    if (autoConnect) {
      samsaraVoiceService.connect().catch((error) => {
        console.error('Auto-connect failed:', error);
      });
    }

    // Cleanup on unmount
    return () => {
      samsaraVoiceService.disconnect();
    };
  }, [autoConnect]);

  const connect = useCallback(async () => {
    try {
      setState((prev) => ({ ...prev, error: null }));
      await samsaraVoiceService.connect();
    } catch (error) {
      setState((prev) => ({
        ...prev,
        status: SessionStatus.ERROR,
        error: error instanceof Error ? error.message : 'Failed to connect',
      }));
    }
  }, []);

  const disconnect = useCallback(async () => {
    await samsaraVoiceService.disconnect();
  }, []);

  return {
    state,
    connect,
    disconnect,
    isConnected: isConnectedRef.current,
  };
};

export default useSamsaraVoice;
