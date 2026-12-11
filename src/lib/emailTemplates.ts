export type EmailTemplateId =
  | 'admin.otp'
  | 'admin.password_reset'
  | 'submission.reviewed'
  | 'certificate.issued'
  | 'live.scheduled'
  | 'payment.refunded';

export type EmailTemplateDef = {
  id: EmailTemplateId;
  name: string;
  category: 'Security' | 'Learning' | 'Operations';
  description: string;
  subject: string;
  previewText: string;
  body: string;
  sampleVars: Record<string, string>;
};

export const EMAIL_TEMPLATES: Record<EmailTemplateId, EmailTemplateDef> = {
  'admin.otp': {
    id: 'admin.otp',
    name: 'Admin sign-in verification code',
    category: 'Security',
    description: 'Sent when an administrator signs in and must verify their 6-digit one-time code.',
    subject: '{{code}} is your {{academy}} verification code',
    previewText: 'Use this 6-digit code to finish signing in to the admin portal.',
    body: 'Hello {{name}},\n\nUse the verification code below to complete your sign-in to {{academy}} Admin:\n\n{{code}}\n\nThis code expires in 10 minutes. If you did not attempt to sign in, please update your password immediately.',
    sampleVars: {
      name: 'Tunde Adeyemi',
      academy: 'MERP Academy',
      code: '123456',
    },
  },
  'admin.password_reset': {
    id: 'admin.password_reset',
    name: 'Administrator password reset',
    category: 'Security',
    description: 'Sent when an administrator requests a password recovery link.',
    subject: 'Reset your {{academy}} administrator password',
    previewText: 'A password reset was requested for your admin account.',
    body: 'Hello {{name}},\n\nWe received a request to reset the password for your {{academy}} administrator account.\n\nThis recovery link expires in 15 minutes. If you did not request this change, you can safely ignore this message.',
    sampleVars: {
      name: 'Tunde Adeyemi',
      academy: 'MERP Academy',
    },
  },
  'submission.reviewed': {
    id: 'submission.reviewed',
    name: 'Assignment review completed',
    category: 'Learning',
    description: 'Notifies a learner when an instructor approves work or requests revisions.',
    subject: 'Feedback ready: {{taskTitle}} ({{decision}})',
    previewText: 'Your submission has been reviewed by {{reviewer}}.',
    body: 'Hello {{studentName}},\n\n{{reviewer}} has reviewed your submission for "{{taskTitle}}" in {{courseTitle}}.\n\nDecision: {{decision}}\nScore: {{score}}\n\nOpen your dashboard to view detailed feedback.',
    sampleVars: {
      studentName: 'Amaka Obi',
      taskTitle: 'Interview two potential users',
      courseTitle: 'UI/UX Design Foundations',
      decision: 'Approved',
      score: '18 / 20',
      reviewer: 'Ifeoma Nwosu',
    },
  },
  'certificate.issued': {
    id: 'certificate.issued',
    name: 'Certificate of completion issued',
    category: 'Learning',
    description: 'Sent automatically or manually when a learner earns a verified certificate.',
    subject: 'Congratulations! Your {{courseTitle}} certificate is ready',
    previewText: 'Certificate ID {{certificateId}} is now live and verifiable.',
    body: 'Hello {{studentName}},\n\nCongratulations on completing {{courseTitle}}!\n\nYour verified certificate ({{certificateId}}) has been issued by {{academy}} and can be shared or verified at any time.',
    sampleVars: {
      studentName: 'Amaka Obi',
      courseTitle: 'Career Readiness: CV & Interviews',
      certificateId: 'MERP-CR-2025-00142',
      academy: 'MERP Academy',
    },
  },
  'live.scheduled': {
    id: 'live.scheduled',
    name: 'Live session scheduled',
    category: 'Operations',
    description: 'Sent to enrolled learners when a live cohort session is scheduled or updated.',
    subject: 'Upcoming live session: {{sessionTitle}}',
    previewText: 'Scheduled for {{startsAt}} with {{host}}.',
    body: 'Hello {{studentName}},\n\nA live session for {{courseTitle}} has been scheduled:\n\nSession: {{sessionTitle}}\nWhen: {{startsAt}}\nHost: {{host}}\n\nJoin directly from your live sessions schedule.',
    sampleVars: {
      studentName: 'Amaka Obi',
      courseTitle: 'UI/UX Design Foundations',
      sessionTitle: 'Wireframing workshop',
      startsAt: 'Thu, 12 Dec · 16:00',
      host: 'Ifeoma Nwosu',
    },
  },
  'payment.refunded': {
    id: 'payment.refunded',
    name: 'Payment refund processed',
    category: 'Operations',
    description: 'Confirms a refund and whether course access was retained or removed.',
    subject: 'Refund processed for {{courseTitle}} ({{reference}})',
    previewText: 'A refund of {{amount}} has been recorded.',
    body: 'Hello {{studentName}},\n\nA refund of {{amount}} for {{courseTitle}} (Ref: {{reference}}) has been processed.\n\nPlease allow 3–5 business days for your payment provider to settle the funds.',
    sampleVars: {
      studentName: 'Amaka Obi',
      courseTitle: 'Data Analysis with Excel & SQL',
      reference: 'PSK_92817410',
      amount: '₦65,000',
    },
  },
};

export function interpolateTemplate(text: string, vars: Record<string, string>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key] ?? `{{${key}}}`);
}

export function renderEmailTemplate(
  id: EmailTemplateId,
  vars: Record<string, string>,
): { subject: string; previewText: string; body: string } {
  const tpl = EMAIL_TEMPLATES[id];
  return {
    subject: interpolateTemplate(tpl.subject, vars),
    previewText: interpolateTemplate(tpl.previewText, vars),
    body: interpolateTemplate(tpl.body, vars),
  };
}
