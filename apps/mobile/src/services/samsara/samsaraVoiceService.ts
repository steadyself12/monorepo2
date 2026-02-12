/**
 * Samsara Voice Service (Disabled - requires native build)
 *
 * Voice features are disabled when running in Expo Go.
 * To enable voice, create a development build with EAS.
 */
import { SessionStatus, TranscriptionEntry, LiveUpdate } from './types';

// Lazy load expo-speech to avoid "runtime not ready" errors
function getSpeechModule() {
  try {
    return require('expo-speech');
  } catch {
    return null;
  }
}

type StatusCallback = (status: SessionStatus) => void;
type TranscriptionCallback = (entries: TranscriptionEntry[]) => void;
type LiveUpdateCallback = (update: LiveUpdate) => void;
type VolumeCallback = (volume: number) => void;
type SpeakingCallback = (isSpeaking: boolean) => void;

class SamsaraVoiceService {
  private isAvailable = false;

  // Callbacks
  private onStatusChange: StatusCallback | null = null;

  constructor() {
    // Voice is disabled in Expo Go
    console.log('Voice service disabled - requires native build');
  }

  /**
   * Set callbacks for state updates
   */
  setCallbacks(callbacks: {
    onStatusChange?: StatusCallback;
    onTranscriptionUpdate?: TranscriptionCallback;
    onLiveUpdate?: LiveUpdateCallback;
    onVolumeChange?: VolumeCallback;
    onSpeakingChange?: SpeakingCallback;
  }) {
    this.onStatusChange = callbacks.onStatusChange || null;
  }

  /**
   * Request microphone permissions
   */
  async requestPermissions(): Promise<boolean> {
    return false;
  }

  /**
   * Connect - disabled, shows error
   */
  async connect(): Promise<void> {
    this.onStatusChange?.(SessionStatus.ERROR);
    throw new Error(
      'Voice features require a development build. Use text chat instead, or create a build with: npx eas-cli build --profile development --platform ios'
    );
  }

  /**
   * Disconnect
   */
  async disconnect(): Promise<void> {
    const Speech = getSpeechModule();
    Speech?.stop();
    this.onStatusChange?.(SessionStatus.IDLE);
  }

  /**
   * Get current transcriptions
   */
  getTranscriptions(): TranscriptionEntry[] {
    return [];
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return false;
  }

  /**
   * Check if voice is available
   */
  isVoiceAvailable(): boolean {
    return this.isAvailable;
  }
}

// Export singleton instance
export const samsaraVoiceService = new SamsaraVoiceService();
export default samsaraVoiceService;
