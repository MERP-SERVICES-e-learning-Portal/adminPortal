import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, KeyRound, Laptop, LogOut, Save, ShieldCheck, User as UserIcon } from 'lucide-react';
import { Avatar, Badge, Button, Card, PageHeader, SectionHeader, TextInput, useToast } from '@/components/ui';
import { backendApi } from '@/lib/backendApi';
import { ApiError } from '@/lib/http';
import { getRolePolicy, listPermissions } from '@/lib/rbac';
import { useAuth } from '@/store/AuthContext';

export default function ProfilePage() {
  const { user, refreshProfile } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  const policy = getRolePolicy(user?.role);
  const permissions = listPermissions(user?.role);

  const { data: sessions = [], isFetching: sessionsLoading } = useQuery({
    queryKey: ['auth', 'sessions'],
    queryFn: () => backendApi.auth.listSessions(),
  });

  const revokeSessionMutation = useMutation({
    mutationFn: (sessionId: string) => backendApi.auth.revokeSession(sessionId),
    onSuccess: () => {
      toast('Session revoked');
      void queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] });
    },
    onError: (err) => toast(err instanceof ApiError ? err.message : 'Failed to revoke session', 'danger'),
  });

  const revokeAllMutation = useMutation({
    mutationFn: () => backendApi.auth.revokeAllSessions(),
    onSuccess: (res) => {
      toast(`Revoked ${res.revokedCount} active session(s)`);
      void queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] });
    },
    onError: (err) => toast(err instanceof ApiError ? err.message : 'Failed to revoke sessions', 'danger'),
  });

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) return;
    setSavingProfile(true);
    try {
      await backendApi.auth.updateMe(fullName.trim());
      await refreshProfile();
      toast('Profile updated');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Failed to update profile', 'danger');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentPassword || newPassword.length < 8) {
      toast('New password must be at least 8 characters', 'danger');
      return;
    }
    setSavingPw(true);
    try {
      await backendApi.auth.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      toast('Password updated');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Password change failed', 'danger');
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Account, Security &amp; Access"
        description="Manage your administrator profile, authentication credentials, active sessions, and RBAC permissions."
      />

      <Card className="flex flex-col gap-4 bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <Avatar name={user?.fullName || 'Administrator'} size={48} accent="brand" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-title-sm font-semibold">{user?.fullName}</span>
              <Badge tone={policy.badgeTone}>{policy.label}</Badge>
              {user?.verificationStatus && (
                <Badge tone={user.verificationStatus === 'VERIFIED' ? 'success' : 'info'}>
                  {user.verificationStatus}
                </Badge>
              )}
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-body-sm text-fg-secondary">
              <Building2 size={14} />
              {user?.organization?.name || 'Organization'} · {policy.scopeLabel}
            </p>
          </div>
        </div>
        <div className="text-caption text-fg-tertiary">
          Account ID: <span className="font-mono text-fg-secondary">{user?.id}</span>
        </div>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-title-sm font-semibold">
              <UserIcon size={16} /> Account Details
            </h2>
            <Badge tone={policy.badgeTone}>{user?.role}</Badge>
          </div>
          <form onSubmit={(e) => void handleProfileSave(e)} className="space-y-4">
            <TextInput label="Email" value={user?.email || ''} disabled />
            <TextInput
              label="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
            <Button type="submit" icon={Save} loading={savingProfile}>
              Save profile
            </Button>
          </form>
        </Card>

        <Card className="space-y-4 p-5">
          <h2 className="flex items-center gap-2 text-title-sm font-semibold">
            <KeyRound size={16} /> Change Password
          </h2>
          <form onSubmit={(e) => void handlePasswordChange(e)} className="space-y-4">
            <TextInput
              label="Current Password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
            <TextInput
              label="New Password (min 8 chars)"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <Button type="submit" loading={savingPw}>
              Update password
            </Button>
          </form>
        </Card>
      </div>

      <Card className="p-5">
        <SectionHeader
          title={
            <span className="flex items-center gap-2">
              <ShieldCheck size={17} className="text-fg-brand" />
              Active RBAC Capabilities ({permissions.length})
            </span>
          }
          subtitle={`Permissions granted to ${policy.label} (${policy.scopeLabel})`}
        />
        <div className="mt-4 flex flex-wrap gap-2">
          {permissions.map((perm) => (
            <Badge key={perm} tone="neutral" className="font-mono">
              {perm}
            </Badge>
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionHeader
            title={
              <span className="flex items-center gap-2">
                <Laptop size={17} className="text-fg-brand" />
                Active Sessions &amp; Devices ({sessions.length})
              </span>
            }
            subtitle="Inspect active refresh-token sessions and revoke compromised devices."
          />
          {sessions.length > 0 && (
            <Button
              variant="secondary"
              icon={LogOut}
              loading={revokeAllMutation.isPending}
              onClick={() => revokeAllMutation.mutate()}
            >
              Revoke All Sessions
            </Button>
          )}
        </div>
        <div className="mt-4 divide-y divide-line">
          {sessions.length === 0 && !sessionsLoading ? (
            <p className="py-2 text-body-sm text-fg-secondary">No active sessions recorded yet.</p>
          ) : (
            sessions.map((s) => (
              <div key={s.id} className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <div className="truncate text-body-sm font-medium text-fg">
                    {s.userAgent || 'Browser / API Client'}
                  </div>
                  <div className="text-caption text-fg-secondary">
                    IP: {s.ipAddress || 'unknown'} · Last active {new Date(s.lastActiveAt).toLocaleString()}
                  </div>
                </div>
                <Button
                  variant="secondary"
                  loading={revokeSessionMutation.isPending}
                  onClick={() => revokeSessionMutation.mutate(s.id)}
                >
                  Revoke
                </Button>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
