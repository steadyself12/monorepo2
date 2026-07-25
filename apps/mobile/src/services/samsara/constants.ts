/**
 * Samsara AI Constants
 *
 * Configuration for the Samsara AI. Samsara's behavior/voice script lives in
 * prompt.md (the single source of truth, loaded by samsaraRealtimeService and
 * sent as the Realtime session instructions) — it is NOT defined here.
 */

export const AUDIO_CONFIG = {
  inputSampleRate: 16000,
  outputSampleRate: 24000,
  channels: 1,
};

// Gemini models
export const GEMINI_MODEL = "gemini-2.0-flash";
export const GEMINI_LIVE_MODEL =
  "gemini-2.5-flash-native-audio-preview-12-2025";

// TTS voice configuration - optimized for deep, warm male voice
export const TTS_CONFIG = {
  language: "en-AU", // Australian English
  pitch: 0.7, // Lower pitch for deep male voice
  rate: 0.65, // Slower rate for calm, grounded pacing
  // Male voice selection priorities - premium voices first
  preferredVoices: [
    // iOS premium enhanced male voices (best quality, most human)
    "com.apple.voice.enhanced.en-GB.Daniel", // UK Daniel - very calm, deep, soothing
    "com.apple.voice.premium.en-GB.Daniel",
    "com.apple.ttsbundle.Daniel-premium",
    "com.apple.voice.enhanced.en-AU.Lee", // Australian Lee - warm, deep male
    "com.apple.voice.premium.en-AU.Lee",
    "com.apple.ttsbundle.Lee-premium",
    "com.apple.voice.enhanced.en-US.Aaron", // US Aaron - warm male
    "com.apple.voice.premium.en-US.Aaron",
    "com.apple.ttsbundle.Aaron-premium",
    "com.apple.voice.enhanced.en-US.Tom", // US Tom - deep male
    "com.apple.voice.premium.en-US.Tom",
    // iOS Siri male voices
    "com.apple.ttsbundle.siri_male_en-AU_compact",
    "com.apple.ttsbundle.siri_male_en-GB_compact",
    "com.apple.ttsbundle.siri_male_en-US_compact",
    "com.apple.ttsbundle.siri_Aaron_en-US_compact",
    "com.apple.ttsbundle.siri_Daniel_en-GB_compact",
    // Android male voices (network = higher quality)
    "en-au-x-aub-network", // Australian male
    "en-au-x-aub-local",
    "en-gb-x-gbd-network", // British male (Daniel-like)
    "en-gb-x-gbd-local",
    "en-us-x-tpc-network", // US male
    "en-us-x-tpc-local",
  ],
};

// Name pronunciation helper - use this in AI responses
export const SAMSARA_PRONUNCIATION = "Sahm-sah-rah";

// Session timing
export const SESSION_DURATION_MS = 5 * 60 * 1000; // 5 minutes
export const MAX_SILENCE_MS = 5000; // 5 seconds max silence
// Note: Silence timeout is now controlled by backend response (silenceTimeoutMs)