import { renderEmailTemplate, type EmailTemplateId } from './emailTemplates';
import { trackEvent } from '@/lib/tracker';

export type EmailDispatch = {
  id: string;
  to: string;
  from: string;
  replyTo: string;
  templateId: EmailTemplateId;
  subject: string;
  body: string;
  sentAt: string;
};

export type EmailTransport = (payload: EmailDispatch) => void;

let customTransport: EmailTransport | null = null;
const outbox: EmailDispatch[] = [];

/**
 * Plug in a real transactional email provider (Resend, Postmark, SendGrid, SES)
 * when connecting to the production backend.
 */
export function configureEmailTransport(transport: EmailTransport): void {
  customTransport = transport;
}

export function getRecentDispatches(): readonly EmailDispatch[] {
  return outbox;
}

export function sendTransactionalEmail(params: {
  to: string;
  templateId: EmailTemplateId;
  vars: Record<string, string>;
  senderName?: string;
  replyTo?: string;
  enabled?: boolean;
}): EmailDispatch | null {
  if (params.enabled === false) return null;
  const rendered = renderEmailTemplate(params.templateId, params.vars);
  const dispatch: EmailDispatch = {
    id: `em_${Math.random().toString(36).slice(2, 9)}`,
    to: params.to,
    from: `${params.senderName || 'MERP Academy'} <noreply@merp.academy>`,
    replyTo: params.replyTo || 'support@merp.academy',
    templateId: params.templateId,
    subject: rendered.subject,
    body: rendered.body,
    sentAt: new Date().toISOString(),
  };
  outbox.unshift(dispatch);
  if (outbox.length > 25) outbox.pop();
  customTransport?.(dispatch);
  trackEvent('email.dispatched', { templateId: params.templateId, to: params.to });
  return dispatch;
}
