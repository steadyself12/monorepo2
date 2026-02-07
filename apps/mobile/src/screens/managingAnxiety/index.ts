/**
 * Managing Anxiety - Screen Exports
 *
 * All screens for the Managing Anxiety flow
 */

// Main Hub
export { MAHome } from './MAHome';
export type { MAHomeProps, ExerciseType } from './MAHome';

// Breathing Flow
export { BreathingStart } from './BreathingStart';
export type { BreathingStartProps } from './BreathingStart';

export { BreathingAnimation } from './BreathingAnimation';
export type { BreathingAnimationProps, PhaseDurations } from './BreathingAnimation';

export { BreathingComplete } from './BreathingComplete';
export type { BreathingCompleteProps } from './BreathingComplete';

// Meditation Flow
export { MeditationStart } from './MeditationStart';
export type { MeditationStartProps } from './MeditationStart';

export { MeditationPlaying } from './MeditationPlaying';
export type { MeditationPlayingProps } from './MeditationPlaying';

export { MeditationComplete } from './MeditationComplete';
export type { MeditationCompleteProps } from './MeditationComplete';

// Journaling Flow
export { JournalingStart } from './JournalingStart';
export type { JournalingStartProps } from './JournalingStart';

export { JournalingInput } from './JournalingInput';
export type { JournalingInputProps } from './JournalingInput';

export { JournalingSaveModal } from './JournalingSaveModal';
export type { JournalingSaveModalProps } from './JournalingSaveModal';

export { JournalingComplete } from './JournalingComplete';
export type { JournalingCompleteProps } from './JournalingComplete';

// Reframe & Refocus Flow (5-4-3-2-1 Method)
export { ReframeStart } from './ReframeStart';
export type { ReframeStartProps } from './ReframeStart';

export { ReframeGroundingInput } from './ReframeGroundingInput';
export type { ReframeGroundingInputProps, GroundingSense } from './ReframeGroundingInput';

export { ReframeComplete } from './ReframeComplete';
export type { ReframeCompleteProps } from './ReframeComplete';
