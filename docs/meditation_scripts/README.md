# Meditation Scripts - 33 Day Program

## Overview

This folder contains 33 unique meditation scripts for the SteadySelf Managing Anxiety program.

| Week | Days  | Theme        | File                     |
| ---- | ----- | ------------ | ------------------------ |
| 1    | 1-7   | Foundation   | `week-1-foundation.md`   |
| 2    | 8-14  | Building     | `week-2-building.md`     |
| 3    | 15-21 | Intermediate | `week-3-intermediate.md` |
| 4    | 22-28 | Advanced     | `week-4-advanced.md`     |
| 5    | 29-33 | Mastery      | `week-5-mastery.md`      |

## Script Details

- **Duration:** 3 minutes each (~300-330 words)
- **Total:** 33 unique scripts
- **Pace:** ~100 words per minute (slow, calming)

## Voice Specifications

### Character

- **Gender:** Male
- **Age:** 45-60 years old (wise, mature)
- **Tone:** Warm, calming, reassuring, gentle
- **Pace:** Slow and deliberate
- **Feel:** Like a kind mentor guiding you through a peaceful journey

### Reading Instructions

- **Pauses:** Where you see `...` pause for 2-3 seconds
- **Breathing cues:** When script says "breathe in/out" - pause to allow listener to follow
- **Flow:** Keep sentences connected smoothly, no rushed transitions

## Generating Audio with ElevenLabs

### Recommended Settings

- **Voice:** "Adam" or "Antoni" (both are male, calming)
- **Model:** Eleven Multilingual v2 (best quality)
- **Stability:** 0.75 (consistent, calm)
- **Clarity + Similarity Enhancement:** 0.65
- **Style:** 0.35 (more stable/calm, less expressive)

### Steps

1. **Sign up** for ElevenLabs Creator plan ($22/month)
   - Provides 100,000 characters/month
   - All 33 scripts ≈ 55,000 characters

2. **For each script:**
   - Copy the meditation text (exclude the headers/metadata)
   - Paste into ElevenLabs text-to-speech
   - Generate audio
   - Download as MP3 or M4A

3. **File naming convention:**

   ```
   day-01-introduction-to-stillness.m4a
   day-02-breath-awareness-basics.m4a
   day-03-body-scan-basics.m4a
   ...
   day-33-journey-complete.m4a
   ```

4. **Optimize files (optional):**
   - Convert to AAC 64kbps for smaller file size
   - Use ffmpeg: `ffmpeg -i input.mp3 -c:a aac -b:a 64k output.m4a`

5. **Upload to Supabase Storage:**
   - Create bucket: `meditations`
   - Upload all 33 files
   - Set bucket to public or use signed URLs

## Estimated Costs

| Item                         | Cost    |
| ---------------------------- | ------- |
| ElevenLabs Creator (1 month) | $22     |
| Supabase Storage (free tier) | $0      |
| **Total**                    | **$22** |

## File Sizes (Estimated)

| Format      | Per File | All 33 |
| ----------- | -------- | ------ |
| MP3 128kbps | ~2.8 MB  | ~92 MB |
| AAC 64kbps  | ~1.4 MB  | ~46 MB |

Both fit well within Supabase free tier (1 GB).

## Script Themes by Day

### Week 1: Foundation

1. Introduction to Stillness - First encounter with meditation
2. Breath Awareness Basics - Anchoring to the breath
3. Body Scan Basics - Introduction to body awareness
4. Present Moment Awareness - Anchoring to the now
5. Gentle Body Scan - Deeper body relaxation
6. Breath Awareness - Deepening breath connection
7. Week One Integration - Celebrating first week

### Week 2: Building

8. Deepening Stillness - Going deeper into meditation
9. Full Body Awareness - Comprehensive body scan
10. Safe Place Visualization - Creating inner sanctuary
11. Calming the Mind - Finding peace within
12. Tension Release - Letting go of physical tension
13. Inner Calm Visualization - Visualizing calm center
14. Two Week Reflection - Celebrating progress

### Week 3: Intermediate

15. Self-Compassion Practice - Kindness toward yourself
16. Deep Body Scan - Thorough relaxation
17. Loving Kindness - Compassion for self and others
18. Mountain Visualization - Being steady like a mountain
19. Ocean Breath - Flowing with rhythm
20. Expanding Compassion - Widening circle of care
21. Three Week Milestone - Celebrating three weeks

### Week 4: Advanced

22. Working with Emotions - Observing without judgment
23. Healing Light Visualization - Visualizing healing energy
24. Anxiety Release - Letting go of worry
25. Self-Forgiveness - Forgiving yourself
26. Deep Stillness - Profound inner peace
27. Gratitude Meditation - Cultivating appreciation
28. Four Week Achievement - Celebrating one month

### Week 5: Mastery

29. Advanced Body Awareness - Deep somatic meditation
30. Emotional Freedom - Releasing what no longer serves
31. Deep Rest - Profound restoration
32. Complete Integration - Bringing everything together
33. Journey Complete - Celebrating transformation

## Next Steps After Audio Generation

1. Upload files to Supabase Storage
2. Update `media_url` in `exercise_library` table for each meditation
3. Update `MeditationPlaying.tsx` to use `expo-av` instead of `expo-speech`
4. Add caching logic for offline playback

## Alternative: Other TTS Services

| Service          | Quality | Cost for 33 scripts   |
| ---------------- | ------- | --------------------- |
| ElevenLabs       | ★★★★★   | $22                   |
| Play.ht          | ★★★★☆   | ~$20                  |
| Amazon Polly     | ★★★☆☆   | ~$0.50                |
| Google Cloud TTS | ★★★★☆   | Free (under 1M chars) |
| OpenAI TTS       | ★★★★★   | ~$8                   |

ElevenLabs recommended for most natural, meditation-appropriate voices.
