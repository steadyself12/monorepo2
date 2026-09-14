/**
 * TTS Voice Helper
 *
 * Shared utility for selecting and using a deep, warm male voice
 * for Samsara text-to-speech across the app.
 */
import * as Speech from "expo-speech";
import { TTS_CONFIG } from "../samsara/constants";

// Re-export config for compatibility
export const VOICE_CONFIG = {
  language: TTS_CONFIG.language,
  pitch: TTS_CONFIG.pitch,
  rate: TTS_CONFIG.rate,
};

// Use preferred male voices from constants
const PREFERRED_VOICES = TTS_CONFIG.preferredVoices;

// Male voice name patterns for fallback detection
const MALE_VOICE_NAMES = [
  "daniel",
  "lee",
  "aaron",
  "tom",
  "james",
  "david",
  "gordon",
  "oliver",
  "alex",
  "fred",
  "ralph",
  "bruce",
  "albert",
  "junior",
  "bahh",
  "eddy",
  "reed",
  "rocko",
];

// Cached selected voice
let selectedVoiceId: string | null = null;
let voiceSelectionComplete = false;

/**
 * Initialize and select the best available male voice
 * Call this early in app startup
 */
export async function initializeVoice(): Promise<string | null> {
  if (voiceSelectionComplete) {
    return selectedVoiceId;
  }

  try {
    const voices = await Speech.getAvailableVoicesAsync();
    if (__DEV__) console.log(`[TTS] Found ${voices.length} available voices`);

    // Try to find a preferred voice from our list
    for (const preferredId of PREFERRED_VOICES) {
      const found = voices.find((v) => v.identifier === preferredId);
      if (found) {
        selectedVoiceId = found.identifier;
        if (__DEV__)
          console.log(
            `[TTS] Selected preferred voice: ${found.name || found.identifier}`,
          );
        voiceSelectionComplete = true;
        return selectedVoiceId;
      }
    }

    // Fallback: Find any enhanced/premium English male voice
    const enhancedMaleVoice = voices.find((v) => {
      const id = v.identifier.toLowerCase();
      const name = (v.name || "").toLowerCase();
      const lang = v.language.toLowerCase();

      if (!lang.startsWith("en")) return false;
      if (!id.includes("enhanced") && !id.includes("premium")) return false;

      // Check if it's a male voice
      const isMale =
        MALE_VOICE_NAMES.some((n) => name.includes(n) || id.includes(n)) ||
        id.includes("male") ||
        id.includes("-m-") ||
        id.includes("_m_");

      return isMale;
    });

    if (enhancedMaleVoice) {
      selectedVoiceId = enhancedMaleVoice.identifier;
      if (__DEV__)
        console.log(
          `[TTS] Selected enhanced male voice: ${enhancedMaleVoice.name || enhancedMaleVoice.identifier}`,
        );
      voiceSelectionComplete = true;
      return selectedVoiceId;
    }

    // Next fallback: Find any male voice by name
    const maleVoice = voices.find((v) => {
      const name = (v.name || "").toLowerCase();
      const id = v.identifier.toLowerCase();
      const lang = v.language.toLowerCase();

      if (!lang.startsWith("en")) return false;

      // Check for known male voice names
      const isMale =
        MALE_VOICE_NAMES.some((n) => name.includes(n) || id.includes(n)) ||
        id.includes("male") ||
        id.includes("-m-") ||
        id.includes("_m_") ||
        name.includes("male");

      return isMale;
    });

    if (maleVoice) {
      selectedVoiceId = maleVoice.identifier;
      if (__DEV__)
        console.log(
          `[TTS] Selected male voice: ${maleVoice.name || maleVoice.identifier}`,
        );
      voiceSelectionComplete = true;
      return selectedVoiceId;
    }

    // Network male voices (higher quality than local on Android)
    const networkMaleVoice = voices.find((v) => {
      const id = v.identifier.toLowerCase();
      const lang = v.language.toLowerCase();
      // Android male network voices typically have 'b' suffix (e.g., en-au-x-aub)
      return (
        lang.startsWith("en") &&
        id.includes("network") &&
        (id.includes("-aub") || id.includes("-gbd") || id.includes("-tpc"))
      );
    });

    if (networkMaleVoice) {
      selectedVoiceId = networkMaleVoice.identifier;
      if (__DEV__)
        console.log(
          `[TTS] Selected network male voice: ${networkMaleVoice.name || networkMaleVoice.identifier}`,
        );
      voiceSelectionComplete = true;
      return selectedVoiceId;
    }

    if (__DEV__)
      console.log("[TTS] No preferred voice found, using system default");
    voiceSelectionComplete = true;
    return null;
  } catch (error) {
    if (__DEV__) console.warn("[TTS] Error selecting voice:", error);
    voiceSelectionComplete = true;
    return null;
  }
}

/**
 * Get the currently selected voice ID
 */
export function getSelectedVoiceId(): string | null {
  return selectedVoiceId;
}

/**
 * Speak text with the selected male voice
 */
export function speak(
  text: string,
  options?: Partial<Speech.SpeechOptions>,
): void {
  try {
    const speechOptions: Speech.SpeechOptions = {
      language: VOICE_CONFIG.language,
      pitch: VOICE_CONFIG.pitch,
      rate: VOICE_CONFIG.rate,
      ...options,
    };

    // Use selected male voice if available
    if (selectedVoiceId) {
      speechOptions.voice = selectedVoiceId;
    }

    Speech.speak(text, speechOptions);
  } catch (error) {
    // Silently fail - TTS errors shouldn't crash the app
    if (__DEV__) console.error("[TTS] Speech error:", error);
  }
}

/**
 * Speak text and return a promise that resolves when done
 */
export function speakAsync(
  text: string,
  options?: Partial<Omit<Speech.SpeechOptions, "onDone" | "onError">>,
): Promise<void> {
  return new Promise((resolve) => {
    const speechOptions: Speech.SpeechOptions = {
      language: VOICE_CONFIG.language,
      pitch: VOICE_CONFIG.pitch,
      rate: VOICE_CONFIG.rate,
      ...options,
      onDone: () => resolve(),
      onError: () => resolve(),
      onStopped: () => resolve(),
    };

    // Use selected male voice if available
    if (selectedVoiceId) {
      speechOptions.voice = selectedVoiceId;
    }

    Speech.speak(text, speechOptions);
  });
}

/**
 * Stop any current speech
 */
export function stop(): void {
  Speech.stop();
}
