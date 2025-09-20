import { Injectable } from '@nestjs/common';

@Injectable()
export class InsightsService {
  getWeeklyInsights() {
    return {
      episodeCount: 0,
      medianTimeToRelief: null,
      topTriggers: [],
    };
  }

  getRecommendations() {
    return [
      {
        kind: 'breath_cadence',
        title: 'Try 4-6 breathing tonight',
        description: 'Practice 4-second inhale, 6-second exhale for 5 minutes',
      },
      {
        kind: 'sleep_hygiene',
        title: 'Improve your sleep routine',
        description: 'Try going to bed 30 minutes earlier this week',
      },
    ];
  }
}
