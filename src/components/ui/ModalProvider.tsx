import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Copy, ExternalLink, Info, ShieldAlert, XCircle } from 'lucide-react';
import { Button } from './Button';
import { Dialog } from './Feedback';
import { Badge } from './Display';
import { cn } from '@/lib/utils';

export type ModalTone = 'info' | 'success' | 'warning' | 'danger';

export interface ModalDetailItem {
  label: string;
  value: ReactNode;
  mono?: boolean;
}

export interface ConfirmModalOptions {
  title: string;
  message: string;
  tone?: 'primary' | 'warning' | 'danger';
  confirmLabel?: string;
  cancelLabel?: string;
  details?: ModalDetailItem[];
  badge?: string;
}

export interface ResponseModalOptions {
  title: string;
  message: string;
  tone?: ModalTone;
  details?: ModalDetailItem[];
  rawPayload?: string;
  payloadLabel?: string;
  copyLink?: { url: string; label?: string };
  actionLabel?: string;
  badge?: string;
}

export interface InspectModalOptions {
  title: string;
  subtitle?: string;
  badge?: { label: string; tone?: 'neutral' | 'brand' | 'success' | 'danger' | 'info' | 'highlight' };
  details: ModalDetailItem[];
  rawPayload?: string;
  payloadLabel?: string;
  copyLink?: { url: string; label?: string };
  actionLabel?: string;
}

type ActiveModal =
  | { kind: 'confirm'; options: ConfirmModalOptions; resolve: (value: boolean) => void }
  | { kind: 'response'; options: ResponseModalOptions; resolve: () => void }
  | { kind: 'inspect'; options: InspectModalOptions; resolve: () => void };

interface ModalContextValue {
  confirm: (options: ConfirmModalOptions) => Promise<boolean>;
  response: (options: ResponseModalOptions) => Promise<void>;
  inspect: (options: InspectModalOptions) => Promise<void>;
}

const ModalCtx = createContext<ModalContextValue | null>(null);

const TONE_META: Record<ModalTone, { icon: typeof Info; bg: string; fg: string; badgeTone: 'info' | 'success' | 'highlight' | 'danger' }> = {
  info: { icon: Info, bg: 'bg-tint-info', fg: 'text-fg-info', badgeTone: 'info' },
  success: { icon: CheckCircle2, bg: 'bg-tint-success', fg: 'text-fg-success', badgeTone: 'success' },
  warning: { icon: AlertTriangle, bg: 'bg-highlight', fg: 'text-fg-warning', badgeTone: 'highlight' },
  danger: { icon: XCircle, bg: 'bg-tint-danger', fg: 'text-fg-danger', badgeTone: 'danger' },
};

function DetailGrid({ details }: { details: ModalDetailItem[] }) {
  return (
    <dl className="divide-y divide-line rounded-lg border border-line bg-surface">
      {details.map((item) => (
        <div key={item.label} className="grid grid-cols-1 gap-1 px-3.5 py-2.5 sm:grid-cols-3 sm:gap-3">
          <dt className="text-caption font-medium text-fg-secondary">{item.label}</dt>
          <dd className={cn('text-body-sm text-fg sm:col-span-2 break-words', item.mono && 'mono-id')}>
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function ModalProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<ActiveModal[]>([]);
  const [copied, setCopied] = useState(false);

  const active = queue[0] ?? null;

  const dismissActive = useCallback(() => {
    setCopied(false);
    setQueue((prev) => prev.slice(1));
  }, []);

  const confirm = useCallback((options: ConfirmModalOptions) => {
    return new Promise<boolean>((resolve) => {
      setQueue((prev) => [...prev, { kind: 'confirm', options, resolve }]);
    });
  }, []);

  const response = useCallback((options: ResponseModalOptions) => {
    return new Promise<void>((resolve) => {
      setQueue((prev) => [...prev, { kind: 'response', options, resolve }]);
    });
  }, []);

  const inspect = useCallback((options: InspectModalOptions) => {
    return new Promise<void>((resolve) => {
      setQueue((prev) => [...prev, { kind: 'inspect', options, resolve }]);
    });
  }, []);

  const handleClose = () => {
    if (!active) return;
    if (active.kind === 'confirm') {
      active.resolve(false);
    } else {
      active.resolve();
    }
    dismissActive();
  };

  const handleConfirm = () => {
    if (!active || active.kind !== 'confirm') return;
    active.resolve(true);
    dismissActive();
  };

  const copyPayload = (text: string) => {
    void navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <ModalCtx.Provider value={{ confirm, response, inspect }}>
      {children}

      {active?.kind === 'confirm' && (
        <Dialog
          open
          onClose={handleClose}
          title={active.options.title}
          size="sm"
          footer={
            <>
              <Button variant="ghost" onClick={handleClose}>
                {active.options.cancelLabel || 'Cancel'}
              </Button>
              <Button
                variant={active.options.tone === 'danger' ? 'danger' : 'primary'}
                onClick={handleConfirm}
              >
                {active.options.confirmLabel || 'Confirm'}
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <span
                className={cn(
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
                  active.options.tone === 'danger'
                    ? 'bg-tint-danger text-fg-danger'
                    : active.options.tone === 'warning'
                      ? 'bg-highlight text-fg-warning'
                      : 'bg-brand-subtle text-fg-brand',
                )}
              >
                {active.options.tone === 'danger' ? (
                  <ShieldAlert size={20} aria-hidden />
                ) : active.options.tone === 'warning' ? (
                  <AlertTriangle size={20} aria-hidden />
                ) : (
                  <Info size={20} aria-hidden />
                )}
              </span>
              <div className="min-w-0 flex-1 space-y-1.5">
                {active.options.badge && (
                  <Badge tone={active.options.tone === 'danger' ? 'danger' : active.options.tone === 'warning' ? 'highlight' : 'brand'}>
                    {active.options.badge}
                  </Badge>
                )}
                <p className="text-body-md text-fg-secondary">{active.options.message}</p>
              </div>
            </div>
            {active.options.details && active.options.details.length > 0 && (
              <DetailGrid details={active.options.details} />
            )}
          </div>
        </Dialog>
      )}

      {active?.kind === 'response' && (
        <Dialog
          open
          onClose={handleClose}
          title={active.options.title}
          size="md"
          footer={
            <Button onClick={handleClose}>
              {active.options.actionLabel || 'Done'}
            </Button>
          }
        >
          {(() => {
            const tone = active.options.tone ?? 'info';
            const meta = TONE_META[tone];
            const Icon = meta.icon;
            return (
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full', meta.bg, meta.fg)}>
                    <Icon size={20} aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    {active.options.badge && <Badge tone={meta.badgeTone}>{active.options.badge}</Badge>}
                    <p className="text-body-md text-fg">{active.options.message}</p>
                  </div>
                </div>
                {active.options.details && active.options.details.length > 0 && (
                  <DetailGrid details={active.options.details} />
                )}
                {active.options.copyLink && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3.5 py-2.5">
                    <span className="text-body-sm font-medium text-fg">
                      Your public link is ready to share
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="small"
                        icon={Copy}
                        onClick={() => copyPayload(active.options.copyLink!.url)}
                      >
                        {copied ? 'Copied!' : active.options.copyLink.label || 'Copy Link'}
                      </Button>
                      <Button
                        variant="ghost"
                        size="small"
                        icon={ExternalLink}
                        onClick={() => window.open(active.options.copyLink!.url, '_blank', 'noopener,noreferrer')}
                      >
                        Open
                      </Button>
                    </div>
                  </div>
                )}
                {active.options.rawPayload && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-caption font-medium text-fg-secondary">
                        {active.options.payloadLabel || 'Additional Details'}
                      </span>
                      <Button
                        variant="ghost"
                        size="small"
                        icon={Copy}
                        onClick={() => copyPayload(active.options.rawPayload!)}
                      >
                        {copied ? 'Copied' : 'Copy'}
                      </Button>
                    </div>
                    <pre className="max-h-48 overflow-auto rounded-lg border border-line bg-surface p-3 font-mono text-[12px] text-fg-secondary">
                      {active.options.rawPayload}
                    </pre>
                  </div>
                )}
              </div>
            );
          })()}
        </Dialog>
      )}

      {active?.kind === 'inspect' && (
        <Dialog
          open
          onClose={handleClose}
          title={active.options.title}
          size="lg"
          footer={
            <Button variant="secondary" onClick={handleClose}>
              {active.options.actionLabel || 'Close'}
            </Button>
          }
        >
          <div className="space-y-4">
            {(active.options.subtitle || active.options.badge) && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                {active.options.subtitle && (
                  <p className="text-body-sm text-fg-secondary">{active.options.subtitle}</p>
                )}
                {active.options.badge && (
                  <Badge tone={active.options.badge.tone ?? 'neutral'}>{active.options.badge.label}</Badge>
                )}
              </div>
            )}
            <DetailGrid details={active.options.details} />
            {active.options.rawPayload && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-caption font-medium text-fg-secondary">Additional Details</span>
                  <Button
                    variant="ghost"
                    size="small"
                    icon={Copy}
                    onClick={() => copyPayload(active.options.rawPayload!)}
                  >
                    {copied ? 'Copied' : 'Copy'}
                  </Button>
                </div>
                <pre className="max-h-56 overflow-auto rounded-lg border border-line bg-surface p-3 font-mono text-[12px] text-fg-secondary">
                  {active.options.rawPayload}
                </pre>
              </div>
            )}
          </div>
        </Dialog>
      )}
    </ModalCtx.Provider>
  );
}

export function useModal(): ModalContextValue {
  const ctx = useContext(ModalCtx);
  if (!ctx) {
    throw new Error('useModal must be used inside ModalProvider');
  }
  return ctx;
}
