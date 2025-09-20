import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller';
import { OrchestratorController } from './orchestrator/orchestrator.controller';
import { OrchestratorService } from './orchestrator/orchestrator.service';

@Module({
  controllers: [HealthController, OrchestratorController],
  providers: [OrchestratorService],
})
export class AppModule {}
