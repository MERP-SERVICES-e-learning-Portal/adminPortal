import { BarChart3, Briefcase, Code2, Megaphone, PenTool, Rocket, Shield, Blocks, type LucideIcon } from 'lucide-react';
import type { Course } from '@/data/courses';
import { cn } from '@/lib/utils';

/**
 * Course thumbnail — generated art (no stock images) so it themes with the brand.
 * Swap for real thumbnails from the CMS later: keep the 16:10 frame and radius.
 */
export const COURSE_ICONS: Record<Course['icon'], LucideIcon> = {
  design: PenTool, product: Rocket, code: Code2, data: BarChart3, marketing: Megaphone, career: Briefcase, security: Shield, nocode: Blocks,
};

export const GRADIENTS: Record<string, string> = {
  brand: 'linear-gradient(135deg,#671355 0%,#A23A8A 55%,#FFCCF4 130%)',
  violet: 'linear-gradient(135deg,#4C2A9A 0%,#8B5CF6 60%,#FFCCF4 140%)',
  blue: 'linear-gradient(135deg,#1E3A8A 0%,#3B82F6 60%,#BFDBFE 140%)',
  green: 'linear-gradient(135deg,#14532D 0%,#218653 60%,#BBF7D0 140%)',
  orange: 'linear-gradient(135deg,#9A3412 0%,#FF7A45 60%,#FED7AA 140%)',
  yellow: 'linear-gradient(135deg,#671355 0%,#B48A1E 50%,#DCC921 100%)',
  black: 'linear-gradient(135deg,#141116 0%,#3D3542 60%,#671355 140%)',
  pink: 'linear-gradient(135deg,#A23A8A 0%,#F3A6E2 60%,#FFF1FB 130%)',
};

export function CourseThumbnail({ course, className, size = 'md' }: { course: Course; className?: string; size?: 'sm' | 'md' | 'lg' }) {
  const Icon = COURSE_ICONS[course.icon];
  const px = size === 'lg' ? 88 : size === 'sm' ? 28 : 56;
  return (
    <div data-ds="CourseThumbnail" className={cn('relative aspect-[16/10] overflow-hidden', className)} style={{ background: GRADIENTS[course.accent] }} role="img" aria-label={`${course.title} thumbnail`}>
      {/* soft grid pattern */}
      <svg className="absolute inset-0 h-full w-full opacity-[0.12]" aria-hidden>
        <defs><pattern id={`g-${course.id}`} width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#fff" strokeWidth="1" /></pattern></defs>
        <rect width="100%" height="100%" fill={`url(#g-${course.id})`} />
      </svg>
      <div className="absolute -bottom-10 -right-10 h-44 w-44 rounded-full bg-white/10 blur-2xl" aria-hidden />
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="relative flex items-center justify-center rounded-lg bg-white/15 p-4 text-white backdrop-blur-sm ring-1 ring-white/25">
          <Icon size={px} strokeWidth={1.5} />
        </span>
      </div>
    </div>
  );
}
