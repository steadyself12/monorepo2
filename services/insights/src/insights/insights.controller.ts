import { Controller, Get } from '@nestjs/common';
import { InsightsService } from './insights.service';

@Controller()
export class InsightsController {
  constructor(private insightsService: InsightsService) {}

  @Get('insights/weekly')
  getWeeklyInsights() {
    return this.insightsService.getWeeklyInsights();
  }

  @Get('insights/recs')
  getRecommendations() {
    return this.insightsService.getRecommendations();
  }
}
