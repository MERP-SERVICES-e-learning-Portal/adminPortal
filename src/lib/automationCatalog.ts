export type AutomationCategory = 'COURSE_PROGRESS' | 'INACTIVITY_RETENTION';

export interface TriggerDefinition {
  value: string;
  label: string;
  description: string;
  category: AutomationCategory;
}

export interface ActionDefinition {
  value: string;
  label: string;
  description: string;
  category: AutomationCategory;
}

export const AUTOMATION_TRIGGERS: TriggerDefinition[] = [
  {
    value: 'course.completed',
    label: 'Course Completed (100%)',
    description: 'Fires immediately when a learner finishes all lessons and passes the course.',
    category: 'COURSE_PROGRESS',
  },
  {
    value: 'enrollment.progress_50',
    label: 'Halfway Milestone (50% Progress)',
    description: 'Fires when a learner reaches 50% curriculum completion.',
    category: 'COURSE_PROGRESS',
  },
  {
    value: 'module.completed',
    label: 'Module Completed',
    description: 'Fires each time a learner completes a course module.',
    category: 'COURSE_PROGRESS',
  },
  {
    value: 'engagement.at_risk',
    label: 'Learner Inactive / At-Risk (7+ Days)',
    description: 'Fires when an enrolled learner has no learning activity for 7 or more days.',
    category: 'INACTIVITY_RETENTION',
  },
  {
    value: 'engagement.critical',
    label: 'Critical Drop-Off Risk (14+ Days)',
    description: 'Fires when a learner has been inactive for 14+ days without completing.',
    category: 'INACTIVITY_RETENTION',
  },
];

export const AUTOMATION_ACTIONS: ActionDefinition[] = [
  {
    value: 'SEND_SURVEY_FEEDBACK',
    label: 'Send Course Feedback Survey',
    description: 'Emails the learner a direct link to the course feedback survey.',
    category: 'COURSE_PROGRESS',
  },
  {
    value: 'SEND_COMPLETION_CONGRATS',
    label: 'Send Completion & Certificate Notice',
    description: 'Sends a congratulatory summary with next-step recommendations.',
    category: 'COURSE_PROGRESS',
  },
  {
    value: 'WEBHOOK',
    label: 'Notify Connected App',
    description: 'Sends a real-time event update to your configured external URL.',
    category: 'COURSE_PROGRESS',
  },
  {
    value: 'SEND_AI_NUDGE',
    label: 'Send AI Re-Engagement Nudge',
    description: 'Sends a personalized AI study reminder based on the learner’s last lesson.',
    category: 'INACTIVITY_RETENTION',
  },
  {
    value: 'SEND_INACTIVITY_CHECKIN',
    label: 'Send Support & Check-In Survey',
    description: 'Asks inactive learners what is blocking them so instructors can help.',
    category: 'INACTIVITY_RETENTION',
  },
];

export function getTriggerMeta(value: string): TriggerDefinition {
  return (
    AUTOMATION_TRIGGERS.find((t) => t.value === value) ?? {
      value,
      label: value.replace(/[._]/g, ' '),
      description: 'Custom course event trigger.',
      category: value.includes('engagement') ? 'INACTIVITY_RETENTION' : 'COURSE_PROGRESS',
    }
  );
}

export function getActionMeta(value: string): ActionDefinition {
  return (
    AUTOMATION_ACTIONS.find((a) => a.value === value) ?? {
      value,
      label: value.replace(/[._]/g, ' '),
      description: 'Automated workflow action.',
      category: value.includes('NUDGE') || value.includes('INACTIVITY') ? 'INACTIVITY_RETENTION' : 'COURSE_PROGRESS',
    }
  );
}
