/**
 * Samsara AI Types
 *
 * Types for the Samsara voice and text AI system
 */

export enum SessionStatus {
  IDLE = 'IDLE',
  CONNECTING = 'CONNECTING',
  ACTIVE = 'ACTIVE',
  DISCONNECTED = 'DISCONNECTED',
  ERROR = 'ERROR',
}

export interface TranscriptionEntry {
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}

export interface LiveUpdate {
  userText: string;
  modelText: string;
  volume: number;
}

export interface AudioConfig {
  inputSampleRate: number;
  outputSampleRate: number;
  channels: number;
}

export interface SamsaraMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: number;
}

export interface SamsaraVoiceState {
  status: SessionStatus;
  isListening: boolean;
  isSpeaking: boolean;
  volume: number;
  transcriptions: TranscriptionEntry[];
  liveUpdate: LiveUpdate;
  error: string | null;
}

export interface SamsaraTextState {
  status: SessionStatus;
  messages: SamsaraMessage[];
  isTyping: boolean;
  error: string | null;
}
