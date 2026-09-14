# Voice AI Tuning Documentation

This document tracks the Samsara voice AI implementation, known issues, and tuning changes.

---

## Current Implementation Overview

### Architecture
- **API**: OpenAI Realtime API via WebSocket
- **Audio Format**: PCM16 @ 24kHz mono
- **Recording**: expo-av `Audio.Recording` streaming every 50ms
- **Playback**: expo-av `Audio.Sound` from temp WAV files
- **VAD**: Server-side (OpenAI) with local pre-filtering

### Key Files
- `apps/mobile/src/services/samsara/samsaraRealtimeService.ts` - Main service
- `apps/mobile/src/screens/samsara/SamsaraVoiceInput.tsx` - UI screen

---

## Known Issues & History

### Issue 1: Volume Too Low
**Symptom**: AI voice is very quiet, hard to hear
**Root Cause**: When `allowsRecordingIOS: true` is set, iOS routes audio through the **earpiece** (phone speaker near ear) instead of the main bottom speaker. This is iOS's default behavior to prevent feedback loops.

**Current workaround**: Comment in code says "use headphones for louder volume"

### Issue 2: Background Noise Detection (False Positives)
**Symptom**: AI thinks user is speaking when it's just ambient noise (AC, traffic, etc.)
**Root Cause**: VAD threshold too sensitive, no local pre-filtering of ambient noise

### Issue 3: Echo/Feedback Loop (Historical)
**Symptom**: When volume was increased, AI would detect its own voice playing through speaker as user input
**Root Cause**: Audio output picked up by microphone, sent back to OpenAI, triggers false "user speaking" events

### Issue 4: Missed User Speech (Historical)
**Symptom**: When background threshold was too high, real user speech was filtered out
**Root Cause**: Overly aggressive noise filtering blocked legitimate quiet speech

### Issue 5: Response Latency Too High
**Symptom**: Long delay between user finishing speaking and AI responding, especially during first breathing exercise
**Root Cause**: Multiple factors (see analysis below)

---

## Original Configuration (Before Tuning)

```typescript
// VAD Settings (line ~527-536)
turn_detection: {
  type: "server_vad",
  threshold: 0.7,
  prefix_padding_ms: 300,
  silence_duration_ms: 600,
}

// Echo Gate (only during playback)
// RMS threshold: 2500 (fixed)
// No ambient noise calibration
// No pre-filtering when AI not speaking
```

---

## Changes Made (Session 1)

### Change 1: Increased VAD Threshold
```typescript
// BEFORE
threshold: 0.7,
prefix_padding_ms: 300,
silence_duration_ms: 600,

// AFTER
threshold: 0.8,        // Higher = requires more confidence it's speech
prefix_padding_ms: 400, // More padding = ensures real speech start
silence_duration_ms: 800, // Longer silence = more certain turn is over
```
**Rationale**: Reduces false positives from background noise

### Change 2: Added Ambient Noise Calibration
```typescript
// NEW - Added to class properties
private ambientNoiseFloor = 800;
private noiseFloorSamples: number[] = [];
private isCalibrating = true;

// NEW - In streamAudioToOpenAI()
// First 500ms (10 samples) calibrates noise floor
// Sets threshold at 1.5x the 90th percentile of ambient noise
// Minimum floor of 800 RMS
```
**Rationale**: Adapts to user's environment (quiet room vs noisy cafe)

### Change 3: Added Ambient Noise Gate
```typescript
// NEW - Filters audio BEFORE sending to OpenAI (even when AI not playing)
if (!this.isPlayingAudio && rms < this.ambientNoiseFloor) {
  return; // Skip ambient noise
}
```
**Rationale**: Prevents background noise from reaching server VAD

### Change 4: Increased Echo Threshold
```typescript
// BEFORE
if (rms < 2500) { return; }

// AFTER
const echoThreshold = Math.max(3000, this.ambientNoiseFloor * 3);
if (rms < echoThreshold) { return; }
```
**Rationale**: With speaker output, echo is louder than earpiece; requires louder voice to interrupt

---

## Implemented Improvements

### ✅ Volume Increase (Route to Speaker) - DONE

**Goal**: Play AI voice through main speaker instead of earpiece

**Implementation**:
```typescript
// In playAudioResponse() - switch to speaker mode
await Audio.setAudioModeAsync({
  allowsRecordingIOS: false,  // Routes to speaker
  playsInSilentModeIOS: true,
});

// Play audio through speaker...

// In cleanupPlayback() - restore recording mode
await Audio.setAudioModeAsync({
  allowsRecordingIOS: true,  // Back to recording
  playsInSilentModeIOS: true,
});
```

**Echo Mitigation**: Echo threshold set to 3.5x noise floor (min 3500 RMS)
- User can interrupt with slightly-raised voice during playback
- Balances echo filtering with natural interrupt ability

### ✅ Background Noise Reduction - DONE

**Implementation**:
- Ambient noise calibration (first 500ms calibrates to environment)
- Noise gate filters audio below threshold before sending to OpenAI
- VAD threshold increased to 0.8

### ✅ Response Latency Reduction - DONE

**Implementation**:
- Reduced silence_duration_ms from 800ms → 600ms
- Relying on local noise filtering instead of longer silence confirmation

---

## Future Improvements (If Needed)

### Further Background Noise Reduction

**Approach 1**: Increase calibration period
- Current: 500ms (10 samples)
- Could increase to 1000ms (20 samples) for more stable baseline

**Approach 2**: Running noise floor adjustment
- Track noise during silence periods
- Slowly adjust threshold based on environment changes

### Further Latency Reduction

**Approach 1**: Reduce streaming interval
```typescript
// Current: 50ms, could try 30ms
setInterval(() => this.streamAudioToOpenAI(), 30);
```

**Approach 2**: Pre-warm connection
- Start WebSocket on app launch instead of screen mount
- Bigger architectural change

---

## Tuning Parameters Reference

| Parameter | Location | Current | Range | Effect |
|-----------|----------|---------|-------|--------|
| `threshold` | turn_detection | 0.8 | 0.0-1.0 | VAD confidence required |
| `prefix_padding_ms` | turn_detection | 400 | 0-1000 | Audio kept before speech detected |
| `silence_duration_ms` | turn_detection | 600 | 0-2000 | Silence needed to end turn |
| `ambientNoiseFloor` | local | calibrated (min 800) | 500-2000 | RMS below this = noise |
| `echoThreshold` | local | 3.5x noise floor (min 3500) | 3000-8000 | RMS needed to interrupt during speaker playback |
| Stream interval | setInterval | 50ms | 20-100 | How often audio sent |
| `allowsRecordingIOS` | playback | false | true/false | false = speaker, true = earpiece |

---

## Testing Checklist

### Volume Test
- [ ] AI voice audible without headphones
- [ ] Volume comfortable at arm's length
- [ ] No distortion at max volume

### Background Noise Test
- [ ] Silent room: AI doesn't false-trigger
- [ ] AC/fan running: AI doesn't false-trigger
- [ ] Outdoor/traffic: AI doesn't false-trigger
- [ ] TV in background: AI doesn't false-trigger

### Echo Test
- [ ] AI doesn't detect its own voice as user
- [ ] No feedback loop when speaking over AI
- [ ] Clean interruption when user speaks loudly

### Speech Detection Test
- [ ] Quiet speech detected (whisper-level)
- [ ] Normal speech detected reliably
- [ ] No words cut off at start of utterance
- [ ] No words cut off at end of utterance

### Latency Test
- [ ] Time from user stop speaking to AI starts: < 1.5s
- [ ] First breathing exercise transition: smooth
- [ ] Interrupt response time: < 500ms

---

## Rollback Instructions

### Rollback Volume (Speaker → Earpiece)
If echo is too bad, revert to earpiece mode:
```typescript
// In playAudioResponse(), remove the speaker mode switch:
// DELETE: await Audio.setAudioModeAsync({ allowsRecordingIOS: false, ... });

// In cleanupPlayback(), remove:
// DELETE: await this.restoreRecordingMode();

// Also reduce echo threshold back to:
const echoThreshold = Math.max(3000, this.ambientNoiseFloor * 3);
```

### Rollback All (Full Original Settings)
```typescript
// VAD Settings
turn_detection: {
  type: "server_vad",
  threshold: 0.7,
  prefix_padding_ms: 300,
  silence_duration_ms: 600,
}

// Remove ambient noise calibration (delete these properties)
private ambientNoiseFloor = 800;
private noiseFloorSamples: number[] = [];
private isCalibrating = true;

// Restore simple echo gate (in streamAudioToOpenAI)
if (this.isPlayingAudio) {
  const rms = this.calculateRMS(audioData);
  if (rms < 2500) {
    this.lastFileSize = fileSize;
    return;
  }
}

// Remove ambient noise gate (delete this block)
if (!this.isPlayingAudio && rms < this.ambientNoiseFloor) {
  return;
}

// Remove speaker mode switching from playAudioResponse()
// Remove restoreRecordingMode() method
```

---

## Session Log

### 2024-XX-XX (Current Session)

**Round 1 - Background Noise Reduction:**
- Increased VAD threshold 0.7 → 0.8
- Increased prefix_padding_ms 300 → 400
- Increased silence_duration_ms 600 → 800
- Added ambient noise calibration system (first 500ms calibrates to environment)
- Added ambient noise gate (pre-filtering before sending to OpenAI)
- Increased echo threshold to dynamic (3x noise floor, min 3000)

**Round 2 - Latency Reduction:**
- Reduced silence_duration_ms 800 → 600 (rely on local noise filtering instead)

**Round 3 - Volume Increase (Speaker Mode):**
- Modified `playAudioResponse()` to switch to speaker mode before playback
- Set `allowsRecordingIOS: false` during playback → routes to main speaker
- Added `restoreRecordingMode()` to switch back after playback
- Increased echo threshold for speaker: 5x noise floor, min 5000 RMS
- Recording stream continues during playback for interrupt detection
- User must speak loudly to interrupt (deliberate action, not echo)

**Current Configuration:**
```typescript
// VAD Settings
turn_detection: {
  type: "server_vad",
  threshold: 0.8,
  prefix_padding_ms: 400,
  silence_duration_ms: 600,  // Reduced for faster response
}

// Echo Gate (during speaker playback)
echoThreshold = Math.max(3500, ambientNoiseFloor * 3.5)

// Ambient Noise Gate (when not playing)
if (rms < ambientNoiseFloor) skip;

// Audio Mode
- During playback: allowsRecordingIOS: false (speaker)
- After playback: allowsRecordingIOS: true (recording)
```

**Status**: All three improvements implemented
- ✅ Background noise reduction (ambient calibration + noise gate)
- ✅ Latency reduction (silence_duration 800→600ms)
- ✅ Volume increase (speaker mode with aggressive echo filtering)
