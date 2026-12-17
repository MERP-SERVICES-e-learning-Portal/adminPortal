import { createContext, useContext, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ChevronRight, Monitor, Moon, PanelLeftClose, PanelLeftOpen, Search, Sun, type LucideIcon } from 'lucide-react';
import { cn, safeStorage } from '@/lib/utils';
import { useTheme, type ThemePreference } from '@/store/ThemeProvider';

const SidebarCtx = createContext<{ collapsed: boolean; toggle: () => void }>({ collapsed: false, toggle: () => {} });
export const useSidebar = () => useContext(SidebarCtx);

/**
 * Logo — official MERP asset (PRD §9.5), served from /public/brand/merp-logo.svg, used unmodified.
 * The artwork has transparent cut-outs and a deep-plum "R", so it always sits on a white plate:
 * invisible on light surfaces, and keeps the mark legible in Dark mode.
 */
export function Logo({ compact, to = '/', className }: { compact?: boolean; to?: string; className?: string }) {
  return (
    <Link to={to} aria-label="MERP Academy home" data-ds="Logo"
      className={cn('inline-flex shrink-0 items-center rounded-xs bg-white px-1.5 py-1', className)}>
      <img src="/brand/merp-logo.svg" alt="MERP" width={124} height={43} draggable={false}
        className={cn('block w-auto select-none', compact ? 'h-5' : 'h-7')} />
    </Link>
  );
}

/** Figma: Nav Item — State=Default|Hover|Active. v2: compact; active = white pill + brand icon. */
export function NavItem({ to, icon: Icon, label, end, badge }: { to: string; icon: LucideIcon; label: string; end?: boolean; badge?: number }) {
  const { collapsed } = useSidebar();
  return (
    <NavLink to={to} end={end} data-ds="NavItem" title={collapsed ? label : undefined}
      className={({ isActive }) => cn('group relative flex h-10 items-center gap-3 rounded-lg text-label-lg transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
        collapsed ? 'justify-center px-0' : 'px-3',
        isActive
          ? 'bg-canvas text-fg font-semibold shadow-sm ring-1 ring-[var(--color-border-default)] before:absolute before:left-0 before:top-2 before:bottom-2 before:w-[3px] before:rounded-full before:bg-brand'
          : 'text-fg-secondary hover:bg-canvas/70 hover:text-fg')}>
      {({ isActive }) => (
        <>
          <Icon size={17} strokeWidth={2} className={cn('shrink-0 transition-transform duration-200 group-hover:scale-105', isActive && 'text-fg-brand')} aria-hidden />
          {!collapsed && <span className="flex-1 truncate">{label}</span>}
          {!collapsed && !!badge && <span className="min-w-[20px] rounded-full bg-action-highlight px-1.5 text-center text-[11px] font-semibold leading-5 tabular text-[#25212A]">{badge}</span>}
          {collapsed && !!badge && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-action-highlight" aria-label={`${badge} pending`} />}
        </>
      )}
    </NavLink>
  );
}

/** Sidebar section label (reference: "Main menu", "Operations"). */
export function NavSection({ label, children }: { label?: string; children: ReactNode }) {
  const { collapsed } = useSidebar();
  return (
    <div className="flex flex-col gap-0.5">
      {label && !collapsed && <p className="px-2.5 pb-1.5 pt-4 text-label-sm text-fg-tertiary">{label}</p>}
      {label && collapsed && <div className="my-2 border-t border-line" aria-hidden />}
      {children}
    </div>
  );
}

/** Sidebar search field — opens the app's search palette (the shortcut itself is handled by the palette provider). */
export function SearchTrigger({ onOpen, placeholder = 'Search', shortcut = '⌘K' }: { onOpen?: () => void; placeholder?: string; shortcut?: string }) {
  const { collapsed } = useSidebar();
  if (collapsed) {
    return (
      <button type="button" onClick={onOpen} aria-label={`${placeholder} (${shortcut})`} title={`${placeholder} (${shortcut})`}
        aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K"
        className="flex h-9 w-full items-center justify-center rounded-md border border-line bg-canvas text-fg-secondary shadow-sm transition hover:border-line-strong hover:text-fg" data-ds="SearchTrigger">
        <Search size={15} aria-hidden />
      </button>
    );
  }
  return (
    <button type="button" onClick={onOpen} aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K"
      className="flex h-9 w-full items-center gap-2 rounded-lg border border-line bg-canvas px-2.5 text-left text-body-md text-fg-tertiary shadow-sm transition-all duration-200 hover:border-line-strong hover:text-fg-secondary" data-ds="SearchTrigger">
      <Search size={15} aria-hidden /><span className="flex-1 truncate">{placeholder}</span>
      <kbd className="rounded-xs border border-line bg-surface px-1.5 font-sans text-[11px] text-fg-secondary">{shortcut}</kbd>
    </button>
  );
}

/** Collapsible desktop Sidebar on the left rail (pure navigation + account, no search bar). */
export function Sidebar({ children, footer, logoTo }: { children: ReactNode; footer?: ReactNode; logoTo?: string }) {
  const { collapsed, toggle } = useSidebar();
  return (
    <aside
      data-ds="Sidebar"
      className={cn(
        'sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-surface/40 transition-[width] duration-200 ease-out lg:flex',
        collapsed ? 'w-[68px]' : 'w-64',
      )}
    >
      <div className={cn('flex h-14 shrink-0 items-center border-b border-line', collapsed ? 'justify-center px-2' : 'justify-between px-3.5')}>
        {collapsed ? (
          <button
            type="button"
            onClick={toggle}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-brand-subtle text-fg-brand transition hover:bg-action-primary hover:text-fg-onbrand"
          >
            <PanelLeftOpen size={16} aria-hidden />
          </button>
        ) : (
          <>
            <Logo to={logoTo} />
            <button
              type="button"
              onClick={toggle}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-fg-secondary transition hover:bg-subtle hover:text-fg"
            >
              <PanelLeftClose size={16} aria-hidden />
            </button>
          </>
        )}
      </div>
      <nav className="no-scrollbar flex flex-1 flex-col overflow-y-auto px-3 py-3" aria-label="Primary">{children}</nav>
      {footer && <div className="border-t border-line p-3">{footer}</div>}
    </aside>
  );
}

/** Skip link (WCAG 2.4.1) — first focusable element; jumps to the page's <main id="main">. */
export function SkipLink() {
  return (
    <a href="#main" data-ds="SkipLink"
      onClick={(e) => { e.preventDefault(); const m = document.getElementById('main'); if (m) { m.focus({ preventScroll: true }); m.scrollIntoView({ block: 'start' }); } }}
      className="sr-only z-[200] rounded-md bg-action-primary text-label-lg text-fg-onbrand shadow-overlay focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:px-4 focus:py-2.5">
      Skip to content
    </a>
  );
}

const SIDEBAR_KEY = 'merp-admin-sidebar-collapsed';

/** App shell — grey canvas + white rounded content panel + collapsible sidebar + footer. */
export function AppShell({ sidebar, children, bottomBar, footer }: { sidebar: ReactNode; children: ReactNode; bottomBar?: ReactNode; footer?: ReactNode }) {
  const [collapsed, setCollapsed] = useState(() => safeStorage.get(SIDEBAR_KEY) === '1');
  const toggle = () => setCollapsed((c) => {
    const next = !c;
    safeStorage.set(SIDEBAR_KEY, next ? '1' : '0');
    return next;
  });
  return (
    <SidebarCtx.Provider value={{ collapsed, toggle }}>
      <div className="flex min-h-dvh bg-surface" data-ds="AppShell">
        <SkipLink />
        {sidebar}
        <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
          {children}
          {footer}
        </div>
        {bottomBar}
      </div>
    </SidebarCtx.Provider>
  );
}

/** Figma: Top Bar — v2: breadcrumb trail + actions, inside the white panel. */
export function TopBar({ title, subtitle, leading, actions, crumbs }: { title?: ReactNode; subtitle?: ReactNode; leading?: ReactNode; actions?: ReactNode; crumbs?: { label: string; to?: string }[] }) {
  const ref = useRef<HTMLElement>(null);
  return (
    <header ref={ref} data-ds="TopBar" className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b border-line bg-canvas px-4 md:px-6 lg:px-8">
      {leading}
      <div className="flex min-w-0 flex-1 items-center gap-1.5 text-label-md">
        {crumbs?.map((c) => (
          <span key={c.label} className="hidden items-center gap-1.5 text-fg-secondary sm:inline-flex">
            {c.to ? <Link to={c.to} className="transition-colors hover:text-fg">{c.label}</Link> : c.label}
            <ChevronRight size={14} className="text-icon-secondary" aria-hidden />
          </span>
        ))}
        {title && <h1 className="truncate text-title-md font-semibold text-fg">{title}</h1>}
        {subtitle && <span className="hidden truncate text-fg-tertiary md:inline">· {subtitle}</span>}
      </div>
      <div className="flex shrink-0 items-center gap-2">{actions}</div>
    </header>
  );
}

/** Page header inside the panel (reference: "Good morning, May" + meta + actions). */
export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: ReactNode; title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between" data-ds="PageHeader">
      <div className="min-w-0">
        {eyebrow && <p className="text-label-md text-fg-secondary">{eyebrow}</p>}
        <h1 className="text-h1 text-fg">{title}</h1>
        {description && <p className="mt-1 text-body-md text-fg-secondary">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Figma: Floating Action Bar — sticky bottom action cluster for detail pages */
export function FloatingActionBar({ leading, children, trailing }: { leading?: ReactNode; children?: ReactNode; trailing?: ReactNode }) {
  return (
    <div data-ds="FloatingActionBar" className="pointer-events-none sticky bottom-20 z-20 mt-8 flex items-center justify-between gap-3 lg:bottom-6">
      <div className="pointer-events-auto">{leading}</div>
      {children && <div className="pointer-events-auto flex items-center gap-1 rounded-lg border border-line bg-raised p-1 shadow-float">{children}</div>}
      <div className="pointer-events-auto">{trailing}</div>
    </div>
  );
}

/** Figma: Mobile Tab Bar — <1024px bottom navigation (student: exactly 3 items per PRD §4.1) */
export function MobileTabBar({ items }: { items: { to: string; icon: LucideIcon; label: string; end?: boolean; badge?: number }[] }) {
  return (
    <nav data-ds="MobileTabBar" aria-label="Primary" className="bg-canvas-blur fixed inset-x-0 bottom-0 z-40 border-t border-line backdrop-blur-md pb-safe lg:hidden">
      <div className="mx-auto flex max-w-lg items-stretch justify-around px-2 pt-1.5">
        {items.map(({ to, icon: Icon, label, end, badge }) => (
          <NavLink key={to} to={to} end={end}
            className={({ isActive }) => cn('relative flex min-w-[72px] flex-col items-center gap-0.5 rounded-md px-3 py-1.5 text-[11px] font-medium transition-colors', isActive ? 'text-fg-brand' : 'text-fg-tertiary')}>
            {({ isActive }) => (
              <>
                <Icon size={22} strokeWidth={isActive ? 2.25 : 1.75} aria-hidden />
                <span>{label}</span>
                {!!badge && <span className="absolute right-4 top-1 h-2 w-2 rounded-full bg-action-highlight" aria-label={`${badge} new`} />}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

/** Theme switch (Light / Dark / System) — maps to the Figma Color collection modes */
export function ThemeToggle({ variant = 'segmented' }: { variant?: 'segmented' | 'icon' }) {
  const { preference, setPreference, resolved, toggle } = useTheme();
  if (variant === 'icon') {
    const Icon = resolved === 'dark' ? Sun : Moon;
    return (
      <button type="button" onClick={toggle} aria-label={`Switch to ${resolved === 'dark' ? 'light' : 'dark'} mode`} title="Toggle theme"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-canvas text-fg shadow-sm transition-all duration-200 hover:border-line-strong hover:bg-surface active:scale-95" data-ds="ThemeToggle">
        <Icon size={17} aria-hidden />
      </button>
    );
  }
  const opts: { v: ThemePreference; icon: LucideIcon; label: string }[] = [
    { v: 'light', icon: Sun, label: 'Light' }, { v: 'dark', icon: Moon, label: 'Dark' }, { v: 'system', icon: Monitor, label: 'System' },
  ];
  return (
    <div role="radiogroup" aria-label="Theme" className="flex w-full gap-0.5 rounded-lg bg-subtle/80 p-1 ring-1 ring-inset ring-[var(--color-border-subtle)]" data-ds="ThemeToggle">
      {opts.map(({ v, icon: Icon, label }) => (
        <button key={v} type="button" role="radio" aria-checked={preference === v} onClick={() => setPreference(v)}
          className={cn('flex h-7 min-w-0 flex-1 items-center justify-center gap-1 rounded-md px-2 text-label-sm transition-all duration-200',
            preference === v ? 'bg-canvas text-fg shadow-sm ring-1 ring-[var(--color-border-default)]' : 'text-fg-secondary hover:text-fg')}>
          <Icon size={13} aria-hidden /> {label}
        </button>
      ))}
    </div>
  );
}
