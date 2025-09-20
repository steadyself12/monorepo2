import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller';
import { AnxietyController } from './anxiety/anxiety.controller';
import { AnxietyService } from './anxiety/anxiety.service';

@Module({
  controllers: [HealthController, AnxietyController],
  providers: [AnxietyService],
})
export class AppModule {}
