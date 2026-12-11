import type { BadgeTone } from '@/components/ui';
import type { AuditAction } from '@/store/AdminStore';

export type ActivityGroup =
  | 'reviews'
  | 'courses'
  | 'students'
  | 'payments'
  | 'certificates'
  | 'live'
  | 'settings'
  | 'companies'
  | 'communications';

export const AUDIT_META: Record<
  AuditAction,
  { label: string; group: ActivityGroup; tone: BadgeTone }
> = {
  'review.approved': { label: 'Approved submission', group: 'reviews', tone: 'success' },
  'review.revision': { label: 'Requested revision', group: 'reviews', tone: 'warning' },
  'certificate.revoked': { label: 'Revoked certificate', group: 'certificates', tone: 'danger' },
  'certificate.reinstated': { label: 'Reinstated certificate', group: 'certificates', tone: 'success' },
  'certificate.issued': { label: 'Issued certificate', group: 'certificates', tone: 'brand' },
  'course.created': { label: 'Created course', group: 'courses', tone: 'brand' },
  'course.updated': { label: 'Updated course', group: 'courses', tone: 'neutral' },
  'course.price': { label: 'Updated course price', group: 'courses', tone: 'highlight' },
  'course.status': { label: 'Changed course status', group: 'courses', tone: 'info' },
  'user.deactivated': { label: 'Deactivated account', group: 'students', tone: 'danger' },
  'user.activated': { label: 'Reactivated account', group: 'students', tone: 'success' },
  'payment.refunded': { label: 'Refunded payment', group: 'payments', tone: 'highlight' },
  'live.scheduled': { label: 'Scheduled live session', group: 'live', tone: 'info' },
  'live.updated': { label: 'Updated live session', group: 'live', tone: 'neutral' },
  'live.cancelled': { label: 'Cancelled live session', group: 'live', tone: 'danger' },
  'live.recording': { label: 'Added session recording', group: 'live', tone: 'neutral' },
  'settings.updated': { label: 'Updated settings', group: 'settings', tone: 'neutral' },
  'company.onboarded': { label: 'Submitted onboarding', group: 'companies', tone: 'brand' },
  'company.status': { label: 'Updated company status', group: 'companies', tone: 'info' },
  'email.campaign_sent': { label: 'Sent email broadcast', group: 'communications', tone: 'success' },
};

export function describeAuditAction(action: AuditAction | string) {
  return (
    AUDIT_META[action as AuditAction] ?? {
      label: action.replace(/[._]/g, ' '),
      group: 'settings' as ActivityGroup,
      tone: 'neutral' as BadgeTone,
    }
  );
}
