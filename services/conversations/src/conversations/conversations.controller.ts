import { Controller, Post, Get, Body, Param, Query, UsePipes } from '@nestjs/common';
import { ConversationsService } from './conversations.service';
import { ZodPipe } from '@steadyself/common';
import { z } from 'zod';

const CreateSessionSchema = z.object({
  topic: z.string().optional(),
});

const MessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string(),
});

@Controller()
export class ConversationsController {
  constructor(private conversationsService: ConversationsService) {}

  @Post('chat/sessions')
  @UsePipes(new ZodPipe(CreateSessionSchema))
  createSession(@Body() body: z.infer<typeof CreateSessionSchema>) {
    return this.conversationsService.createSession(body.topic);
  }

  @Post('chat/sessions/:id/messages')
  @UsePipes(new ZodPipe(MessageSchema))
  addMessage(
    @Param('id') id: string,
    @Body() body: z.infer<typeof MessageSchema>
  ) {
    return this.conversationsService.addMessage(id, body.role, body.content);
  }

  @Get('chat/sessions/:id')
  getSession(@Param('id') id: string) {
    return this.conversationsService.getSession(id);
  }

  @Post('chat/sessions/:id/summarize')
  summarizeSession(@Param('id') id: string) {
    return this.conversationsService.summarizeSession(id);
  }

  @Get('chat/sessions')
  getSessions(@Query('limit') limit?: string) {
    const limitNum = limit ? parseInt(limit) : undefined;
    return this.conversationsService.getSessions(limitNum);
  }
}
