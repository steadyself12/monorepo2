import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller';
import { SosController } from './sos/sos.controller';
import { SosService } from './sos/sos.service';
import { PrismaService } from './prisma/prisma.service';

@Module({
  controllers: [HealthController, SosController],
  providers: [SosService, PrismaService],
})
export class AppModule {}
