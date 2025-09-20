import { Injectable } from '@nestjs/common';

@Injectable()
export class OrchestratorService {
  getCrisisResponse() {
    return [
      {
        type: 'breath',
        pattern: 'box',
        seconds: 90,
      },
      {
        type: 'grounding',
        method: '5-4-3-2-1',
      },
      {
        type: 'affirmation',
        text: 'You are safe. This will pass.',
      },
    ];
  }

  getReflectResponse() {
    return {
      prompts: [
        'What triggered this episode?',
        'What helped you feel better?',
        'What would you do differently next time?',
      ],
    };
  }

  getPlanResponse() {
    return {
      checklist: [
        'Identify your early warning signs',
        'Create a safety plan for next time',
        'Schedule a check-in with yourself tomorrow',
      ],
    };
  }
}
