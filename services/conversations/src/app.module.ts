import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller';
import { ConversationsController } from './conversations/conversations.controller';
import { ConversationsService } from './conversations/conversations.service';

@Module({
  controllers: [HealthController, ConversationsController],
  providers: [ConversationsService],
})
export class AppModule {}
