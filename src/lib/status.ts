import type { BadgeTone } from '@/components/ui/Display';

/** PRD §6.5 Assignment statuses */
export type AssignmentStatus = 'not_started' | 'in_progress' | 'submitted' | 'under_review' | 'revision_required' | 'approved';
export const ASSIGNMENT_STATUS: Record<AssignmentStatus, { label: string; tone: BadgeTone }> = {
  not_started: { label: 'Not Started', tone: 'neutral' },
  in_progress: { label: 'In Progress', tone: 'info' },
  submitted: { label: 'Submitted', tone: 'brand' },
  under_review: { label: 'Under Review', tone: 'highlight' },
  revision_required: { label: 'Revision Required', tone: 'danger' },
  approved: { label: 'Approved', tone: 'success' },
};

/** PRD §4.1 Course statuses */
export type CourseStatus = 'not_started' | 'in_progress' | 'completed';
export const COURSE_STATUS: Record<CourseStatus, { label: string; tone: BadgeTone }> = {
  not_started: { label: 'Not Started', tone: 'neutral' },
  in_progress: { label: 'In Progress', tone: 'info' },
  completed: { label: 'Completed', tone: 'success' },
};

/** PRD §6.6 Lesson level */
export type LessonStatus = 'not_started' | 'in_progress' | 'completed';

/** Payment statuses (PRD §6.2) — refunded added for open decision #7. */
export const PAYMENT_STATUS: Record<'success' | 'failed' | 'pending' | 'refunded', { label: string; tone: BadgeTone }> = {
  success: { label: 'Successful', tone: 'success' },
  pending: { label: 'Pending', tone: 'highlight' },
  failed: { label: 'Failed', tone: 'danger' },
  refunded: { label: 'Refunded', tone: 'neutral' },
};
