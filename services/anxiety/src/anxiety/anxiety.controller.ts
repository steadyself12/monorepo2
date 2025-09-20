import { Controller, Post, Get, Body, Param, UsePipes } from '@nestjs/common';
import { AnxietyService } from './anxiety.service';
import { ZodPipe } from '@steadyself/common';
import { z } from 'zod';

const JournalEntrySchema = z.object({
  mood: z.number().min(1).max(10).optional(),
  emotion: z.string().optional(),
  text: z.string().optional(),
});

const ExerciseSessionSchema = z.object({
  startedAt: z.string(),
  durationSec: z.number().optional(),
  outcome: z.string().optional(),
});

@Controller()
export class AnxietyController {
  constructor(private anxietyService: AnxietyService) {}

  @Post('anxiety/journal')
  @UsePipes(new ZodPipe(JournalEntrySchema))
  createJournalEntry(@Body() body: z.infer<typeof JournalEntrySchema>) {
    return this.anxietyService.createJournalEntry(body.mood, body.emotion, body.text);
  }

  @Get('anxiety/journal')
  getJournalEntries() {
    return this.anxietyService.getJournalEntries();
  }

  @Get('anxiety/programs')
  getPrograms() {
    return this.anxietyService.getPrograms();
  }

  @Get('anxiety/programs/:slug/steps')
  getProgramSteps(@Param('slug') slug: string) {
    return this.anxietyService.getProgramSteps(slug);
  }

  @Post('anxiety/programs/:slug/steps/:day/complete')
  completeProgramStep(
    @Param('slug') slug: string,
    @Param('day') day: string,
    @Body() data?: any
  ) {
    return this.anxietyService.completeProgramStep(slug, parseInt(day), data);
  }

  @Get('anxiety/exercises')
  getExercises() {
    return this.anxietyService.getExercises();
  }

  @Post('anxiety/exercises/:id/sessions')
  @UsePipes(new ZodPipe(ExerciseSessionSchema))
  createExerciseSession(
    @Param('id') id: string,
    @Body() body: z.infer<typeof ExerciseSessionSchema>
  ) {
    return this.anxietyService.createExerciseSession(id, body.startedAt, body.durationSec, body.outcome);
  }

  @Get('anxiety/exercises/sessions')
  getExerciseSessions() {
    return this.anxietyService.getExerciseSessions();
  }
}
