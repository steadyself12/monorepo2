import { Controller, Post } from '@nestjs/common';
import { OrchestratorService } from './orchestrator.service';

@Controller('orchestrator')
export class OrchestratorController {
  constructor(private orchestratorService: OrchestratorService) {}

  @Post('crisis')
  getCrisisResponse() {
    return this.orchestratorService.getCrisisResponse();
  }

  @Post('reflect')
  getReflectResponse() {
    return this.orchestratorService.getReflectResponse();
  }

  @Post('plan')
  getPlanResponse() {
    return this.orchestratorService.getPlanResponse();
  }
}
