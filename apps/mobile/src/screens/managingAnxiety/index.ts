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

// Mindfulness Sounds (replaced the Confidence Garden): one ambient sound per
// program day, streamed from Supabase Storage.
export { MindfulnessSoundsStart } from './MindfulnessSoundsStart';
export type { MindfulnessSoundsStartProps } from './MindfulnessSoundsStart';

export { MindfulnessSoundsPlaying } from './MindfulnessSoundsPlaying';
export type { MindfulnessSoundsPlayingProps } from './MindfulnessSoundsPlaying';

export { MindfulnessSoundsComplete } from './MindfulnessSoundsComplete';
export type { MindfulnessSoundsCompleteProps } from './MindfulnessSoundsComplete';

// Journaling Flow
export { JournalingStart } from './JournalingStart';
export type { JournalingStartProps } from './JournalingStart';

export { JournalingInput } from './JournalingInput';
export type { JournalingInputProps } from './JournalingInput';

export { JournalingSaveModal } from './JournalingSaveModal';
export type { JournalingSaveModalProps } from './JournalingSaveModal';

export { JournalingComplete } from './JournalingComplete';
export type { JournalingCompleteProps } from './JournalingComplete';

// Reflection Jar (formerly "Micro-journaling") — library of saved reflections
export { ReflectionJar } from './ReflectionJar';
export type { ReflectionJarProps } from './ReflectionJar';

export { ReflectionJarDetail } from './ReflectionJarDetail';
export type { ReflectionJarDetailProps } from './ReflectionJarDetail';

// Affirmations Flow (record-and-submit "I am …" practice)
export { AffirmationsStart } from './AffirmationsStart';
export type { AffirmationsStartProps } from './AffirmationsStart';

export { AffirmationsPractice } from './AffirmationsPractice';
export type { AffirmationsPracticeProps } from './AffirmationsPractice';
