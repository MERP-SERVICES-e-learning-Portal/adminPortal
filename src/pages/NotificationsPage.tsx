import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Send } from 'lucide-react';
import { Button, EmptyState, SegmentedControl } from '@/components/ui';
import { AdminPage, useAdmin } from '@/layouts/AdminShell';
import { NotificationList } from '@/components/NotificationList';

export default function AdminNotifications() {
  const A = useAdmin();
  const navigate = useNavigate();
  const [f, setF] = useState<'all' | 'unread'>('all');
  const all = A.state.notifications
    .filter((n) => n.to === 'admin')
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  const items = all.filter((n) => f === 'all' || !n.read);
  const unread = all.filter((n) => !n.read).length;

  return (
    <AdminPage
      title="Notifications"
      heading="Notifications"
      description="Registrations, purchases, submissions and payment issues"
      actions={
        <Button size="small" variant="ghost" icon={CheckCheck} disabled={!unread} onClick={() => A.markAllRead('admin')}>
          Mark all read
        </Button>
      }
    >
      <SegmentedControl
        className="mb-4"
        ariaLabel="Filter notifications"
        value={f}
        onChange={setF}
        options={[{ value: 'all', label: 'All', count: all.length }, { value: 'unread', label: 'Unread', count: unread }]}
      />
      {items.length ? (
        <NotificationList items={items} onOpen={(n) => { A.markRead(n.id); if (n.link) navigate(n.link); }} />
      ) : (
        <EmptyState icon={Bell} title="You’re all caught up" />
      )}
      <p className="mt-3 flex items-center gap-1.5 text-caption text-fg-tertiary">
        <Send size={12} /> Email copies are sent when email notifications are on (Settings).
      </p>
    </AdminPage>
  );
}
