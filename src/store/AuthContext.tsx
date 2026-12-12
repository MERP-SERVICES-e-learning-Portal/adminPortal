import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  backendApi,
  type BackendRole,
  type BackendUserProfile,
} from '@/lib/backendApi';
import { API_BASE_URL, tokenStore } from '@/lib/http';

interface AuthContextValue {
  user: BackendUserProfile | null;
  loading: boolean;
  login: (organizationSlug: string, email: string, password: string) => Promise<BackendUserProfile>;
  logout: () => Promise<void>;
  hasRole: (...roles: BackendRole[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<BackendUserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      const refreshToken = tokenStore.getRefreshToken();
      if (!refreshToken) {
        if (active) setLoading(false);
        return;
      }
      try {
        const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
        if (!res.ok) {
          tokenStore.clear();
          return;
        }
        const tokens = (await res.json()) as { accessToken: string; refreshToken: string };
        tokenStore.setTokens(tokens.accessToken, tokens.refreshToken);
        const profile = await backendApi.auth.me();
        if (active) setUser(profile);
      } catch {
        tokenStore.clear();
      } finally {
        if (active) setLoading(false);
      }
    }
    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (organizationSlug: string, email: string, password: string) => {
    const profile = await backendApi.auth.login(organizationSlug, email, password);
    setUser(profile);
    return profile;
  }, []);

  const logout = useCallback(async () => {
    await backendApi.auth.logout();
    setUser(null);
  }, []);

  const hasRole = useCallback(
    (...roles: BackendRole[]) => Boolean(user && roles.includes(user.role)),
    [user],
  );

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, hasRole }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
