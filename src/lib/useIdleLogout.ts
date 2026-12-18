import { useCallback, useEffect, useRef, useState } from 'react';

const ACTIVITY_STORAGE_KEY = 'merp_last_activity_v1';
const DEFAULT_IDLE_MINUTES = Math.max(
  2,
  Number((import.meta as { env?: Record<string, string | undefined> }).env?.VITE_IDLE_TIMEOUT_MINUTES || 15),
);
const WARNING_SECONDS = 60;

export function computeIdleState(lastActivityAt: number, now: number, timeoutMs: number, warningMs: number) {
  const elapsed = Math.max(0, now - lastActivityAt);
  const remainingMs = Math.max(0, timeoutMs - elapsed);
  return {
    expired: remainingMs === 0,
    warning: remainingMs > 0 && remainingMs <= warningMs,
    secondsLeft: Math.ceil(remainingMs / 1000),
  };
}

export function useIdleLogout(
  enabled: boolean,
  onIdleLogout: () => void | Promise<void>,
  onKeepAlive?: () => void | Promise<void>,
) {
  const timeoutMs = DEFAULT_IDLE_MINUTES * 60 * 1000;
  const warningMs = WARNING_SECONDS * 1000;

  const [warningSecondsLeft, setWarningSecondsLeft] = useState<number | null>(null);
  const lastActivityRef = useRef<number>(Date.now());
  const lastWriteRef = useRef<number>(0);
  const loggedOutRef = useRef<boolean>(false);
  const onIdleRef = useRef(onIdleLogout);
  onIdleRef.current = onIdleLogout;

  const recordActivity = useCallback((force = false) => {
    const now = Date.now();
    if (!force && now - lastWriteRef.current < 5000) return;
    lastActivityRef.current = now;
    lastWriteRef.current = now;
    setWarningSecondsLeft(null);
    try {
      window.localStorage.setItem(ACTIVITY_STORAGE_KEY, String(now));
    } catch {
      // ignore storage quota/privacy mode
    }
  }, []);

  const staySignedIn = useCallback(() => {
    recordActivity(true);
    void onKeepAlive?.();
  }, [onKeepAlive, recordActivity]);

  useEffect(() => {
    if (!enabled) {
      setWarningSecondsLeft(null);
      loggedOutRef.current = false;
      return;
    }

    recordActivity(true);

    const onUserEvent = () => {
      // Don't silently dismiss the warning modal on accidental mouse jitter once warning is shown
      if (Date.now() - lastActivityRef.current < timeoutMs - warningMs) {
        recordActivity(false);
      }
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key === ACTIVITY_STORAGE_KEY && e.newValue) {
        const ts = Number(e.newValue);
        if (Number.isFinite(ts) && ts > lastActivityRef.current) {
          lastActivityRef.current = ts;
          setWarningSecondsLeft(null);
        }
      }
    };

    const events: Array<keyof WindowEventMap> = ['mousemove', 'keydown', 'mousedown', 'touchstart', 'scroll'];
    for (const evt of events) {
      window.addEventListener(evt, onUserEvent, { passive: true });
    }
    window.addEventListener('storage', onStorage);

    const tick = setInterval(() => {
      const state = computeIdleState(lastActivityRef.current, Date.now(), timeoutMs, warningMs);
      if (state.expired && !loggedOutRef.current) {
        loggedOutRef.current = true;
        setWarningSecondsLeft(null);
        void onIdleRef.current();
      } else if (state.warning) {
        setWarningSecondsLeft(state.secondsLeft);
      } else {
        setWarningSecondsLeft(null);
      }
    }, 1000);

    return () => {
      clearInterval(tick);
      for (const evt of events) {
        window.removeEventListener(evt, onUserEvent);
      }
      window.removeEventListener('storage', onStorage);
    };
  }, [enabled, recordActivity, timeoutMs, warningMs]);

  return { warningSecondsLeft, staySignedIn };
}
