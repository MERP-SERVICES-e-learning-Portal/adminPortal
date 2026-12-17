import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Clock, Lock, ShieldX } from 'lucide-react';
import { Button, EmptyState, PageSkeleton } from '@/components/ui';
import { getRolePolicy, isPortalRole, type Permission } from '@/lib/rbac';
import { useAuth } from '@/store/AuthContext';

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, loading, logout, refreshProfile } = useAuth();
  const { pathname } = useLocation();

  if (loading) return <PageSkeleton />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(pathname)}`} replace />;

  if (!isPortalRole(user.role)) {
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

export function RequirePermission({
  permission,
  children,
}: {
  permission: Permission;
  children: ReactNode;
}) {
  const { user, can } = useAuth();

  if (!can(permission)) {
    const policy = getRolePolicy(user?.role);
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-lg items-center justify-center px-4">
        <EmptyState
          icon={Lock}
          title="403 — Insufficient permissions"
          description={`Your current role (${policy.label}) does not grant "${permission}". Contact a Super Admin if you need elevated access.`}
          action={
            <Button to="/" variant="primary">
              Return to Dashboard
            </Button>
          }
        />
      </div>
    );
  }

  return <>{children}</>;
}
