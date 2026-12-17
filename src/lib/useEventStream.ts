import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { API_BASE_URL, tokenStore } from '@/lib/http';

export interface LiveSseEvent {
  type: string;
  payload: Record<string, unknown>;
  at: string;
}

const EVENT_QUERY_KEYS: Record<string, string[][]> = {
  'media.ready': [['courses']],
  'governance.approval_requested': [['dashboard'], ['approvals'], ['verifications'], ['audit-logs']],
  'governance.approval_decided': [['dashboard'], ['approvals'], ['courses'], ['students'], ['verifications'], ['audit-logs']],
  'certificate.issued': [['dashboard'], ['certificates']],
  'order.paid': [['dashboard'], ['commerce'], ['students']],
  'course.completed': [['dashboard'], ['certificates'], ['students']],
  'submission.ai_grade_requested': [['assessments']],
  'assessment.failed': [['assessments']],
  'engagement.at_risk': [['engagement'], ['dashboard']],
};

export function useEventStream(
  enabled: boolean,
  onEvent?: (evt: LiveSseEvent) => void,
): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled) return;
    const token = tokenStore.getAccessToken();
    if (!token) return;

    const controller = new AbortController();

    async function connect() {
      try {
        const res = await fetch(`${API_BASE_URL}/events/stream`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!res.ok || !res.body) return;

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';
          for (const line of lines) {
            if (!line.startsWith('data:')) continue;
            const raw = line.slice(5).trim();
            try {
              const parsed = JSON.parse(raw) as LiveSseEvent;
              const keysToInvalidate = EVENT_QUERY_KEYS[parsed.type] || [['dashboard']];
              for (const key of keysToInvalidate) {
                void queryClient.invalidateQueries({ queryKey: key });
              }
              onEvent?.(parsed);
            } catch {
              // ignore non-JSON heartbeat
            }
          }
        }
      } catch {
        // stream closed or aborted
      }
    }

    void connect();
    return () => controller.abort();
  }, [enabled, onEvent, queryClient]);
}
