import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ShieldX } from 'lucide-react';
import { Button, EmptyState } from '@/components/ui';
import { useStore } from '@/store/AdminStore';

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, logout } = useStore();
  const { pathname } = useLocation();
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(pathname)}`} replace />;
  if (user.role !== 'admin') {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md items-center px-4">
        <EmptyState
          icon={ShieldX}
          title="Administrator access required"
          description="This portal is restricted to MERP Academy administrators."
          action={<Button onClick={() => logout()}>Sign in as administrator</Button>}
        />
      </div>
    );
  }
  return <>{children}</>;
}
