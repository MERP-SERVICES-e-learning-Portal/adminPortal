import { Award, Bell, BookOpen, ClipboardCheck, CreditCard, MessageSquare, UserPlus, Video } from 'lucide-react';
import { CategoryIcon, ListRow, type Accent } from '@/components/ui';
import type { AppNotification, NotificationKind } from '@/store/AdminStore';
import { relativeDays } from '@/lib/utils';

export const NOTIF_META: Record<NotificationKind, { icon: typeof Bell; accent: Accent }> = {
  feedback: { icon: MessageSquare, accent: 'blue' },
  revision: { icon: MessageSquare, accent: 'orange' },
  approved: { icon: ClipboardCheck, accent: 'green' },
  deadline: { icon: Bell, accent: 'yellow' },
  live: { icon: Video, accent: 'violet' },
  purchase: { icon: BookOpen, accent: 'pink' },
  certificate: { icon: Award, accent: 'yellow' },
  submission: { icon: ClipboardCheck, accent: 'brand' },
  task: { icon: ClipboardCheck, accent: 'brand' },
  registration: { icon: UserPlus, accent: 'blue' },
  payment: { icon: CreditCard, accent: 'orange' },
};

export function NotificationList({ items, onOpen }: { items: AppNotification[]; onOpen: (n: AppNotification) => void }) {
  return (
    <div className="overflow-hidden rounded-lg border border-line">
      {items.map((n) => {
        const m = NOTIF_META[n.kind];
        return (
          <ListRow
            key={n.id}
            onClick={() => onOpen(n)}
            className={`rounded-none border-b border-line last:border-0 ${n.read ? '' : 'bg-brand-subtle'}`}
            leading={<CategoryIcon icon={m.icon} accent={m.accent} size="small" />}
            title={
              <span className="flex items-center gap-2">
                {!n.read && <span className="h-2 w-2 shrink-0 rounded-full bg-accent-yellow" aria-label="Unread" />}
                {n.title}
              </span>
            }
            subtitle={n.body}
            trailingSub={relativeDays(n.createdAt)}
          />
        );
      })}
    </div>
  );
}
