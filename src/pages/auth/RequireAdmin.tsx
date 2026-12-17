import { useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { CheckCircle2, Clock, Lock, RefreshCw, ShieldCheck, ShieldX } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageSkeleton } from '@/components/ui';
import { getRolePolicy, isPortalRole, type Permission } from '@/lib/rbac';
import { useAuth } from '@/store/AuthContext';

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, loading, logout, refreshProfile } = useAuth();
  const { pathname } = useLocation();
  const [checking, setChecking] = useState(false);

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

  if (user.role !== 'SUPER_ADMIN' && user.verificationStatus !== 'VERIFIED') {
    const policy = getRolePolicy(user.role);
    const statusLabel = user.verificationStatus ?? 'PENDING_REVIEW';
    const isRejected = statusLabel === 'REJECTED';

    const handleRefresh = async () => {
      setChecking(true);
      try {
        await refreshProfile();
      } finally {
        setChecking(false);
      }
    };

    return (
      <div className="mx-auto flex min-h-dvh max-w-lg items-center px-4 py-10">
        <Card className="w-full space-y-5 p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-subtle text-fg-brand">
                {isRejected ? <ShieldX size={22} /> : <Clock size={22} />}
              </div>
              <div>
                <h1 className="text-title-md font-semibold">
                  {isRejected ? 'Portal access declined' : 'Onboarding & Vetting Status'}
                </h1>
                <p className="text-caption text-fg-secondary">
                  {user.fullName} · {user.email}
                </p>
              </div>
            </div>
            <Badge tone={isRejected ? 'danger' : 'warning'}>{statusLabel}</Badge>
          </div>

          <div className="space-y-3 rounded-xl border border-line bg-surface p-4 text-body-sm">
            <div className="flex items-center gap-3">
              <CheckCircle2 size={18} className="shrink-0 text-fg-success" />
              <div className="flex-1">
                <p className="font-medium text-fg">1. Account Created</p>
                <p className="text-caption text-fg-secondary">
                  Registered for <span className="font-medium">{policy.label}</span> ({policy.scopeLabel})
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {isRejected ? (
                <ShieldX size={18} className="shrink-0 text-fg-danger" />
              ) : (
                <Clock size={18} className="shrink-0 text-fg-brand" />
              )}
              <div className="flex-1">
                <p className="font-medium text-fg">2. Super Admin Four-Eyes Review</p>
                <p className="text-caption text-fg-secondary">
                  {isRejected
                    ? 'Your request was declined during vetting. Contact your platform administrator.'
                    : 'A Super Admin is reviewing your credentials before unlocking your workspace.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 opacity-60">
              <ShieldCheck size={18} className="shrink-0 text-fg-tertiary" />
              <div className="flex-1">
                <p className="font-medium text-fg">3. Workspace Unlocked</p>
                <p className="text-caption text-fg-secondary">
                  Full access to your {policy.scopeLabel}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="ghost" onClick={() => void logout()}>
              Sign out
            </Button>
            <Button
              variant="primary"
              icon={RefreshCw}
              loading={checking}
              onClick={() => void handleRefresh()}
            >
              Check approval status
            </Button>
          </div>
        </Card>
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
