import { CheckSquare, ClipboardList, PlayCircle } from 'lucide-react';
import { Badge } from '@/components/ui';
import { ASSIGNMENT_STATUS, COURSE_STATUS, type AssignmentStatus, type CourseStatus } from '@/lib/status';
import type { ActivityKind } from '@/data/courses';

export function StatusBadge({ status }: { status: AssignmentStatus }) {
  const s = ASSIGNMENT_STATUS[status];
  return <Badge tone={s.tone} dot>{s.label}</Badge>;
}

export function CourseStatusBadge({ status }: { status: CourseStatus }) {
  const s = COURSE_STATUS[status];
  return <Badge tone={s.tone} dot>{s.label}</Badge>;
}

export const KIND_META: Record<ActivityKind, { icon: typeof ClipboardList; accent: 'brand' | 'pink' | 'yellow'; label: string }> = {
  task: { icon: ClipboardList, accent: 'brand', label: 'Practical task' },
  lesson: { icon: PlayCircle, accent: 'pink', label: 'Lesson' },
  assessment: { icon: CheckSquare, accent: 'yellow', label: 'Assessment' },
};
