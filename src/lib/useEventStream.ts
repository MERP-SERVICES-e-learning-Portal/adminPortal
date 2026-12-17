import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { API_BASE_URL, tokenStore, tryRefreshTokens } from '@/lib/http';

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
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let reconnectDelay = 2000;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function connect() {
      if (controller.signal.aborted) return;
      let token = tokenStore.getAccessToken();
      if (!token) {
        const refreshed = await tryRefreshTokens();
        if (!refreshed || controller.signal.aborted) return;
        token = tokenStore.getAccessToken();
        if (!token) return;
      }

      try {
        const res = await fetch(`${API_BASE_URL}/events/stream`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });

        if (res.status === 401) {
          const refreshed = await tryRefreshTokens();
          if (refreshed && !controller.signal.aborted) {
            timer = setTimeout(() => void connect(), 500);
          }
          return;
        }

        if (!res.ok || !res.body) {
          throw new Error(`SSE HTTP ${res.status}`);
        }

        reconnectDelay = 2000;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!controller.signal.aborted) {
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
              onEventRef.current?.(parsed);
            } catch {
              // ignore non-JSON heartbeat
            }
          }
        }
      } catch {
        // fall through to reconnect
      }

      if (!controller.signal.aborted) {
        timer = setTimeout(() => void connect(), reconnectDelay);
        reconnectDelay = Math.min(reconnectDelay * 2, 30_000);
      }
    }

    void connect();
    return () => {
      controller.abort();
      if (timer) clearTimeout(timer);
    };
  }, [enabled, queryClient]);
}
