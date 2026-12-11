import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

type Gap = 'none' | 'xs' | 'sm' | 'md' | 'lg' | 'xl';
const GAPS: Record<Gap, string> = {
  none: 'gap-0',
  xs: 'gap-1.5',
  sm: 'gap-2.5',
  md: 'gap-4',
  lg: 'gap-5',
  xl: 'gap-7',
};

/** Vertical flex stack with consistent enterprise spacing rhythm. */
export function Stack({
  gap = 'lg',
  align = 'stretch',
  className,
  children,
}: {
  gap?: Gap;
  align?: 'start' | 'center' | 'end' | 'stretch';
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      data-ds="Stack"
      className={cn(
        'flex flex-col',
        GAPS[gap],
        align === 'start' && 'items-start',
        align === 'center' && 'items-center',
        align === 'end' && 'items-end',
        align === 'stretch' && 'items-stretch',
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Horizontal wrapping flex cluster for action bars, chips, and inline metadata. */
export function Cluster({
  gap = 'sm',
  align = 'center',
  justify = 'start',
  wrap = true,
  className,
  children,
}: {
  gap?: Gap;
  align?: 'start' | 'center' | 'end' | 'baseline';
  justify?: 'start' | 'end' | 'between' | 'center';
  wrap?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      data-ds="Cluster"
      className={cn(
        'flex',
        GAPS[gap],
        wrap && 'flex-wrap',
        align === 'start' && 'items-start',
        align === 'center' && 'items-center',
        align === 'end' && 'items-end',
        align === 'baseline' && 'items-baseline',
        justify === 'start' && 'justify-start',
        justify === 'end' && 'justify-end',
        justify === 'between' && 'justify-between',
        justify === 'center' && 'justify-center',
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Responsive CSS Grid for KPI tiles, summary cards, and multi-column sections. */
export function PageGrid({
  cols = 4,
  gap = 'md',
  className,
  children,
}: {
  cols?: 2 | 3 | 4;
  gap?: Gap;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      data-ds="PageGrid"
      className={cn(
        'grid [&>*]:min-w-0',
        GAPS[gap],
        cols === 2 && 'grid-cols-1 md:grid-cols-2',
        cols === 3 && 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3',
        cols === 4 && 'grid-cols-2 xl:grid-cols-4',
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Asymmetric 2-column enterprise layout (main workspace + right inspector/rail). */
export function SplitLayout({
  ratio = '2:1',
  gap = 'lg',
  className,
  children,
}: {
  ratio?: '2:1' | 'sidebar-right';
  gap?: Gap;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      data-ds="SplitLayout"
      className={cn(
        'grid [&>*]:min-w-0',
        GAPS[gap],
        ratio === '2:1' && 'xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]',
        ratio === 'sidebar-right' && 'lg:grid-cols-[minmax(0,1fr)_340px]',
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Enterprise Admin Portal footer inside the main content panel. */
export function AdminFooter() {
  return (
    <footer
      data-ds="AdminFooter"
      className="mt-auto border-t border-line bg-canvas px-4 py-3 text-caption text-fg-tertiary md:px-6 lg:px-8"
    >
      <div className="flex w-full max-w-[1600px] flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-fg-secondary">MERP Academy Admin</span>
          <span aria-hidden>·</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-accent-green" aria-hidden />
            Operational
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <span className="hidden items-center gap-1 sm:inline-flex">
            Quick search <kbd className="kbd">⌘K</kbd>
          </span>
          <Link to="/settings" className="transition-colors hover:text-fg">Settings</Link>
          <Link to="/audit" className="transition-colors hover:text-fg">Audit log</Link>
        </div>
      </div>
    </footer>
  );
}
