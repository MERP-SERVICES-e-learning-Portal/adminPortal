import type { ReactNode } from 'react';
import { Award, BookOpen, CheckCircle2, ClipboardCheck, Lock, ShieldCheck, TrendingUp } from 'lucide-react';
import { Badge, Logo, SkipLink, ThemeToggle } from '@/components/ui';

const BUSINESS_PILLARS = [
  { icon: BookOpen, title: 'Programs & Curriculum', desc: 'Create courses, lessons, and hands-on projects with ease.' },
  { icon: ClipboardCheck, title: 'Student Success', desc: 'Review submitted work and guide learners with clear feedback.' },
  { icon: TrendingUp, title: 'Payments & Growth', desc: 'Track enrolments, course revenue, and refunds in one view.' },
  { icon: Award, title: 'Certificates & Trust', desc: 'Award verified completion certificates automatically.' },
] as const;

export default function AuthShell({
  title,
  subtitle,
  badgeLabel = 'Authorized team access',
  badgeIcon: BadgeIcon = ShieldCheck,
  size = 'md',
  children,
  footer,
}: {
  title: string;
  subtitle?: ReactNode;
  badgeLabel?: string;
  badgeIcon?: typeof ShieldCheck;
  size?: 'md' | 'lg';
  children: ReactNode;
  footer?: ReactNode;
}) {
  const maxWidth = size === 'lg' ? 'max-w-[580px]' : 'max-w-[460px]';
  return (
    <div className="grid min-h-dvh bg-app lg:grid-cols-[1fr_minmax(0,520px)] xl:grid-cols-[1fr_minmax(0,600px)]">
      <SkipLink />

      <div className="flex flex-col justify-between px-4 py-4 sm:px-8 sm:py-6 lg:px-12">
        <header className="flex items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-center gap-2.5">
            <Logo to="/login" />
            <Badge tone="neutral" className="hidden sm:inline-flex">Admin Portal</Badge>
          </div>
          <ThemeToggle variant="icon" />
        </header>

        <main id="main" tabIndex={-1} className={`mx-auto my-6 w-full ${maxWidth} outline-none focus-visible:shadow-none sm:my-10`}>
          <div className="rounded-xl border border-line bg-canvas p-5 shadow-md transition-shadow duration-300 hover:shadow-float animate-fade-up sm:p-8">
            <div className="mb-6">
              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-brand-subtle px-2.5 py-1 text-label-sm text-fg-brand">
                <BadgeIcon size={13} strokeWidth={2.25} aria-hidden />
                <span>{badgeLabel}</span>
              </div>
              <h1 className="text-h2 text-fg sm:text-h1">{title}</h1>
              {subtitle && <p className="mt-1.5 text-body-md text-fg-secondary">{subtitle}</p>}
            </div>

            {children}

            {footer && <div className="mt-6 border-t border-line pt-4 text-body-md text-fg-secondary">{footer}</div>}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5 lg:hidden animate-fade-up">
            {BUSINESS_PILLARS.map(({ icon: Icon, title: itemTitle }) => (
              <div key={itemTitle} className="flex items-center gap-2 rounded-lg border border-line bg-canvas/80 px-3 py-2.5 text-caption text-fg-secondary">
                <Icon size={14} className="shrink-0 text-fg-brand" aria-hidden />
                <span className="truncate font-medium text-fg">{itemTitle}</span>
              </div>
            ))}
          </div>
        </main>

        <footer className={`mx-auto flex w-full ${maxWidth} flex-wrap items-center justify-between gap-2 text-caption text-fg-tertiary`}>
          <span>© {new Date().getFullYear()} MERP Academy</span>
          <span className="inline-flex items-center gap-1">
            <Lock size={11} aria-hidden /> Private leadership portal
          </span>
        </footer>
      </div>

      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-[#3A1832] via-[#551045] to-[#1D0C19] p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="bg-grid-pattern pointer-events-none absolute inset-0 opacity-60" aria-hidden />
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#FFCCF4]/20 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-28 -left-20 h-80 w-80 rounded-full bg-[#DCC921]/15 blur-3xl" aria-hidden />

        <div className="relative flex items-center justify-between animate-fade-in">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-label-sm tracking-wide text-white/95 backdrop-blur-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-[#DCC921]" aria-hidden />
            MERP ACADEMY · ADMINISTRATION
          </span>
        </div>

        <div className="relative my-auto py-8 animate-fade-up">
          <h2 className="text-display-lg leading-tight text-white">Run your academy with clarity.</h2>
          <p className="mt-3 max-w-md text-body-lg text-white/80">
            Design programs, guide student progress, host live sessions, and grow your academy revenue — all in one place.
          </p>

          <ul className="mt-8 grid grid-cols-2 gap-3.5">
            {BUSINESS_PILLARS.map(({ icon: Icon, title: itemTitle, desc }, idx) => (
              <li
                key={itemTitle}
                style={{ animationDelay: `${80 + idx * 60}ms`, animationFillMode: 'backwards' }}
                className="group flex flex-col gap-2.5 rounded-xl border border-white/15 bg-white/[0.08] p-4 backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.13] animate-fade-up"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-[#FFCCF4] transition-transform duration-200 group-hover:scale-105">
                  <Icon size={18} aria-hidden />
                </span>
                <div>
                  <p className="text-label-lg text-white">{itemTitle}</p>
                  <p className="mt-0.5 text-caption leading-relaxed text-white/75">{desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-white/15 pt-4 text-caption text-white/75">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 size={13} className="text-[#DCC921]" aria-hidden />
            Private team workspace
          </span>
          <span aria-hidden>·</span>
          <span>Activity history tracked</span>
          <span aria-hidden>·</span>
          <span>Secure sign-in</span>
        </div>
      </aside>
    </div>
  );
}
