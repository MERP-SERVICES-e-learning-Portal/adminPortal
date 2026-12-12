import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Clock, ShieldX } from 'lucide-react';
import { Button, EmptyState, PageSkeleton } from '@/components/ui';
import { useAuth } from '@/store/AuthContext';

const ALLOWED_PORTAL_ROLES = ['INSTRUCTOR', 'ORG_ADMIN', 'SUPER_ADMIN'] as const;

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, loading, logout, refreshProfile } = useAuth();
  const { pathname } = useLocation();

  if (loading) return <PageSkeleton />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(pathname)}`} replace />;

  if (!ALLOWED_PORTAL_ROLES.includes(user.role as (typeof ALLOWED_PORTAL_ROLES)[number])) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md items-center px-4">
        <EmptyState
          icon={ShieldX}
          title="Portal access required"
          description="This portal is restricted to Instructors, Org Admins, and Super Admins."
          action={<Button onClick={() => void logout()}>Sign in with authorized account</Button>}
        />
      </div>
    );
  }

  if (user.role !== 'SUPER_ADMIN' && user.verificationStatus && user.verificationStatus !== 'VERIFIED') {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md items-center px-4">
        <EmptyState
          icon={Clock}
          title="Account pending Super Admin approval"
          description={`Your ${user.role} account (${user.email}) is currently ${user.verificationStatus}. A Super Admin must vet and approve your access before you enter the portal.`}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="secondary" onClick={() => void refreshProfile()}>
                Check approval status
              </Button>
              <Button variant="ghost" onClick={() => void logout()}>
                Sign out
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  return <>{children}</>;
}
