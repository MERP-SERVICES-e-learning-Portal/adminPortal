import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownRight, ArrowUpRight, ChevronRight, Info, type LucideIcon } from 'lucide-react';
import { cn, initials, splitDecimal } from '@/lib/utils';

/* ------------------------------------------------------------------ */
/** Figma: Badge — Tone=Success|Danger|Info|Neutral|Brand|Highlight|Warning. Props: Label, Show icon. v2: soft pill chips. */
export type BadgeTone = 'success' | 'danger' | 'info' | 'neutral' | 'brand' | 'highlight' | 'warning';
const tones: Record<BadgeTone, string> = {
  success: 'bg-tint-success text-fg-success',
  danger: 'bg-tint-danger text-fg-danger',
  info: 'bg-tint-info text-fg-info',
  neutral: 'bg-subtle text-fg-secondary',
  brand: 'bg-brand-subtle text-fg-brand',
  highlight: 'bg-highlight text-fg-warning',
  warning: 'bg-highlight text-fg-warning',
};
export function Badge({ tone = 'neutral', icon: Icon, children, className, dot }: { tone?: BadgeTone; icon?: LucideIcon; children: ReactNode; className?: string; dot?: boolean }) {
  return (
    <span data-ds="Badge" data-tone={tone} className={cn('inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-label-sm ring-1 ring-inset ring-current/15', tones[tone], className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />}
      {Icon && <Icon size={12} strokeWidth={2.25} aria-hidden />}
      {children}
    </span>
  );
}

/** Delta pill — “+12% vs last week”. Never color alone: arrow + sign. */
export function ChangeBadge({ value, suffix }: { value: number; suffix?: string }) {
  const up = value >= 0;
  return (
    <span className="inline-flex items-center gap-1.5 text-caption text-fg-secondary">
      <span className={cn('inline-flex items-center gap-0.5 rounded-full px-1.5 py-px text-label-sm', up ? 'bg-tint-success text-fg-success' : 'bg-tint-danger text-fg-danger')}>
        {up ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}{up ? '+' : '−'}{Math.abs(value)}%
      </span>
      {suffix}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/** Figma: Category Icon — Accent=Brand|Yellow|Pink|Blue|Violet|Orange|Green|Black, Size. v2: soft tinted chip (reference: Panacea). */
export type Accent = 'brand' | 'yellow' | 'pink' | 'blue' | 'violet' | 'orange' | 'green' | 'black' | 'red';
const accentVar: Record<Accent, string> = {
  brand: 'var(--color-accent-brand)', yellow: 'var(--color-accent-yellow)', pink: 'var(--color-accent-pink)', blue: 'var(--color-accent-blue)',
  violet: 'var(--color-accent-violet)', orange: 'var(--color-accent-orange)', green: 'var(--color-accent-green)', black: 'var(--color-text-primary)', red: 'var(--color-accent-red)',
};
export const tintStyle = (accent: Accent, pct = 12): CSSProperties => ({
  color: accentVar[accent],
  backgroundColor: `color-mix(in srgb, ${accentVar[accent]} ${pct}%, transparent)`,
  boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${accentVar[accent]} 18%, transparent)`,
});
const ciSize = { large: ['h-10 w-10', 20], medium: ['h-9 w-9', 18], small: ['h-7 w-7', 15] } as const;
export function CategoryIcon({ icon: Icon, accent = 'brand', size = 'medium', className }: { icon: LucideIcon; accent?: Accent; size?: keyof typeof ciSize; className?: string }) {
  const [s, px] = ciSize[size];
  return (
    <span data-ds="CategoryIcon" data-accent={accent} style={tintStyle(accent)} className={cn('inline-flex shrink-0 items-center justify-center rounded-md', s, className)}>
      <Icon size={px} strokeWidth={2} aria-hidden />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/**
 * New (v2): Stat Card — KPI tile (reference: Truxt / Fleetops / Wuraola admin).
 * Icon chip + label row, big number, optional delta and footer/mini-visual.
 */
export function StatCard({ icon, accent = 'brand', label, value, suffix, change, changeSuffix = 'vs last week', footer, children, to, className }: {
  icon: LucideIcon; accent?: Accent; label: string; value: string; suffix?: string; change?: number; changeSuffix?: string;
  footer?: ReactNode; children?: ReactNode; to?: string; className?: string;
}) {
  const [int, dec] = splitDecimal(value);
  const body = (
    <>
      <div className="flex items-center gap-2.5">
        <CategoryIcon icon={icon} accent={accent} size="small" />
        <span className="min-w-0 flex-1 text-label-md leading-tight text-fg-secondary">{label}</span>
        {to && <ArrowUpRight size={16} className="hidden shrink-0 text-icon-secondary transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-fg sm:block" aria-hidden />}
      </div>
      <div className="mt-3 flex items-end justify-between gap-3">
        <span className="min-w-0 truncate text-kpi tabular text-fg max-sm:text-h2">{int}<span className="text-fg-tertiary">{dec}</span>{suffix && <span className="ml-1.5 text-body-md font-medium text-fg-tertiary">{suffix}</span>}</span>
        {children && <span className="shrink-0 max-sm:hidden">{children}</span>}
      </div>
      {(change !== undefined || footer) && (
        <div className={cn('mt-3 flex items-center gap-2 border-t border-line-subtle pt-2.5 text-caption text-fg-secondary', change !== undefined ? 'justify-between' : 'justify-start')}>
          {change !== undefined && <ChangeBadge value={change} suffix={changeSuffix} />}
          {footer}
        </div>
      )}
    </>
  );
  const cls = cn('group flex min-w-0 flex-col rounded-xl border border-line bg-canvas p-4 shadow-sm transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]', to && 'hover:-translate-y-0.5 hover:border-line-strong hover:shadow-md', className);
  return to ? <Link to={to} className={cls} data-ds="StatCard">{body}</Link> : <div className={cls} data-ds="StatCard">{body}</div>;
}

/* ------------------------------------------------------------------ */
/** Figma: List Row — State=Default|Hover. Props: Title, Subtitle, Amount, Secondary amount, Show chevron */
export function ListRow({ leading, title, subtitle, trailing, trailingSub, chevron, to, onClick, className, trailingClassName }: {
  leading?: ReactNode; title: ReactNode; subtitle?: ReactNode; trailing?: ReactNode; trailingSub?: ReactNode; chevron?: boolean; to?: string; onClick?: () => void; className?: string; trailingClassName?: string;
}) {
  const inner = (
    <>
      {leading}
      <div className="min-w-0 flex-1">
        <div className="truncate text-title-md text-fg">{title}</div>
        {subtitle && <div className="truncate text-body-md text-fg-secondary">{subtitle}</div>}
      </div>
      {(trailing || trailingSub) && (
        <div className={cn('flex shrink-0 flex-col items-end gap-0.5 text-right', trailingClassName)}>
          {trailing && <div className="text-title-md tabular">{trailing}</div>}
          {trailingSub && <div className="text-caption text-fg-secondary tabular">{trailingSub}</div>}
        </div>
      )}
      {chevron && <ChevronRight size={16} className="shrink-0 text-icon-secondary transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />}
    </>
  );
  const cls = cn('group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors duration-150', (to || onClick) && 'hover:bg-surface-hover', className);
  if (to) return <Link to={to} className={cls} data-ds="ListRow">{inner}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={cls} data-ds="ListRow">{inner}</button>;
  return <div className={cls} data-ds="ListRow">{inner}</div>;
}

/* ------------------------------------------------------------------ */
/** New (MERP): Progress Bar — Tone=Brand|Success|Highlight */
export function ProgressBar({ value, tone = 'brand', size = 'md', label, className }: { value: number; tone?: 'brand' | 'success' | 'highlight'; size?: 'sm' | 'md'; label?: string; className?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const color = tone === 'success' ? 'bg-accent-green' : tone === 'highlight' ? 'bg-action-highlight' : 'bg-chart-1';
  return (
    <div className={cn('w-full', className)} data-ds="ProgressBar">
      <div role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label || 'Progress'}
        className={cn('w-full overflow-hidden rounded-full bg-chart-track', size === 'sm' ? 'h-1.5' : 'h-2')}>
        <div className={cn('h-full rounded-full transition-[width] duration-500 ease-out', color)} style={{ width: `${v}%` }} />
      </div>
    </div>
  );
}

/** New (MERP): Progress Ring */
export function ProgressRing({ value, size = 56, stroke = 6, children }: { value: number; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, value));
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }} data-ds="ProgressRing">
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-[var(--color-chart-track)]" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c - (v / 100) * c} className="stroke-[var(--color-chart-1)] transition-[stroke-dashoffset] duration-700" />
      </svg>
      <span className="absolute text-label-sm tabular">{children ?? `${Math.round(v)}%`}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
export function Avatar({ name, size = 40, accent = 'pink' }: { name: string; size?: number; accent?: 'pink' | 'brand' | 'yellow' | 'neutral' }) {
  const bg = { pink: 'bg-accent-pink text-white', brand: 'bg-[#671355] text-white', yellow: 'bg-[#DCC921] text-[#25212A]', neutral: 'bg-subtle text-fg' }[accent];
  return (
    <span data-ds="Avatar" className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-semibold', bg)} style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden>
      {initials(name)}
    </span>
  );
}

/** Surface container — v2: white panel, thin border, soft shadow, radius lg (14). */
export function Card({ children, className, padded = true, tone = 'canvas', id }: { children: ReactNode; className?: string; padded?: boolean; tone?: 'canvas' | 'surface'; id?: string }) {
  return <section id={id} data-ds="Card" className={cn('rounded-lg border border-line', tone === 'surface' ? 'bg-surface' : 'bg-canvas shadow-sm', padded && 'p-4 md:p-5', className)}>{children}</section>;
}

export function SectionHeader({ title, action, subtitle, className }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-center justify-between gap-4', className)}>
      <div className="min-w-0">
        <h2 className="text-title-lg text-fg">{title}</h2>
        {subtitle && <p className="text-caption text-fg-secondary">{subtitle}</p>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  );
}

export function EmptyState({ icon: Icon = Info, title, description, action }: { icon?: LucideIcon; title: string; description?: string; action?: ReactNode }) {
  return (
    <div data-ds="EmptyState" className="flex flex-col items-center gap-2.5 rounded-lg border border-dashed border-line-strong px-6 py-10 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-md border border-line bg-canvas shadow-sm"><Icon size={18} className="text-icon-secondary" aria-hidden /></span>
      <div>
        <p className="text-title-lg">{title}</p>
        {description && <p className="mx-auto mt-1 max-w-sm text-body-md text-fg-secondary">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton rounded-md', className)} aria-hidden />;
}

export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-2', className)} aria-hidden>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className={cn('h-3.5', i === lines - 1 ? 'w-2/3' : 'w-full')} />
      ))}
    </div>
  );
}

/** Route-level Suspense fallback inside the Admin shell. */
export function PageSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-5 px-4 py-6 md:px-6" aria-busy="true" aria-label="Loading page">
      <div className="flex items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-8 w-56" />
        </div>
        <Skeleton className="h-9 w-28" />
      </div>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-lg" />)}
      </div>
      <Skeleton className="h-72 rounded-lg" />
    </div>
  );
}

export function CardFooter({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div data-ds="CardFooter" className={cn('mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4', className)}>
      {children}
    </div>
  );
}
