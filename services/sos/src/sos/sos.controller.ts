import { Controller, Post, Get, Body, Param, Query, UsePipes, UseGuards, Request } from '@nestjs/common';
import { SosService } from './sos.service';
import { ZodPipe } from '@steadyself/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { z } from 'zod';

const CreateEpisodeSchema = z.object({
  startedAt: z.string(),
});

const EndEpisodeSchema = z.object({
  endedAt: z.string(),
  peakIntensity: z.number().min(1).max(10).optional(),
  notes: z.string().optional(),
  triggerTags: z.array(z.string()).optional(),
});

@Controller()
@UseGuards(JwtAuthGuard)
export class SosController {
  constructor(private sosService: SosService) {}

  @Post('sos/episodes')
  @UsePipes(new ZodPipe(CreateEpisodeSchema))
  createEpisode(@Body() body: z.infer<typeof CreateEpisodeSchema>, @Request() req: any) {
    return this.sosService.createEpisode(req.user.userId, body.startedAt);
  }

  @Post('sos/episodes/:id/end')
  @UsePipes(new ZodPipe(EndEpisodeSchema))
  endEpisode(
    @Param('id') id: string,
    @Body() body: z.infer<typeof EndEpisodeSchema>,
    @Request() req: any
  ) {
    return this.sosService.endEpisode(
      id,
      req.user.userId,
      body.endedAt,
      body.peakIntensity,
      body.notes,
      body.triggerTags
    );
  }

  @Get('sos/episodes')
  getEpisodes(@Query('since') since?: string, @Request() req: any) {
    return this.sosService.getEpisodes(req.user.userId, since);
  }
}
