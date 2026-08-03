/**
 * Managing Anxiety Flow
 *
 * Complete flow for managing anxiety exercises
 * Handles navigation between MAHome and all exercise types
 * Connected to backend for progress tracking
 */
import React, { useState, useEffect, useRef } from "react";
import { View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import {
  MAHome,
  BreathingStart,
  BreathingAnimation,
  BreathingComplete,
  JournalingStart,
  JournalingInput,
  JournalingComplete,
  MeditationStart,
  MeditationPlaying,
  MeditationComplete,
  AffirmationsStart,
  AffirmationsPractice,
  ReflectionJar,
} from "./managingAnxiety";
import { LoadingScreen } from "../components/LoadingScreen";
import {
  useUser,
  useProgram,
  useActivities,
  useJournal,
  useExercises,
} from "../services/hooks";
import type { JournalEntry } from "../services/api";
import { colors } from "../primitives";
import { supabaseUrl } from "../../constants/supabase";
import { track } from "../../lib/amplitude";

// ============================================
// TYPES
// ============================================
type MAScreen =
  | "home"
  | "breathingStart"
  | "breathingAnimation"
  | "breathingComplete"
  | "reflectionJar"
  | "reflectionJarDetail"
  | "journalingStart"
  | "journalingInput"
  | "journalingComplete"
  | "meditationStart"
  | "meditationPlaying"
  | "meditationComplete"
  | "affirmationsStart"
  | "affirmationsPractice";

export interface ManagingAnxietyFlowProps {
  /** Called when user exits the flow */
  onExit?: () => void;
  /** Initial screen to show */
  initialScreen?: MAScreen;
}

// ============================================
// MANAGING ANXIETY FLOW COMPONENT
// ============================================
export const ManagingAnxietyFlow: React.FC<ManagingAnxietyFlowProps> = ({
  onExit,
  initialScreen = "home",
}) => {
  const [currentScreen, setCurrentScreen] = useState<MAScreen>(initialScreen);

  // Backend hooks for data
  const { profile } = useUser();
  const { progress, startProgram, completeDay } = useProgram();
  const {
    startActivity,
    completeActivity,
    currentActivity,
    getCompletedForDay,
  } = useActivities();
  const { createEntry, updateEntry, getEntryByProgramDay } = useJournal();

  // Track which exercises are completed today
  const [completedExercises, setCompletedExercises] = useState<Set<string>>(
    new Set(),
  );
  const loadedDayRef = useRef<number | null>(null);
  const isLoadingRef = useRef(false); // Prevent duplicate API calls during loading

  // State for journaling flow
  const [journalingText, setJournalingText] = useState<string>("");
  const [journalEntryId, setJournalEntryId] = useState<string | null>(null);
  const [isEditingJournal, setIsEditingJournal] = useState(false);
  // Reflection Jar: the entry the user tapped in the library, shown in the
  // fancy reflection card (with share).
  const [selectedEntry, setSelectedEntry] = useState<JournalEntry | null>(null);

  // Derived state from backend - use first name only
  const getFirstName = (fullName: string | null | undefined): string => {
    if (!fullName) return "Friend";
    const firstName = fullName.trim().split(/\s+/)[0];
    return firstName || "Friend";
  };
  const userName = getFirstName(profile?.display_name);
  const currentDay = progress?.currentDay || 1;
  const totalDays = 33;
  // completedCount shows how many exercises done TODAY (not total days)
  const todayCompletedCount = completedExercises.size;

  // Fetch daily exercises based on current day
  const { exercises } = useExercises(currentDay);

  // Exercise configurations from backend
  const journalingConfig = exercises?.journaling;
  const breathingConfig = exercises?.breathing;
  const meditationExercise = exercises?.meditation;

  // Auto-start program if user hasn't started yet
  useEffect(() => {
    if (progress && !progress.startedAt) {
      startProgram().catch((err) => __DEV__ && console.error(err));
    }
  }, [progress, startProgram]);

  // Track program day when entering flow
  useEffect(() => {
    track("Program_DayStarted", { day: currentDay, total_days: totalDays });
  }, []);

  // Load completed exercises from backend when day changes
  // Also ensures completeDay() is called if all 4 exercises are done but day wasn't marked complete
  useEffect(() => {
    // Skip if we've already loaded for this exact day or currently loading
    if (loadedDayRef.current === currentDay || isLoadingRef.current) return;

    const previousDay = loadedDayRef.current;
    isLoadingRef.current = true; // Mark as loading to prevent duplicate calls

    const loadCompletedExercises = async () => {
      try {
        const completed = await getCompletedForDay(currentDay);
        const completedSet = new Set(completed);

        // Only update state after we have data (prevents flicker)
        loadedDayRef.current = currentDay;

        if (previousDay !== null && previousDay !== currentDay) {
          // Day actually changed - start fresh with DB data for new day
          setCompletedExercises(completedSet);
        } else {
          // Same day or initial load - merge DB data with local state (never reduce count)
          setCompletedExercises((prev) => {
            const merged = new Set(prev);
            completed.forEach((type) => merged.add(type));
            return merged;
          });
        }

        // CRITICAL FIX: If all 4 exercises are done but day not marked complete, fix it now
        // This handles the case where completeDay() failed or app closed before it completed
        if (completedSet.size >= 4 && progress?.currentDay === currentDay) {
          const completedDays = progress?.completedDays || [];
          const isDayAlreadyComplete = completedDays.includes(currentDay);

          if (!isDayAlreadyComplete) {
            if (__DEV__) {
              console.log(`[ManagingAnxiety] All 4 exercises done for day ${currentDay} but not marked complete - fixing...`);
            }
            await completeDay(currentDay);
          }
        }
      } catch (error) {
        if (__DEV__)
          console.error("Failed to load completed exercises:", error);
        // Mark as loaded even on error to prevent infinite retries
        loadedDayRef.current = currentDay;

        // On error: if new day, start empty; if same day, keep current state
        if (previousDay !== null && previousDay !== currentDay) {
          setCompletedExercises(new Set());
        }
        // Same day error: do nothing, keep current state
      } finally {
        isLoadingRef.current = false; // Done loading
      }
    };
    loadCompletedExercises();
  }, [currentDay, getCompletedForDay, progress, completeDay]);

  // Track exercise completion
  const handleExerciseComplete = async (
    exerciseType: "breathing" | "journaling" | "meditation" | "reframe",
    data?: Record<string, unknown>,
  ) => {
    // Track exercise completed in Amplitude
    track("Program_ExerciseCompleted", {
      exercise_type: exerciseType,
      day: currentDay,
      ...data,
    });

    // Complete the current activity
    if (currentActivity) {
      await completeActivity({
        activityData: data,
        outcome: "completed",
      }).catch((err) => __DEV__ && console.error(err));
    }

    // Mark this exercise as completed for today
    const newCompletedExercises = new Set(completedExercises);
    newCompletedExercises.add(exerciseType);
    setCompletedExercises(newCompletedExercises);

    // If all 4 exercises for the day are done, mark day as complete
    if (newCompletedExercises.size >= 4 && progress?.currentDay) {
      track("Program_DayCompleted", { day: currentDay });
      track("mobile_all_exercises_complete");
      await completeDay(progress.currentDay).catch(
        (err) => __DEV__ && console.error(err),
      );
    }
  };

  // Map exercise types to session names for completion events
  const EXERCISE_SESSION_NAMES: Record<string, string> = {
    breathing: "breathing_exercises",
    journaling: "micro_journaling",
    meditation: "guided_meditation",
    reframe: "affirmations",
  };

  // Track exercise completion with session complete event
  const trackExerciseSessionComplete = (
    exerciseType: "breathing" | "journaling" | "meditation" | "reframe",
    clickedItem: "go_to_next_exercise" | "back_to_todays_plan",
  ) => {
    track("mobile_breathing_exercises_session_complete", {
      session: EXERCISE_SESSION_NAMES[exerciseType],
      clicked_item: clickedItem,
    });
  };

  // Start tracking when exercise begins
  const handleExerciseStart = async (
    exerciseType: "breathing" | "journaling" | "meditation" | "reframe",
  ) => {
    // Track exercise started in Amplitude (legacy event)
    track("Program_ExerciseStarted", {
      exercise_type: exerciseType,
      day: currentDay,
    });

    // Track new exercise-specific event
    switch (exerciseType) {
      case "breathing":
        track("mobile_breathing_exercises_started");
        break;
      case "journaling":
        track("mobile_micro_journaling_started");
        break;
      case "meditation":
        track("mobile_guided_meditation_started");
        break;
      case "reframe":
        track("mobile_affirmations_started");
        break;
    }

    await startActivity({
      activityType: exerciseType,
      context: "managing_anxiety",
      programDay: currentDay,
    }).catch((err) => __DEV__ && console.error(err));
  };

  const handleBack = () => {
    // Navigate back through the flow
    switch (currentScreen) {
      case "home":
        onExit?.();
        break;
      case "breathingAnimation":
        setCurrentScreen("breathingStart");
        break;
      case "breathingComplete":
        setCurrentScreen("home");
        break;
      case "journalingInput":
        setCurrentScreen("journalingStart");
        break;
      case "journalingStart":
        // The Reflection Jar card lands here directly; back returns home.
        setCurrentScreen("home");
        break;
      case "journalingComplete":
        setCurrentScreen("reflectionJar");
        break;
      case "reflectionJar":
        // The jar is reached from Journaling Start ("View my jar"); back
        // returns to that "Today's question" page.
        setCurrentScreen("journalingStart");
        break;
      case "reflectionJarDetail":
        // Viewing a past reflection in the fancy card; back returns to the jar.
        setCurrentScreen("reflectionJar");
        break;
      case "meditationPlaying":
        setCurrentScreen("meditationStart");
        break;
      case "meditationComplete":
        setCurrentScreen("home");
        break;
      case "affirmationsPractice":
        // The practice handles internal step navigation; close goes back home.
        setCurrentScreen("home");
        break;
      default:
        setCurrentScreen("home");
        break;
    }
  };

  // Navigate based on current screen
  const renderScreen = () => {
    switch (currentScreen) {
      case "home":
        return (
          <MAHome
            userName={userName}
            currentDay={currentDay}
            totalDays={totalDays}
            completedCount={todayCompletedCount}
            onBack={handleBack}
            onExercisePress={(exercise) => {
              switch (exercise) {
                case "breathing":
                  setCurrentScreen("breathingStart");
                  break;
                case "journalling":
                  setCurrentScreen("journalingStart");
                  break;
                case "meditation":
                  setCurrentScreen("meditationStart");
                  break;
                case "reframe":
                  setCurrentScreen("affirmationsStart");
                  break;
              }
            }}
            onCompletedPress={() => onExit?.()}
          />
        );

      case "breathingStart":
        return (
          <BreathingStart
            onBack={handleBack}
            onBegin={() => {
              handleExerciseStart("breathing");
              setCurrentScreen("breathingAnimation");
            }}
          />
        );

      case "breathingAnimation":
        return (
          <BreathingAnimation
            cycles={breathingConfig?.cycles || 4}
            phaseDurations={{
              inhale: (breathingConfig?.inhale || 4) * 1000,
              hold1: (breathingConfig?.hold1 || 4) * 1000,
              exhale: (breathingConfig?.exhale || 4) * 1000,
              hold2: (breathingConfig?.hold2 || 4) * 1000,
            }}
            hapticsEnabled={breathingConfig?.haptics ?? true}
            onComplete={() => setCurrentScreen("breathingComplete")}
            onClose={() => setCurrentScreen("breathingStart")}
          />
        );

      case "breathingComplete":
        return (
          <BreathingComplete
            onNextExercise={() => {
              handleExerciseComplete("breathing", {
                cycles: breathingConfig?.cycles || 4,
                pattern: breathingConfig?.pattern || "box",
                inhale: breathingConfig?.inhale || 4,
                exhale: breathingConfig?.exhale || 4,
                hold1: breathingConfig?.hold1 || 4,
                hold2: breathingConfig?.hold2 || 4,
              });
              trackExerciseSessionComplete("breathing", "go_to_next_exercise");
              setCurrentScreen("home");
            }}
            onBackToPlan={() => {
              handleExerciseComplete("breathing", {
                cycles: breathingConfig?.cycles || 4,
                pattern: breathingConfig?.pattern || "box",
              });
              trackExerciseSessionComplete("breathing", "back_to_todays_plan");
              setCurrentScreen("home");
            }}
          />
        );

      case "reflectionJar": {
        return (
          <ReflectionJar
            onBack={handleBack}
            onOpenEntry={(entry) => {
              setSelectedEntry(entry);
              setCurrentScreen("reflectionJarDetail");
            }}
          />
        );
      }

      case "reflectionJarDetail":
        return (
          <JournalingComplete
            userName={userName}
            reflection={selectedEntry?.text ?? ""}
            date={selectedEntry?.created_at ?? undefined}
            onBack={() => setCurrentScreen("reflectionJar")}
            onClose={() => setCurrentScreen("reflectionJar")}
            // Revisiting a past reflection: only Share is offered, no
            // "Go to the next exercise" (that's only for a fresh write).
          />
        );

      case "journalingStart":
        return (
          <JournalingStart
            onBack={handleBack}
            onViewJar={() => setCurrentScreen("reflectionJar")}
            onBegin={async () => {
              // Check for existing journal entry for this day
              try {
                const existingEntry = await getEntryByProgramDay(currentDay);
                if (existingEntry) {
                  // Load existing entry for editing
                  setJournalingText(existingEntry.text || "");
                  setJournalEntryId(existingEntry.id);
                  setIsEditingJournal(true);
                } else {
                  // Start fresh
                  setJournalingText("");
                  setJournalEntryId(null);
                  setIsEditingJournal(false);
                }
              } catch (error) {
                if (__DEV__)
                  console.error("Failed to check existing entry:", error);
                setJournalingText("");
                setJournalEntryId(null);
                setIsEditingJournal(false);
              }
              handleExerciseStart("journaling");
              setCurrentScreen("journalingInput");
            }}
          />
        );

      case "journalingInput":
        return (
          <JournalingInput
            question={journalingConfig?.question}
            highlightedWord={journalingConfig?.highlightedWord}
            suffix={journalingConfig?.suffix}
            initialValue={journalingText}
            onClose={handleBack}
            onSubmit={async (text) => {
              setJournalingText(text);
              // Auto-save journal entry without showing modal
              if (text.trim()) {
                try {
                  if (isEditingJournal && journalEntryId) {
                    // Update existing entry
                    await updateEntry({
                      entryId: journalEntryId,
                      text: text,
                    });
                  } else {
                    // Create new entry
                    const entry = await createEntry({
                      text: text,
                      tags: ["managing_anxiety", `day_${currentDay}`],
                      activityId: currentActivity?.id,
                    });
                    setJournalEntryId(entry.id);
                  }
                } catch (error) {
                  if (__DEV__)
                    console.error("Failed to save journal entry:", error);
                }
              }
              setCurrentScreen("journalingComplete");
            }}
          />
        );

      case "journalingComplete":
        return (
          <JournalingComplete
            userName={userName}
            quote={journalingConfig?.quote}
            highlight={
              journalingConfig?.quoteHighlight ||
              journalingConfig?.highlightedWord
            }
            reflection={journalingText}
            onBack={() => {
              // Return to the input so the user can edit their reflection.
              setCurrentScreen("journalingInput");
            }}
            onClose={() => {
              handleExerciseComplete("journaling", {
                wordCount: journalingText.split(/\s+/).length,
                journalEntryId: journalEntryId,
              });
              trackExerciseSessionComplete("journaling", "back_to_todays_plan");
              setJournalingText("");
              setJournalEntryId(null);
              setIsEditingJournal(false);
              // Return to the Reflection Jar so the just-saved reflection is
              // visible at the top of the library (it refetches on mount).
              setCurrentScreen("reflectionJar");
            }}
            onNextExercise={() => {
              handleExerciseComplete("journaling", {
                wordCount: journalingText.split(/\s+/).length,
                journalEntryId: journalEntryId,
              });
              trackExerciseSessionComplete("journaling", "go_to_next_exercise");
              setJournalingText("");
              setJournalEntryId(null);
              setIsEditingJournal(false);
              setCurrentScreen("reflectionJar");
            }}
          />
        );

      case "meditationStart":
        return (
          <MeditationStart
            onBack={handleBack}
            onBegin={() => {
              handleExerciseStart("meditation");
              setCurrentScreen("meditationPlaying");
            }}
          />
        );

      case "meditationPlaying":
        // Extract category from meditation config
        const meditationCategory =
          meditationExercise?.meditation_config?.category || "breath_focus";
        // Construct full audio URL from relative path (encode spaces in filename)
        const audioUrl = meditationExercise?.media_url
          ? `${supabaseUrl}${meditationExercise.media_url}`.replace(/ /g, "%20")
          : null;
        if (__DEV__) console.log("[MeditationPlaying] audioUrl:", audioUrl);
        return (
          <MeditationPlaying
            title={meditationExercise?.title || "Guided Meditation"}
            subtitle={meditationExercise?.description || "Guided meditation"}
            totalDuration={(meditationExercise?.duration_minutes || 3) * 60}
            category={meditationCategory}
            audioUrl={audioUrl}
            onBack={handleBack}
            onComplete={() => setCurrentScreen("meditationComplete")}
          />
        );

      case "meditationComplete":
        return (
          <MeditationComplete
            onNextExercise={() => {
              handleExerciseComplete("meditation", {
                type: "meditation",
                category:
                  meditationExercise?.meditation_config?.category ||
                  "breath_focus",
                title: meditationExercise?.title,
                durationMinutes: meditationExercise?.duration_minutes || 5,
              });
              trackExerciseSessionComplete("meditation", "go_to_next_exercise");
              setCurrentScreen("home");
            }}
            onBackToPlan={() => {
              handleExerciseComplete("meditation", {
                type: "meditation",
                category:
                  meditationExercise?.meditation_config?.category ||
                  "breath_focus",
                durationMinutes: meditationExercise?.duration_minutes || 5,
              });
              trackExerciseSessionComplete("meditation", "back_to_todays_plan");
              setCurrentScreen("home");
            }}
          />
        );

      case "affirmationsStart":
        return (
          <AffirmationsStart
            onBack={handleBack}
            onBegin={() => {
              handleExerciseStart("reframe");
              setCurrentScreen("affirmationsPractice");
            }}
          />
        );

      case "affirmationsPractice":
        return (
          <AffirmationsPractice
            onClose={() => setCurrentScreen("home")}
            onNextExercise={(data) => {
              handleExerciseComplete("reframe", data);
              trackExerciseSessionComplete("reframe", "go_to_next_exercise");
              setCurrentScreen("home");
            }}
            onBackToPlan={(data) => {
              handleExerciseComplete("reframe", data);
              trackExerciseSessionComplete("reframe", "back_to_todays_plan");
              setCurrentScreen("home");
            }}
          />
        );

      default:
        return (
          <MAHome
            userName={userName}
            currentDay={currentDay}
            totalDays={totalDays}
            completedCount={todayCompletedCount}
            onBack={handleBack}
            onExercisePress={(exercise) => {
              switch (exercise) {
                case "breathing":
                  setCurrentScreen("breathingStart");
                  break;
                case "journalling":
                  setCurrentScreen("journalingStart");
                  break;
                case "meditation":
                  setCurrentScreen("meditationStart");
                  break;
                case "reframe":
                  setCurrentScreen("affirmationsStart");
                  break;
              }
            }}
            onCompletedPress={() => onExit?.()}
          />
        );
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.product.black }}>
      <Animated.View
        key={currentScreen}
        entering={FadeIn.duration(200)}
        exiting={FadeOut.duration(150)}
        style={{ flex: 1 }}
      >
        {renderScreen()}
      </Animated.View>
    </View>
  );
};

export default ManagingAnxietyFlow;
