import { useEffect } from 'react';
import { API_BASE_URL, tokenStore } from '@/lib/http';

export function useEventStream(
  enabled: boolean,
  onEvent: (payload: string) => void,
): void {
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
            if (line.startsWith('data:')) {
              onEvent(line.slice(5).trim());
            }
          }
        }
      } catch {
        // stream closed or aborted
      }
    }

    void connect();
    return () => controller.abort();
  }, [enabled, onEvent]);
}
