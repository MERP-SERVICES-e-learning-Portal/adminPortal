import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { safeStorage } from '@/lib/utils';

export type ThemePreference = 'light' | 'dark' | 'system';
type Ctx = { preference: ThemePreference; resolved: 'light' | 'dark'; setPreference: (p: ThemePreference) => void; toggle: () => void };

const ThemeContext = createContext<Ctx | null>(null);
const media = () => window.matchMedia('(prefers-color-scheme: dark)');

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPref] = useState<ThemePreference>(() => (safeStorage.get('merp-theme') as ThemePreference) || 'system');
  const [systemDark, setSystemDark] = useState(() => media().matches);

  useEffect(() => {
    const m = media();
    const on = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);

  const resolved = preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;

  useEffect(() => {
    document.documentElement.dataset.theme = resolved;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'dark' ? '#141116' : '#FFFFFF');
  }, [resolved]);

  const setPreference = (p: ThemePreference) => { setPref(p); safeStorage.set('merp-theme', p); };
  const toggle = () => setPreference(resolved === 'dark' ? 'light' : 'dark');

  return <ThemeContext.Provider value={{ preference, resolved, setPreference, toggle }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
