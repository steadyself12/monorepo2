# Samsara Voice AI - Hybrid Implementation Plan

## Overview

**Architecture:** Gemini (AI brain) + OpenAI TTS (voice) running entirely on Supabase Edge Functions.

**No Railway needed.** Everything runs on your existing Supabase infrastructure.

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                        Mobile App (Expo)                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────────┐    ┌─────────────────┐    ┌─────────────┐ │
│  │ expo-speech-    │    │ Voice Service   │    │ expo-av     │ │
│  │ recognition     │───▶│ (orchestrator)  │───▶│ (playback)  │ │
│  │ (STT - free)    │    │                 │    │             │ │
│  └─────────────────┘    └────────┬────────┘    └──────▲──────┘ │
│                                  │                     │        │
│         User speaks              │                     │ Audio  │
│                                  ▼                     │        │
└──────────────────────────────────┼─────────────────────┼────────┘
                                   │                     │
                                   │ HTTP                │
                                   ▼                     │
┌─────────────────────────────────────────────────────────────────┐
│                    Supabase Edge Functions                      │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │              /samsara-voice-hybrid                       │   │
│  │                                                          │   │
│  │   1. Receive transcription                               │   │
│  │   2. Call Gemini API (text) → get response              │   │
│  │   3. Call OpenAI TTS API → get audio                    │   │
│  │   4. Return audio (base64 or stream)                    │   │
│  │                                                          │   │
│  └─────────────────────────────────────────────────────────┘   │
│                         │                 │                     │
│                         ▼                 ▼                     │
│              ┌──────────────┐    ┌──────────────┐              │
│              │ Gemini API   │    │ OpenAI TTS   │              │
│              │ (2.5 Flash)  │    │ API          │              │
│              └──────────────┘    └──────────────┘              │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## User Flow

### Normal Conversation

```
1. User taps orb to start session
2. App starts listening (expo-speech-recognition)
3. User speaks: "I'm having a panic attack"
4. STT transcribes speech
5. App sends transcription to /samsara-voice-hybrid
6. Supabase function:
   a. Sends to Gemini → "I hear you, let's breathe together..."
   b. Sends text to OpenAI TTS → audio bytes
   c. Returns audio
7. App plays audio
8. User listens, then speaks again
9. Repeat...
```

### Interruption Flow

```
1. AI is speaking: "Let's take a deep breath..."
2. User starts talking
3. App detects speech (expo-speech-recognition fires)
4. App IMMEDIATELY stops audio playback
5. App captures what user said: "Wait, I feel dizzy"
6. App sends new transcription to /samsara-voice-hybrid
7. Gemini responds to interruption: "I hear you - let's pause..."
8. New audio plays
```

---

## Implementation Steps

### Phase 1: Create Hybrid Edge Function

**File:** `/apps/cloud/supabase/functions/samsara-voice-hybrid/index.ts`

```typescript
// Pseudocode structure
import { GoogleGenerativeAI } from "@google/generative-ai";

Deno.serve(async (req) => {
  const { transcription, sessionId, isGreeting } = await req.json();

  // 1. Get AI response from Gemini
  const geminiResponse = await callGemini(transcription, sessionId);

  // 2. Convert to speech with OpenAI TTS
  const audioBuffer = await callOpenAITTS(geminiResponse.text);

  // 3. Return audio + metadata
  return new Response(
    JSON.stringify({
      audio: base64Encode(audioBuffer),
      text: geminiResponse.text,
      sessionId: geminiResponse.sessionId,
      phase: geminiResponse.phase,
    }),
  );
});
```

**Key Functions:**

```typescript
async function callGemini(transcription: string, sessionId: string) {
  // Use existing samsara-voice logic
  // - Session management
  // - Samsara system prompt
  // - Phase tracking (intro → breathing → grounding → relaxation)
  // - 300-second protocol
}

async function callOpenAITTS(text: string): Promise<ArrayBuffer> {
  const response = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "tts-1", // standard model
      voice: "onyx", // deep, grounding male voice
      input: text,
      response_format: "mp3",
      speed: 0.8, // slower for calming effect
    }),
  });
  return await response.arrayBuffer();
}
```

### Phase 2: Update Mobile Voice Service

**File:** `/apps/mobile/src/services/samsara/samsaraVoiceService.ts`

Changes needed:

1. Call new `/samsara-voice-hybrid` endpoint
2. Handle audio response (decode base64 → play)
3. Implement interruption detection

```typescript
// Key changes
class SamsaraVoiceService {
  private isPlaying = false;
  private audioPlayer: Audio.Sound | null = null;

  async processUserSpeech(transcription: string) {
    // Stop any current playback
    await this.stopPlayback();

    // Call hybrid endpoint
    const response = await fetch(
      `${SUPABASE_URL}/functions/v1/samsara-voice-hybrid`,
      {
        method: "POST",
        body: JSON.stringify({ transcription, sessionId: this.sessionId }),
      },
    );

    const { audio, text, phase } = await response.json();

    // Play audio response
    await this.playAudio(audio);
  }

  async playAudio(base64Audio: string) {
    this.isPlaying = true;
    // Decode and play with expo-av
    const uri = `data:audio/mp3;base64,${base64Audio}`;
    const { sound } = await Audio.Sound.createAsync({ uri });
    this.audioPlayer = sound;
    await sound.playAsync();
  }

  async stopPlayback() {
    if (this.audioPlayer) {
      await this.audioPlayer.stopAsync();
      await this.audioPlayer.unloadAsync();
      this.audioPlayer = null;
    }
    this.isPlaying = false;
  }

  // Called when speech detected during playback
  onUserStartedSpeaking() {
    if (this.isPlaying) {
      this.stopPlayback(); // Immediate interrupt
    }
  }
}
```

### Phase 3: Update Voice Input Screen

**File:** `/apps/mobile/src/screens/samsara/SamsaraVoiceInput.tsx`

Changes:

1. Remove "disabled" banner
2. Use ActiveSamsaraOrb with proper states
3. Wire up speech recognition
4. Handle interruption

```typescript
export const SamsaraVoiceInput: React.FC<Props> = ({ onClose, onCantSpeak }) => {
  const [state, setState] = useState<'idle' | 'listening' | 'processing' | 'speaking'>('idle');
  const voiceService = useRef(new SamsaraVoiceService());

  // Start listening
  const startSession = async () => {
    setState('listening');
    await ExpoSpeechRecognition.start({ language: 'en-AU' });
  };

  // Handle transcription result
  const onSpeechResult = async (transcript: string) => {
    setState('processing');
    await voiceService.current.processUserSpeech(transcript);
    setState('speaking');
  };

  // Handle interruption - user speaks while AI is talking
  const onSpeechStart = () => {
    if (state === 'speaking') {
      voiceService.current.onUserStartedSpeaking();
      setState('listening');
    }
  };

  return (
    <Flex flex={1} bgColor="black">
      <Header onClose={onClose} onHelp={onHelp} />

      <Flex flex={1} justify="center" align="center">
        <ActiveSamsaraOrb
          isListening={state === 'listening'}
          isSpeaking={state === 'speaking'}
          isProcessing={state === 'processing'}
        />
      </Flex>

      <Button
        label="I can't speak now"
        variant="ghost"
        onPress={onCantSpeak}
      />
    </Flex>
  );
};
```

### Phase 4: Environment Variables

**Supabase Dashboard → Edge Functions → Secrets:**

```
OPENAI_API_KEY=sk-...
GEMINI_API_KEY=...  (already exists)
```

### Phase 5: Deploy & Test

```bash
# Deploy the new function
cd /apps/cloud
supabase functions deploy samsara-voice-hybrid

# Test locally first
supabase functions serve samsara-voice-hybrid --env-file .env.local
```

---

## OpenAI TTS Configuration

### Voice Options

| Voice       | Character                | Best For              |
| ----------- | ------------------------ | --------------------- |
| **onyx**    | Deep, grounding male     | ✅ Chosen for Samsara |
| **echo**    | Warm, calm male          | Alternative           |
| **fable**   | British, expressive male | Too theatrical        |
| **nova**    | Warm female              | -                     |
| **shimmer** | Soft female              | -                     |
| **alloy**   | Neutral                  | Too robotic           |

**Chosen:** `onyx` voice at speed `0.8` with `tts-1-hd` model

### Model Options

| Model      | Quality | Latency | Cost         |
| ---------- | ------- | ------- | ------------ |
| `tts-1`    | Good    | ~500ms  | $15/1M chars |
| `tts-1-hd` | Better  | ~800ms  | $30/1M chars |

**Chosen:** `tts-1` (standard) - good quality at half the cost.

### Audio Format

| Format | Size   | Quality | Compatibility  |
| ------ | ------ | ------- | -------------- |
| `mp3`  | Medium | Good    | Universal      |
| `opus` | Small  | Good    | Modern devices |
| `aac`  | Medium | Good    | iOS preferred  |

**Recommendation:** Use `mp3` for compatibility.

---

## Latency Breakdown

| Step                | Time          |
| ------------------- | ------------- |
| STT (on-device)     | ~100ms        |
| Network to Supabase | ~50ms         |
| Gemini API          | ~300ms        |
| OpenAI TTS API      | ~500ms        |
| Network back        | ~50ms         |
| **Total**           | **~1 second** |

This is acceptable for a calming conversation - slight pauses feel natural.

---

## Cost Estimate

| Component                | Cost per 5-min session |
| ------------------------ | ---------------------- |
| Gemini 2.5 Flash         | ~$0.001                |
| OpenAI TTS (~3000 chars) | ~$0.045                |
| **Total**                | **~$0.05**             |

**Monthly (1000 sessions):** ~$50

---

## Files to Create/Modify

### New Files

1. `/apps/cloud/supabase/functions/samsara-voice-hybrid/index.ts` - Main hybrid function

### Modified Files

1. `/apps/mobile/src/services/samsara/samsaraVoiceService.ts` - Update to call hybrid endpoint
2. `/apps/mobile/src/screens/samsara/SamsaraVoiceInput.tsx` - Remove disabled banner, wire up service
3. `/apps/mobile/src/services/samsara/useSamsaraVoice.ts` - Update hook for new flow

### Can Reuse

1. Existing Gemini integration code from `/samsara-voice`
2. Session management logic
3. Samsara system prompt
4. expo-speech-recognition setup
5. ActiveSamsaraOrb component

---

## Testing Plan

### Local Testing

```bash
# 1. Start Supabase locally
cd apps/cloud && supabase start

# 2. Serve the function
supabase functions serve samsara-voice-hybrid --env-file .env.local

# 3. Test with curl
curl -X POST http://localhost:54321/functions/v1/samsara-voice-hybrid \
  -H "Content-Type: application/json" \
  -d '{"transcription": "I am feeling anxious", "isGreeting": false}'

# 4. Run mobile app
cd apps/mobile && npx expo start
```

### Production Testing

1. Deploy function to Supabase
2. Build development client
3. Test full flow on physical device
4. Test interruption behavior
5. Test various network conditions

---

## Rollback Plan

If hybrid approach has issues:

1. Keep `/samsara-voice` (text-only) as fallback
2. "I can't speak now" button switches to text chat
3. Can always fall back to existing text implementation

---

## Summary

| Aspect                  | Value                          |
| ----------------------- | ------------------------------ |
| **Hosting**             | Supabase only (no Railway)     |
| **AI**                  | Gemini 2.5 Flash               |
| **Voice**               | OpenAI TTS (nova)              |
| **STT**                 | expo-speech-recognition (free) |
| **Interruption**        | ✅ Supported                   |
| **Cost**                | ~$0.05 per session             |
| **Latency**             | ~1 second                      |
| **Implementation Time** | ~3-4 hours                     |
