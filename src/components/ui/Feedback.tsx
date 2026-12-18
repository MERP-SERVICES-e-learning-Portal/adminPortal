import { Component, createContext, useCallback, useContext, useEffect, useRef, useState, type ErrorInfo, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, ArrowLeft, Check, Info, MoreHorizontal, RotateCcw, X, type LucideIcon } from 'lucide-react';
import { cn, uid } from '@/lib/utils';
import { Button, IconButton } from './Button';
import { useFocusTrap } from '@/lib/a11y';

/* ------------------------------------------------------------------ */
/** Figma: Toast — Tone=Success|Neutral|Danger. Top-center pill, auto-dismiss 3s. */
type ToastTone = 'success' | 'neutral' | 'danger';
type ToastItem = { id: string; message: string; tone: ToastTone };
const ToastCtx = createContext<(message: string, tone?: ToastTone) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((message: string, tone: ToastTone = 'success') => {
    const id = uid('t');
    setItems((s) => [...s.slice(-2), { id, message, tone }]);
    setTimeout(() => setItems((s) => s.filter((t) => t.id !== id)), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      {createPortal(
        <div className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-2 px-4" aria-live="polite" role="status">
          {items.map((t) => {
            const Icon = t.tone === 'success' ? Check : t.tone === 'danger' ? X : Info;
            return (
              <div key={t.id} data-ds="Toast" data-tone={t.tone}
                className={cn('pointer-events-auto flex items-center gap-2 rounded-full py-2.5 pl-3 pr-4 shadow-md animate-slide-down',
                  t.tone === 'success' ? 'bg-tint-success text-fg-success' : t.tone === 'danger' ? 'bg-tint-danger text-fg-danger' : 'bg-raised text-fg border border-line')}>
                <span className={cn('flex h-5 w-5 items-center justify-center rounded-full text-white', t.tone === 'success' ? 'bg-accent-green' : t.tone === 'danger' ? 'bg-accent-red' : 'bg-action-primary')}>
                  <Icon size={12} strokeWidth={3} />
                </span>
                <span className="text-label-md">{t.message}</span>
              </div>
            );
          })}
        </div>,
        document.body,
      )}
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/* ------------------------------------------------------------------ */
/** Figma: Dialog — centered modal ≥640px, bottom sheet below. Props: Title, Show back */
export function Dialog({ open, onClose, title, onBack, children, footer, size = 'md' }: {
  open: boolean; onClose: () => void; title: string; onBack?: () => void; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  const panel = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useFocusTrap(panel, open);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCloseRef.current(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    setTimeout(() => panel.current?.querySelector<HTMLElement>('input,textarea,select,button:not([data-close])')?.focus(), 30);
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; prev?.focus?.(); };
  }, [open]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-6" role="presentation">
      <div className="absolute inset-0 bg-scrim animate-fade-in" onClick={onClose} aria-hidden />
      <div ref={panel} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} data-ds="Dialog"
        className={cn('relative flex max-h-[92dvh] w-full flex-col rounded-t-xl bg-raised shadow-overlay animate-pop-in sm:rounded-xl',
          size === 'sm' ? 'sm:max-w-[420px]' : size === 'lg' ? 'sm:max-w-[720px]' : size === 'xl' ? 'sm:max-w-[980px]' : 'sm:max-w-[520px]')}>
        <div className="flex items-center gap-3 px-6 pb-2 pt-5">
          {onBack ? <IconButton icon={ArrowLeft} label="Back" size="small" onClick={onBack} /> : <span className="w-8" />}
          <h2 className="flex-1 text-center text-h3">{title}</h2>
          <IconButton icon={X} label="Close" size="small" onClick={onClose} data-close />
        </div>
        <div className="overflow-y-auto px-6 py-4">{children}</div>
        {footer && <div className="flex flex-col-reverse gap-2 px-6 pb-6 pt-2 sm:flex-row sm:justify-end pb-safe">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------------ */
/** Figma: Menu + Menu Item — State=Default|Hover|Danger. Props: Label, Icon */
export type MenuItem = { label: string; icon?: LucideIcon; onSelect: () => void; danger?: boolean };
export function Menu({ items, trigger, align = 'end', label = 'More actions' }: { items: MenuItem[]; trigger?: (p: { open: boolean; toggle: () => void }) => ReactNode; align?: 'start' | 'end'; label?: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
      if (e.key === 'Tab') setOpen(false); // menus close when focus moves on (ARIA menu pattern)
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const els = Array.from(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') || []);
        const i = els.indexOf(document.activeElement as HTMLElement);
        els[(i + (e.key === 'ArrowDown' ? 1 : -1) + els.length) % els.length]?.focus();
      }
    };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', key);
    setTimeout(() => root.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus(), 10);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', key); };
  }, [open]);
  const toggle = () => setOpen((o) => !o);
  return (
    <div ref={root} className="relative inline-block">
      {trigger ? trigger({ open, toggle }) : <IconButton icon={MoreHorizontal} label={label} variant="ghost" size="small" onClick={toggle} aria-expanded={open} aria-haspopup="menu" />}
      {open && (
        <div role="menu" data-ds="Menu" className={cn('absolute z-50 mt-1.5 min-w-[200px] rounded-lg border border-line bg-raised p-1 shadow-overlay animate-pop-in', align === 'end' ? 'right-0' : 'left-0')}>
          {items.map((it) => (
            <button key={it.label} role="menuitem" type="button" data-ds="MenuItem" data-state={it.danger ? 'Danger' : 'Default'}
              onClick={() => { setOpen(false); it.onSelect(); }}
              className={cn('flex h-9 w-full items-center gap-3 rounded-sm px-3 text-left text-[14px] outline-none transition-colors hover:bg-surface focus:bg-surface', it.danger ? 'text-fg-danger' : 'text-fg')}>
              <span className="flex-1">{it.label}</span>
              {it.icon && <it.icon size={16} aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/** Slide-over Drawer for secondary inspection / quick editing without leaving table context. */
export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useFocusTrap(panel, open);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCloseRef.current(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    setTimeout(() => panel.current?.querySelector<HTMLElement>('input,textarea,select,button:not([data-close])')?.focus(), 30);
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; prev?.focus?.(); };
  }, [open]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[90] flex justify-end" role="presentation">
      <div className="absolute inset-0 bg-scrim animate-fade-in" onClick={onClose} aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-ds="Drawer"
        className="relative flex h-dvh w-full max-w-[480px] flex-col border-l border-line bg-raised shadow-overlay animate-drawer-in"
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-h3 text-fg">{title}</h2>
            {subtitle && <p className="mt-0.5 truncate text-caption text-fg-secondary">{subtitle}</p>}
          </div>
          <IconButton icon={X} label="Close drawer" size="small" variant="ghost" data-close onClick={onClose} />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>
        {footer && <div className="flex items-center justify-end gap-2 border-t border-line bg-surface px-5 py-3.5">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------------ */
/** React ErrorBoundary with clean recovery UI. */
export class ErrorBoundary extends Component<
  { children: ReactNode; fallbackTitle?: string },
  { hasError: boolean; message: string }
> {
  state = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected application error.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[MERP Admin ErrorBoundary]', error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center px-4 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-tint-danger text-fg-danger">
          <AlertTriangle size={22} aria-hidden />
        </span>
        <h2 className="mt-4 text-h3 text-fg">{this.props.fallbackTitle || 'Something went wrong'}</h2>
        <p className="mt-1.5 text-body-md text-fg-secondary">{this.state.message}</p>
        <div className="mt-5 flex items-center gap-2">
          <Button variant="secondary" icon={RotateCcw} onClick={() => this.setState({ hasError: false, message: '' })}>
            Try again
          </Button>
          <Button onClick={() => { window.location.href = '/'; }}>Reload dashboard</Button>
        </div>
      </div>
    );
  }
}
