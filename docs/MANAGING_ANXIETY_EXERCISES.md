# Managing Anxiety - Exercise & Progress System

This document explains the 4 core exercises in the Managing Anxiety flow and how progress is tracked across the 33-day program.

---

## Overview

The Managing Anxiety feature is a **33-day structured program** designed to help users build anxiety management skills through daily practice. Each day, users complete 4 exercises that progressively increase in complexity as the program advances.

**Program Structure:**

- **Total Duration:** 33 days
- **Daily Exercises:** 4 (all 4 must be completed to mark the day as done)
- **Difficulty Progression:** Beginner (Days 1-14) → Intermediate (Days 15-28) → Advanced (Days 29-33)

---

## The 4 Exercises

### 1. Micro-Journaling

**Purpose:** Build self-awareness through daily reflective writing with guided prompts.

**How It Works:**

1. User sees a "question of the day" with a highlighted keyword (e.g., "What are you **grateful** for today?")
2. User types their response in a free-form text input
3. Upon submission, user can choose to save or discard their entry
4. Completion shows an encouraging quote related to the prompt

**Configuration (from `exercise_library.journaling_config`):**

```json
{
  "promptType": "single",
  "question": "What are you",
  "highlightedWord": "grateful",
  "suffix": "for today?",
  "quote": "It's easy to miss the quiet good things. Today you noticed them."
}
```

**33-Day Progression:**
| Week | Theme | Example Prompts |
|------|-------|-----------------|
| 1 | Gratitude & Awareness | Grateful for, present moment, comfort |
| 2 | Emotions & Acceptance | Emotional weather, letting go, self-compassion |
| 3 | Relationships & Connection | Support system, boundaries, forgiveness |
| 4 | Purpose & Values | Core values, meaningful moments, future self |
| 5 | Integration & Resilience | Strength recognition, celebration, wisdom |

**Data Captured:**

- Journal entry text (stored in `journal_entries` table)
- Word count
- Tags (e.g., `managing_anxiety`, `day_15`)
- Optional AI-generated summary

---

### 2. Breathing Exercises (Box Breathing)

**Purpose:** Activate the parasympathetic nervous system through controlled breathing patterns.

**How It Works:**

1. User sees an intro screen explaining the technique
2. Animated box visualization guides the breathing:
   - **Inhale** (one side of box draws)
   - **Hold** (second side draws)
   - **Exhale** (third side draws)
   - **Hold** (fourth side draws)
3. Haptic feedback pulses at each phase transition
4. Cycle count tracks progress (default: 3-4 cycles)
5. Completion screen with affirmation

**Configuration (from `exercise_library.breathing_config`):**

```json
{
  "pattern": "box",
  "inhale": 4,
  "hold1": 4,
  "exhale": 4,
  "hold2": 4,
  "cycles": 3,
  "haptics": true
}
```

**33-Day Progression:**
| Day Range | Pattern | Phase Duration | Cycles |
|-----------|---------|----------------|--------|
| 1-7 | Box | 4-4-4-4 seconds | 3 |
| 8-14 | Box | 4-4-4-4 seconds | 4 |
| 15-21 | Relaxing | 4-2-6-2 seconds (longer exhale) | 4 |
| 22-28 | Box | 5-5-5-5 seconds | 4 |
| 29-33 | Master | 6-6-6-6 seconds | 4 |

**Data Captured:**

- Number of cycles completed
- Duration
- Haptics enabled/disabled

---

### 3. Guided Meditation

**Purpose:** Cultivate mindfulness and inner calm through guided meditation sessions.

**How It Works:**

1. User sees intro screen with meditation title and duration
2. Meditation playback screen with:
   - Play/pause control
   - Progress bar showing elapsed time
   - Total duration indicator
   - Current meditation text displayed on screen
3. Text-to-speech (expo-speech) reads meditation scripts aloud
4. Auto-starts when screen opens, pauses when app backgrounds
5. Completion screen upon finishing

**Audio Implementation:**

- Uses `expo-speech` for text-to-speech playback
- Meditation scripts are organized by category (body_scan, breath_focus, visualization, loving_kindness, anxiety_release, deep_rest)
- Each script is divided into segments that are spoken sequentially
- Users can skip forward/backward by 10 seconds

**Configuration (from `exercise_library.meditation_config`):**

```json
{
  "type": "meditation",
  "category": "body_scan",
  "narrator": "calm_female"
}
```

**33-Day Progression:**
| Day Range | Categories | Duration |
|-----------|------------|----------|
| 1-7 | breath_focus, body_scan | 3-6 min |
| 8-14 | body_scan, visualization, breath_focus | 6-8 min |
| 15-21 | loving_kindness, body_scan, visualization | 8-10 min |
| 22-28 | anxiety_release, visualization, loving_kindness | 10-12 min |
| 29-33 | body_scan, anxiety_release, deep_rest, loving_kindness | 12-15 min |

_All 33 days have unique meditation exercises with progressive duration and complexity._

**Data Captured:**

- Meditation completed (boolean)
- Duration listened
- Type/category

---

### 4. Reframe & Refocus (5-4-3-2-1 Grounding)

**Purpose:** Interrupt anxious thought patterns by anchoring to sensory present-moment awareness.

**How It Works:**

1. User sees intro screen explaining the 5-4-3-2-1 technique
2. **5 input screens** - one for each sense:
   - Name **5 things you can SEE**
   - Name **4 things you can FEEL**
   - Name **3 things you can HEAR**
   - Name **2 things you can SMELL**
   - Name **1 thing you can TASTE**
3. User types items (comma-separated allowed)
4. **2 review screens** - displays what user entered for first two senses
5. Completion screen with affirmation

**Configuration (from `exercise_library.reframe_config`):**

```json
{
  "technique": "5-4-3-2-1",
  "senses": ["see", "feel", "hear", "smell", "taste"],
  "counts": [5, 4, 3, 2, 1]
}
```

**Visual Flow:**

```
Step 1: Input SEE (5 items)
Step 2: Input FEEL (4 items)
Step 3: Input HEAR (3 items)
Step 4: Input SMELL (2 items)
Step 5: Input TASTE (1 item)
Step 6: Review SEE items
Step 7: Review FEEL items
Complete
```

**Data Captured:**

- All grounding items entered (per sense)
- Full JSON structure: `{ see: [...], feel: [...], hear: [...], smell: [...], taste: [...] }`

---

## Progress Tracking System

### User-Level Progress (`users.program_progress`)

Stored as JSONB in the users table:

```json
{
  "currentDay": 15,
  "completedDays": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
  "startedAt": "2026-01-01T10:00:00Z",
  "lastActivityAt": "2026-01-15T09:30:00Z",
  "isActive": true,
  "completedAt": null,
  "streak": 7,
  "longestStreak": 14,
  "totalExercisesCompleted": 56,
  "favoriteExerciseType": "breathing"
}
```

### Activity-Level Tracking (`activity_log` table)

Each exercise completion creates a record:

| Field                 | Description                                        |
| --------------------- | -------------------------------------------------- |
| `activity_type`       | `journaling`, `breathing`, `meditation`, `reframe` |
| `started_at`          | When user began the exercise                       |
| `ended_at`            | When user completed the exercise                   |
| `duration_ms`         | Time spent on exercise                             |
| `completed`           | Boolean - did they finish?                         |
| `program_day`         | Which day of 33-day program                        |
| `is_program_activity` | True for Managing Anxiety exercises                |
| `activity_data`       | Type-specific JSON (see below)                     |
| `outcome`             | `completed`, `abandoned`, `interrupted`            |
| `user_rating`         | Optional 1-5 rating                                |

**Activity Data by Type:**

```json
// Journaling
{
  "wordCount": 47,
  "journalEntryId": "uuid"
}

// Breathing
{
  "cycles": 4,
  "pattern": "box",
  "inhale": 4,
  "exhale": 4,
  "hold1": 4,
  "hold2": 4
}

// Meditation
{
  "type": "meditation",
  "category": "body_scan",
  "title": "Body Scan Basics",
  "durationMinutes": 5
}

// Reframe
{
  "groundingItems": {
    "see": ["lamp", "window", "book", "plant", "clock"],
    "feel": ["chair", "keyboard", "floor", "warm air"],
    "hear": ["fan", "typing", "birds"],
    "smell": ["coffee", "candle"],
    "taste": ["tea"]
  }
}
```

### Progress Flow

```
User opens Managing Anxiety → MAHome screen shows:
  - Current day (e.g., "Day 15 of 33")
  - 4 exercise cards
  - "Completed (X/4)" button (tracks today's completed exercises)

User taps exercise card → startActivity() called:
  - Creates activity_log record
  - Sets started_at timestamp
  - Tracks context and program_day

User completes exercise → completeActivity() called:
  - Sets ended_at, duration_ms
  - Stores activity_data (type-specific JSON)
  - Marks completed = true
  - Updates local completedExercises Set

When completedExercises.size >= 4 → completeDay() called:
  - Updates users.program_progress
  - Adds day to completedDays array
  - Updates streak counters
  - Increments currentDay

All 4 exercises done → Day marked complete:
  - User sees "Completed (4/4)"
  - Button enables to proceed to next day
  - completedExercises resets when currentDay changes
```

### Key API Functions

| Function                                    | Purpose                                     |
| ------------------------------------------- | ------------------------------------------- |
| `useProgram().startProgram()`               | Initialize the 33-day program               |
| `useProgram().completeDay(dayNumber)`       | Mark a day as completed                     |
| `useActivities().startActivity()`           | Begin tracking an exercise                  |
| `useActivities().completeActivity()`        | Finish and record an exercise               |
| `useExercises(dayNumber)`                   | Fetch exercise configs for a specific day   |
| `get_daily_exercises(day_number)`           | SQL function to get all exercises for a day |
| `get_daily_journaling_question(day_number)` | SQL function to get journaling prompt       |
| `get_daily_breathing_config(day_number)`    | SQL function to get breathing settings      |
| `get_daily_meditation(day_number)`          | SQL function to get meditation details      |

---

## Completion Criteria

### Daily Completion

- All 4 exercises must be completed
- Order doesn't matter
- UI shows progress as "Completed (X/4)"
- Button enables only when X = 4

### Program Completion

- Complete all 33 days
- `program_progress.completedAt` timestamp set
- `program_progress.isActive` set to false
- User transitions to aftercare/maintenance mode

### Streak Tracking

- Increments when consecutive days completed
- Resets if a day is missed
- `longestStreak` preserves all-time best
- Used for motivation and gamification

---

## Database Tables Involved

1. **`users`** - Program progress JSONB
2. **`exercise_library`** - Exercise content and configurations
3. **`activity_log`** - Individual exercise completions
4. **`journal_entries`** - Saved journaling content
5. **`user_preferences`** - Haptics, audio settings

---

## Future Considerations

- **Offline Support:** `is_offline_available` flag on exercises
- **Personalization:** Track `favoriteExerciseType` and `mostEffectiveExercise`
- **AI Integration:** Journal summaries, personalized prompts
- **Reminders:** Daily check-in notifications at preferred time
