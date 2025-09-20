import { Injectable } from '@nestjs/common';

interface JournalEntry {
  id: string;
  mood?: number;
  emotion?: string;
  text?: string;
  createdAt: string;
}

interface Program {
  slug: string;
  title: string;
  description: string;
  durationDays: number;
}

interface ProgramStep {
  day: number;
  title: string;
  description: string;
  completed: boolean;
}

interface Exercise {
  id: string;
  title: string;
  description: string;
  durationMinutes: number;
}

interface ExerciseSession {
  id: string;
  exerciseId: string;
  startedAt: string;
  durationSec?: number;
  outcome?: string;
}

@Injectable()
export class AnxietyService {
  private journalEntries: Map<string, JournalEntry> = new Map();
  private exerciseSessions: Map<string, ExerciseSession> = new Map();

  createJournalEntry(mood?: number, emotion?: string, text?: string) {
    const entry: JournalEntry = {
      id: `entry_${Date.now()}`,
      mood,
      emotion,
      text,
      createdAt: new Date().toISOString(),
    };
    this.journalEntries.set(entry.id, entry);
    return { success: true };
  }

  getJournalEntries() {
    return Array.from(this.journalEntries.values());
  }

  getPrograms() {
    return [
      {
        slug: 'breathing-basics',
        title: 'Breathing Basics',
        description: 'Learn fundamental breathing techniques for anxiety relief',
        durationDays: 7,
      },
      {
        slug: 'mindfulness-starter',
        title: 'Mindfulness Starter',
        description: 'Introduction to mindfulness practices',
        durationDays: 14,
      },
    ];
  }

  getProgramSteps(slug: string) {
    const steps: ProgramStep[] = [];
    const program = this.getPrograms().find(p => p.slug === slug);
    if (!program) {
      throw new Error('Program not found');
    }

    for (let day = 1; day <= program.durationDays; day++) {
      steps.push({
        day,
        title: `Day ${day}`,
        description: `Complete the exercises for day ${day}`,
        completed: false,
      });
    }
    return steps;
  }

  completeProgramStep(slug: string, day: number, data?: any) {
    // Mock implementation
    return { success: true };
  }

  getExercises() {
    return [
      {
        id: 'breathing-4-7-8',
        title: '4-7-8 Breathing',
        description: 'Inhale for 4, hold for 7, exhale for 8',
        durationMinutes: 5,
      },
      {
        id: 'progressive-relaxation',
        title: 'Progressive Muscle Relaxation',
        description: 'Tense and release muscle groups',
        durationMinutes: 15,
      },
    ];
  }

  createExerciseSession(exerciseId: string, startedAt: string, durationSec?: number, outcome?: string) {
    const session: ExerciseSession = {
      id: `session_${Date.now()}`,
      exerciseId,
      startedAt,
      durationSec,
      outcome,
    };
    this.exerciseSessions.set(session.id, session);
    return { success: true };
  }

  getExerciseSessions() {
    return Array.from(this.exerciseSessions.values());
  }
}
