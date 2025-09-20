import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller';
import { InsightsController } from './insights/insights.controller';
import { InsightsService } from './insights/insights.service';

@Module({
  controllers: [HealthController, InsightsController],
  providers: [InsightsService],
})
export class AppModule {}
