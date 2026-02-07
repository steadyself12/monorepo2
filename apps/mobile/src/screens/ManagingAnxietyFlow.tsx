/**
 * Managing Anxiety Flow
 *
 * Complete flow for managing anxiety exercises
 * Handles navigation between MAHome and all exercise types
 * Connected to backend for progress tracking
 */
import React, { useState, useEffect } from 'react';
import {
  MAHome,
  BreathingStart,
  BreathingAnimation,
  BreathingComplete,
  JournalingStart,
  JournalingInput,
  JournalingSaveModal,
  JournalingComplete,
  MeditationStart,
  MeditationPlaying,
  MeditationComplete,
  ReframeStart,
  ReframeGroundingInput,
  ReframeComplete,
} from './managingAnxiety';
import type { GroundingSense } from './managingAnxiety';
import { useUser, useProgram, useActivities, useJournal, useExercises } from '../services/hooks';

// ============================================
// TYPES
// ============================================
type MAScreen =
  | 'home'
  | 'breathingStart'
  | 'breathingAnimation'
  | 'breathingComplete'
  | 'journalingStart'
  | 'journalingInput'
  | 'journalingComplete'
  | 'meditationStart'
  | 'meditationPlaying'
  | 'meditationComplete'
  | 'reframeStart'
  | 'reframeGroundingInput'
  | 'reframeComplete';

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
  initialScreen = 'home',
}) => {
  const [currentScreen, setCurrentScreen] = useState<MAScreen>(initialScreen);

  // Backend hooks for data
  const { profile } = useUser();
  const { progress, startProgram, completeDay } = useProgram();
  const { startActivity, completeActivity, currentActivity } = useActivities();
  const { createEntry } = useJournal();

  // Derived state from backend
  const userName = profile?.display_name || 'Friend';
  const currentDay = progress?.currentDay || 1;
  const totalDays = 33;
  const completedCount = progress?.completedDays?.length || 0;

  // Fetch daily exercises based on current day
  const { exercises } = useExercises(currentDay);

  // Exercise configurations from backend
  const journalingConfig = exercises?.journaling;
  const breathingConfig = exercises?.breathing;
  const meditationExercise = exercises?.meditation;

  // Auto-start program if user hasn't started yet
  useEffect(() => {
    if (progress && !progress.startedAt) {
      startProgram().catch(console.error);
    }
  }, [progress, startProgram]);

  // State for journaling flow
  const [journalingText, setJournalingText] = useState<string>('');
  const [showJournalingModal, setShowJournalingModal] = useState(false);

  // State for reframe flow
  const [reframeSense, setReframeSense] = useState<GroundingSense>('see');
  const [reframeStep, setReframeStep] = useState(1);
  const [reframeItems, setReframeItems] = useState<Record<GroundingSense, string[]>>({
    see: [],
    feel: [],
    hear: [],
    smell: [],
    taste: [],
  });

  // Track exercise completion
  const handleExerciseComplete = async (
    exerciseType: 'breathing' | 'journaling' | 'meditation' | 'reframe',
    data?: Record<string, unknown>
  ) => {
    // Complete the current activity
    if (currentActivity) {
      await completeActivity({
        activityData: data,
        outcome: 'completed',
      }).catch(console.error);
    }

    // If all exercises for the day are done, mark day as complete
    // For now, completing any exercise progresses the program
    if (progress?.currentDay) {
      await completeDay(progress.currentDay).catch(console.error);
    }
  };

  // Start tracking when exercise begins
  const handleExerciseStart = async (
    exerciseType: 'breathing' | 'journaling' | 'meditation' | 'reframe'
  ) => {
    await startActivity({
      activityType: exerciseType,
      context: 'managing_anxiety',
      programDay: currentDay,
    }).catch(console.error);
  };

  const handleBack = () => {
    // Navigate back through the flow
    switch (currentScreen) {
      case 'home':
        onExit?.();
        break;
      case 'breathingAnimation':
        setCurrentScreen('breathingStart');
        break;
      case 'breathingComplete':
        setCurrentScreen('home');
        break;
      case 'journalingInput':
        setCurrentScreen('journalingStart');
        break;
      case 'journalingComplete':
        setCurrentScreen('home');
        break;
      case 'meditationPlaying':
        setCurrentScreen('meditationStart');
        break;
      case 'meditationComplete':
        setCurrentScreen('home');
        break;
      case 'reframeGroundingInput':
        if (reframeStep === 1) {
          setCurrentScreen('reframeStart');
        } else {
          setReframeStep(reframeStep - 1);
          const senses: GroundingSense[] = ['see', 'feel', 'hear', 'smell', 'taste'];
          setReframeSense(senses[reframeStep - 2]);
        }
        break;
      case 'reframeComplete':
        setCurrentScreen('home');
        break;
      default:
        setCurrentScreen('home');
        break;
    }
  };

  // Navigate based on current screen
  const renderScreen = () => {
    switch (currentScreen) {
      case 'home':
        return (
          <MAHome
            userName={userName}
            currentDay={currentDay}
            totalDays={totalDays}
            completedCount={completedCount}
            onBack={handleBack}
            onExercisePress={(exercise) => {
              switch (exercise) {
                case 'breathing':
                  setCurrentScreen('breathingStart');
                  break;
                case 'journalling':
                  setCurrentScreen('journalingStart');
                  break;
                case 'meditation':
                  setCurrentScreen('meditationStart');
                  break;
                case 'reframe':
                  setCurrentScreen('reframeStart');
                  break;
              }
            }}
            onCompletedPress={() => onExit?.()}
          />
        );

      case 'breathingStart':
        return (
          <BreathingStart
            onBack={handleBack}
            onBegin={() => {
              handleExerciseStart('breathing');
              setCurrentScreen('breathingAnimation');
            }}
          />
        );

      case 'breathingAnimation':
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
            onComplete={() => setCurrentScreen('breathingComplete')}
          />
        );

      case 'breathingComplete':
        return (
          <BreathingComplete
            onNextExercise={() => {
              handleExerciseComplete('breathing', { cycles: 4 });
              setCurrentScreen('home');
            }}
            onBackToPlan={() => {
              handleExerciseComplete('breathing', { cycles: 4 });
              setCurrentScreen('home');
            }}
          />
        );

      case 'journalingStart':
        return (
          <JournalingStart
            onBack={handleBack}
            onBegin={() => {
              handleExerciseStart('journaling');
              setCurrentScreen('journalingInput');
            }}
          />
        );

      case 'journalingInput':
        return (
          <>
            <JournalingInput
              question={journalingConfig?.question}
              highlightedWord={journalingConfig?.highlightedWord}
              suffix={journalingConfig?.suffix}
              onClose={handleBack}
              onSubmit={(text) => {
                setJournalingText(text);
                setShowJournalingModal(true);
              }}
            />
            <JournalingSaveModal
              visible={showJournalingModal}
              onDismiss={() => setShowJournalingModal(false)}
              onDelete={() => {
                setJournalingText('');
                setShowJournalingModal(false);
              }}
              onSave={async () => {
                // Save journal entry to backend
                if (journalingText.trim()) {
                  await createEntry({
                    text: journalingText,
                    tags: ['managing_anxiety', `day_${currentDay}`],
                    activityId: currentActivity?.id,
                  }).catch(console.error);
                }
                setShowJournalingModal(false);
                setCurrentScreen('journalingComplete');
              }}
            />
          </>
        );

      case 'journalingComplete':
        return (
          <JournalingComplete
            userName={userName}
            quote={journalingConfig?.quote}
            onClose={() => {
              handleExerciseComplete('journaling', { wordCount: journalingText.split(/\s+/).length });
              setJournalingText('');
              setCurrentScreen('home');
            }}
            onNextExercise={() => {
              handleExerciseComplete('journaling', { wordCount: journalingText.split(/\s+/).length });
              setJournalingText('');
              setCurrentScreen('home');
            }}
          />
        );

      case 'meditationStart':
        return (
          <MeditationStart
            onBack={handleBack}
            onBegin={() => {
              handleExerciseStart('meditation');
              setCurrentScreen('meditationPlaying');
            }}
          />
        );

      case 'meditationPlaying':
        return (
          <MeditationPlaying
            title={meditationExercise?.title || "You're safe; go inwards"}
            subtitle={meditationExercise?.description || 'Guided meditation'}
            totalDuration={(meditationExercise?.duration_minutes || 5) * 60}
            onBack={handleBack}
            onComplete={() => setCurrentScreen('meditationComplete')}
          />
        );

      case 'meditationComplete':
        return (
          <MeditationComplete
            onNextExercise={() => {
              handleExerciseComplete('meditation', { type: 'meditation' });
              setCurrentScreen('home');
            }}
            onBackToPlan={() => {
              handleExerciseComplete('meditation', { type: 'meditation' });
              setCurrentScreen('home');
            }}
          />
        );

      case 'reframeStart':
        return (
          <ReframeStart
            onBack={handleBack}
            onBegin={() => {
              handleExerciseStart('reframe');
              setReframeStep(1);
              setReframeSense('see');
              setReframeItems({ see: [], feel: [], hear: [], smell: [], taste: [] });
              setCurrentScreen('reframeGroundingInput');
            }}
          />
        );

      case 'reframeGroundingInput':
        const senses: GroundingSense[] = ['see', 'feel', 'hear', 'smell', 'taste'];
        const totalReframeSteps = 7; // 5 senses + 2 display steps
        
        const handleReframeSubmit = (items: string[]) => {
          // Save items for current sense
          if (reframeStep <= 5) {
            setReframeItems(prev => ({
              ...prev,
              [reframeSense]: items,
            }));
          }
          
          if (reframeStep < 5) {
            // Move to next sense (input mode)
            const nextStep = reframeStep + 1;
            setReframeStep(nextStep);
            setReframeSense(senses[nextStep - 1]);
          } else if (reframeStep === 5) {
            // Move to display mode for first sense (see)
            setReframeStep(6);
            setReframeSense('see');
          } else if (reframeStep === 6) {
            // Move to display mode for second sense (feel) or complete
            setReframeStep(7);
            setReframeSense('feel');
          } else {
            // All steps complete
            setCurrentScreen('reframeComplete');
          }
        };
        
        const handleReframeNext = () => {
          if (reframeStep === 6) {
            // Move to display mode for second sense (feel)
            setReframeStep(7);
            setReframeSense('feel');
          } else {
            // All steps complete
            setCurrentScreen('reframeComplete');
          }
        };
        
        return (
          <ReframeGroundingInput
            sense={reframeSense}
            currentStep={reframeStep}
            totalSteps={totalReframeSteps}
            items={reframeStep > 5 ? reframeItems[reframeSense] : undefined}
            displayMode={reframeStep > 5}
            onClose={handleBack}
            onSubmit={handleReframeSubmit}
            onNext={reframeStep > 5 ? handleReframeNext : undefined}
          />
        );

      case 'reframeComplete':
        return (
          <ReframeComplete
            onClose={() => {
              handleExerciseComplete('reframe', { groundingItems: reframeItems });
              setCurrentScreen('home');
            }}
            onNextExercise={() => {
              handleExerciseComplete('reframe', { groundingItems: reframeItems });
              setCurrentScreen('home');
            }}
            onBackToPlan={() => {
              handleExerciseComplete('reframe', { groundingItems: reframeItems });
              setCurrentScreen('home');
            }}
          />
        );

      default:
        return (
          <MAHome
            userName={userName}
            currentDay={currentDay}
            totalDays={totalDays}
            completedCount={completedCount}
            onBack={handleBack}
            onExercisePress={(exercise) => {
              switch (exercise) {
                case 'breathing':
                  setCurrentScreen('breathingStart');
                  break;
                case 'journalling':
                  setCurrentScreen('journalingStart');
                  break;
                case 'meditation':
                  setCurrentScreen('meditationStart');
                  break;
                case 'reframe':
                  setCurrentScreen('reframeStart');
                  break;
              }
            }}
            onCompletedPress={() => onExit?.()}
          />
        );
    }
  };

  return renderScreen();
};

export default ManagingAnxietyFlow;
