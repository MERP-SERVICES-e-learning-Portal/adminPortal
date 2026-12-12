import { useState, type FormEvent } from 'react';
import { KeyRound, Save, User as UserIcon } from 'lucide-react';
import { Badge, Button, Card, PageHeader, TextInput, useToast } from '@/components/ui';
import { backendApi } from '@/lib/backendApi';
import { ApiError } from '@/lib/http';
import { useAuth } from '@/store/AuthContext';

export default function ProfilePage() {
  const { user } = useAuth();
  const toast = useToast();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) return;
    setSavingProfile(true);
    try {
      await backendApi.auth.updateMe(fullName.trim());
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
        title="Profile & Security"
        description="Manage your administrator profile and authentication credentials."
      />

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-title-sm font-semibold">
              <UserIcon size={16} /> Account Details
            </h2>
            <Badge tone="brand">{user?.role}</Badge>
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
    </div>
  );
}
