import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  backendApi,
  type BackendRole,
  type BackendUserProfile,
} from '@/lib/backendApi';
import { API_BASE_URL, tokenStore } from '@/lib/http';
import { hasAnyPermission, hasPermission, type Permission } from '@/lib/rbac';

interface AuthContextValue {
  user: BackendUserProfile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<BackendUserProfile>;
  register: (input: {
    fullName: string;
    email: string;
    password: string;
    role: 'INSTRUCTOR' | 'ORG_ADMIN';
  }) => Promise<BackendUserProfile>;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
  hasRole: (...roles: BackendRole[]) => boolean;
  can: (permission: Permission) => boolean;
  canAny: (...permissions: Permission[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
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

  const login = useCallback(
    async (email: string, password: string) => {
      queryClient.clear();
      const profile = await backendApi.auth.login(email, password);
      setUser(profile);
      return profile;
    },
    [queryClient],
  );

  const register = useCallback(
    async (input: {
      fullName: string;
      email: string;
      password: string;
      role: 'INSTRUCTOR' | 'ORG_ADMIN';
    }) => {
      queryClient.clear();
      const profile = await backendApi.auth.register(input);
      setUser(profile);
      return profile;
    },
    [queryClient],
  );

  const refreshProfile = useCallback(async () => {
    const profile = await backendApi.auth.me();
    setUser(profile);
  }, []);

  const logout = useCallback(async () => {
    try {
      await backendApi.auth.logout();
    } finally {
      queryClient.clear();
      setUser(null);
    }
  }, [queryClient]);

  const hasRole = useCallback(
    (...roles: BackendRole[]) => Boolean(user && roles.includes(user.role)),
    [user],
  );

  const can = useCallback(
    (permission: Permission) => hasPermission(user?.role, permission),
    [user],
  );

  const canAny = useCallback(
    (...permissions: Permission[]) => hasAnyPermission(user?.role, permissions),
    [user],
  );

  return (
    <AuthContext.Provider value={{ user, loading, login, register, refreshProfile, logout, hasRole, can, canAny }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
