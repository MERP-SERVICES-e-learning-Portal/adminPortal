import { uid } from '@/lib/utils';

export type LmsSyncEventType =
  | 'course.synced'
  | 'curriculum.published'
  | 'submission.reviewed'
  | 'learner.followup_sent'
  | 'notice.broadcast'
  | 'company.onboarded'
  | 'company.status_changed'
  | 'email.campaign_sent';

export type LmsSyncEvent<TPayload = Record<string, unknown>> = {
  id: string;
  type: LmsSyncEventType;
  emittedAt: string;
  actor: string;
  payload: TPayload;
  status: 'queued' | 'delivered';
};

const STORAGE_KEY = 'merp_lms_sync_queue_v1';

/**
 * Typed LMS <-> Admin Connector Contract.
 * Buffers outbound events in localStorage for local inspection and mirrors
 * the webhook/REST payload shape expected by the standalone MERP LMS backend.
 */
class LmsConnector {
  private queue: LmsSyncEvent[] = [];

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) this.queue = JSON.parse(raw) as LmsSyncEvent[];
      } catch {
        this.queue = [];
      }
    }
  }

  emit<TPayload extends Record<string, unknown>>(
    type: LmsSyncEventType,
    actor: string,
    payload: TPayload,
  ): LmsSyncEvent<TPayload> {
    const evt: LmsSyncEvent<TPayload> = {
      id: uid('lms'),
      type,
      emittedAt: new Date().toISOString(),
      actor,
      payload,
      status: 'delivered',
    };
    this.queue = [evt, ...this.queue].slice(0, 100);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.queue));
      } catch {
        // ignore storage quota errors in demo mode
      }
    }
    return evt;
  }

  getEvents(limit = 20): LmsSyncEvent[] {
    return this.queue.slice(0, limit);
  }

  clear() {
    this.queue = [];
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // ignore
      }
    }
  }
}

export const lmsConnector = new LmsConnector();
