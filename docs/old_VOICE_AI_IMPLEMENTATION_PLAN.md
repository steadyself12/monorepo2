# Samsara Live Voice AI Implementation Plan

## Summary

The live streaming voice AI is **already 90% built** but never deployed. The fix requires:

1. Deploy existing WebSocket proxy server to Railway
2. Update SamsaraVoiceInput screen to use existing VoiceOrb component
3. Configure production WebSocket URL

## Current State

| Component                   | Status                     | Location                                                 |
| --------------------------- | -------------------------- | -------------------------------------------------------- |
| WebSocket Proxy Server      | ✅ Built, ❌ Not deployed  | `/server/`                                               |
| Client Hook (useGeminiLive) | ✅ Complete                | `/apps/mobile/src/hooks/useGeminiLive.ts`                |
| Audio Player                | ✅ Complete                | `/apps/mobile/src/utils/audioPlayer.ts`                  |
| VoiceOrb Component          | ✅ Complete                | `/apps/mobile/src/components/VoiceOrb.tsx`               |
| SamsaraVoiceInput Screen    | ❌ Shows "disabled" banner | `/apps/mobile/src/screens/samsara/SamsaraVoiceInput.tsx` |

**Why it's not working:** Server not deployed, screen not integrated with VoiceOrb.

---

## Implementation Options

### Option A: Pure Gemini Live (Current Implementation)

**Architecture:**

```
User speaks → expo-speech-recognition → WebSocket → Gemini Live API → Audio response
```

**Pros:**

- Already built
- Single provider
- Lower latency (all-in-one)

**Cons:**

- Voice quality is mediocre/robotic
- Limited voice customization
- Not ideal for warm, empathetic persona

### Option B: Hybrid (Gemini Brain + ElevenLabs Voice) - RECOMMENDED

**Architecture:**

```
User speaks → expo-speech-recognition → Gemini API (text) → ElevenLabs TTS → Audio
```

**Pros:**

- Highest quality voice (ElevenLabs is industry-leading)
- Fully customizable voice (can create custom "Samsara" voice)
- Warm, human, empathetic tone possible
- Can fine-tune pitch, stability, similarity

**Cons:**

- Slightly higher latency (~500ms more)
- Two API costs (Gemini + ElevenLabs)
- More complex architecture

### Option C: OpenAI Realtime API

**Architecture:**

```
User speaks → WebSocket → OpenAI Realtime API → Audio response
```

**Pros:**

- Good voice quality
- True real-time streaming
- Interruption support

**Cons:**

- Newer API (less battle-tested)
- OpenAI pricing
- Less voice customization than ElevenLabs

---

## Deployment Options

| Option                 | Pros                         | Cons        | Best For   |
| ---------------------- | ---------------------------- | ----------- | ---------- |
| **Railway**            | Already configured, easy     | Cold starts | Quick MVP  |
| **Fly.io**             | Fast, edge deployment        | More setup  | Production |
| **Render**             | Simple, good free tier       | Cold starts | Budget     |
| **VPS (DigitalOcean)** | No cold starts, full control | Maintenance | Scale      |

---

## Implementation Steps (Option A - Gemini Live)

### Phase 1: Deploy WebSocket Proxy to Railway

```bash
cd /Users/ishitagupta/monorepo/server
npm install -g @railway/cli
railway login
railway init
railway up
```

Then in Railway Dashboard:

- Set `GEMINI_API_KEY` environment variable
- Generate public domain (Settings → Networking)
- Note the URL: `wss://your-app.railway.app`

### Phase 2: Configure Mobile App

Update `/apps/mobile/.env`:

```
EXPO_PUBLIC_WS_URL=wss://your-railway-domain.railway.app
```

### Phase 3: Integrate VoiceOrb into SamsaraVoiceInput

**File:** `/apps/mobile/src/screens/samsara/SamsaraVoiceInput.tsx`

Changes:

1. Import `VoiceOrb` from `@/components/VoiceOrb`
2. Replace `ActiveSamsaraOrb` + disabled banner with `VoiceOrb`
3. Add connection state handling
4. Add fallback to text chat on error
5. Wire up onClose/onHelp callbacks

### Phase 4: Voice Quality Tuning

**File:** `/server/src/geminiLive.ts`

Current voice: `Aoede`

Available Gemini voices:

- **Aoede** - Melodic, warm (current)
- **Leda** - Softer, nurturing
- **Kore** - Gentle, supportive
- **Puck** - Clear, professional (default)
- **Charon** - Deeper
- **Fenrir** - Masculine
- **Orus** - Neutral
- **Zephyr** - Light

### Phase 5: Error Handling & Fallback

In SamsaraVoiceInput, add:

- Connection timeout indicator (show after 5s)
- "Having trouble connecting? Try text chat" button
- Auto-fallback to text after 3 failed reconnection attempts
- Network status listener for offline detection

---

## Implementation Steps (Option B - Hybrid with ElevenLabs)

### Phase 1: Set Up ElevenLabs

1. Create account at elevenlabs.io
2. Get API key
3. Either:
   - Use pre-made voice (e.g., "Rachel" - warm female, "Adam" - calm male)
   - Create custom "Samsara" voice with voice cloning

### Phase 2: Create ElevenLabs Edge Function

Create `/apps/cloud/supabase/functions/tts-elevenlabs/index.ts`:

- Receives text from Gemini response
- Calls ElevenLabs streaming API
- Returns audio stream

### Phase 3: Update Voice Service

Modify flow:

1. User speaks → STT transcription
2. Send text to Gemini (samsara-voice function)
3. Get text response
4. Stream to ElevenLabs TTS
5. Play audio response

### Phase 4: Optimize for Low Latency

- Use ElevenLabs streaming endpoint
- Start playing audio before full response
- Chunk responses for faster time-to-first-audio

---

## Voice Quality Comparison

| Provider             | Warmth | Natural | Customizable | Latency |
| -------------------- | ------ | ------- | ------------ | ------- |
| Gemini Live          | 5/10   | 6/10    | Limited      | ~300ms  |
| ElevenLabs           | 9/10   | 9/10    | Excellent    | ~500ms  |
| OpenAI Realtime      | 7/10   | 8/10    | Moderate     | ~400ms  |
| expo-speech (device) | 4/10   | 5/10    | Limited      | ~50ms   |

---

## Architecture Diagram (Option A)

```
Mobile App (Expo)
    │
    ├── SamsaraVoiceInput (screen)
    │       │
    │       └── VoiceOrb (component)
    │               │
    │               └── useGeminiLive (hook)
    │                       │
    │                       └── WebSocket
    │                               │
    ▼                               ▼
expo-av (audio)         Railway WebSocket Proxy
                                │
                                └── Gemini Live API
                                    (wss://generativelanguage.googleapis.com)
```

## Architecture Diagram (Option B - Hybrid)

```
Mobile App (Expo)
    │
    ├── SamsaraVoiceInput (screen)
    │       │
    │       ├── expo-speech-recognition (STT)
    │       │
    │       └── Audio Player (expo-av)
    │               ▲
    │               │ audio stream
    │               │
    ▼               │
Supabase Edge Functions
    │
    ├── /samsara-voice (Gemini AI)
    │       │
    │       └── text response
    │               │
    │               ▼
    └── /tts-elevenlabs (Voice)
            │
            └── audio stream
```

---

## Estimated Effort

### Option A (Gemini Live)

| Task                           | Time       |
| ------------------------------ | ---------- |
| Deploy server to Railway       | 15 min     |
| Configure .env                 | 5 min      |
| Integrate VoiceOrb into screen | 30 min     |
| Add fallback handling          | 20 min     |
| Testing & tuning               | 30 min     |
| **Total**                      | ~1.5 hours |

### Option B (Hybrid with ElevenLabs)

| Task                         | Time     |
| ---------------------------- | -------- |
| Set up ElevenLabs account    | 10 min   |
| Create TTS edge function     | 1 hour   |
| Integrate into voice service | 1 hour   |
| Update UI for streaming      | 30 min   |
| Testing & tuning             | 1 hour   |
| **Total**                    | ~4 hours |

---

## Recommendation

**For MVP/Testing:** Use Option A (Gemini Live) - it's already built, just deploy and test.

**For Production Quality:** Use Option B (Hybrid with ElevenLabs) - significantly better voice quality for a mental health companion where warmth matters.

**Compromise:** Start with Option A to validate the flow, then upgrade to Option B for production launch.
