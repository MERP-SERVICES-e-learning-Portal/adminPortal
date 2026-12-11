import { forwardRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, Loader2, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ButtonStyle = 'primary' | 'secondary' | 'subtle' | 'highlight' | 'danger' | 'ghost';
export type ButtonSize = 'large' | 'medium' | 'small';

const base =
  'group inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap select-none transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:active:scale-100';

const styles: Record<ButtonStyle, string> = {
  primary:
    'bg-action-primary text-fg-onbrand shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_1px_2px_rgba(0,0,0,0.14)] hover:bg-action-primary-hover hover:-translate-y-px hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_16px_rgba(103,19,85,0.26)] disabled:bg-action-disabled disabled:text-fg-inverse disabled:shadow-none',
  secondary:
    'bg-action-secondary text-fg border border-line shadow-sm hover:border-line-strong hover:bg-action-secondary-hover hover:-translate-y-px hover:shadow-md disabled:opacity-40',
  subtle:
    'bg-subtle text-fg hover:bg-action-subtle-hover disabled:opacity-40',
  highlight:
    'bg-action-highlight text-fg-onhighlight shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_1px_2px_rgba(0,0,0,0.08)] hover:brightness-95 hover:-translate-y-px hover:shadow-md disabled:opacity-40',
  danger:
    'bg-tint-danger text-fg-danger ring-1 ring-inset ring-current/15 hover:brightness-95 hover:-translate-y-px disabled:opacity-40',
  ghost:
    'bg-transparent text-fg-secondary hover:bg-subtle hover:text-fg disabled:opacity-40',
};

const sizes: Record<ButtonSize, string> = {
  large: 'h-11 px-5 text-label-lg',
  medium: 'h-9 px-3.5 text-label-md',
  small: 'h-8 px-2.5 text-label-sm gap-1.5',
};
const iconSize: Record<ButtonSize, number> = { large: 18, medium: 16, small: 14 };

type CommonProps = {
  variant?: ButtonStyle;
  size?: ButtonSize;
  icon?: LucideIcon;
  iconRight?: LucideIcon;
  loading?: boolean;
  fullWidth?: boolean;
  children?: ReactNode;
  className?: string;
};

export type ButtonProps = CommonProps & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'style'> & { to?: undefined };
type LinkButtonProps = CommonProps & { to: string; replace?: boolean; onClick?: () => void; 'aria-label'?: string };

export const Button = forwardRef<HTMLButtonElement, ButtonProps | LinkButtonProps>(function Button(props, ref) {
  const { variant = 'primary', size = 'medium', icon: Icon, iconRight: IconRight, loading, fullWidth, children, className, ...rest } = props as ButtonProps & { to?: string };
  const cls = cn(base, styles[variant], sizes[size], fullWidth && 'w-full', className);
  const content = (
    <>
      {loading ? <Loader2 size={iconSize[size]} className="animate-spin" aria-hidden /> : Icon && <Icon size={iconSize[size]} strokeWidth={2} className="transition-transform duration-200 group-hover:scale-105" aria-hidden />}
      {children}
      {IconRight && <IconRight size={iconSize[size]} strokeWidth={2} className="transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />}
    </>
  );
  if ('to' in props && props.to) {
    const { to, replace, onClick } = props as LinkButtonProps;
    return <Link to={to} replace={replace} onClick={onClick} className={cls} data-ds="Button" aria-label={(props as LinkButtonProps)['aria-label']}>{content}</Link>;
  }
  const { to: _to, ...buttonRest } = rest as ButtonProps & { to?: string };
  return (
    <button ref={ref} type="button" {...buttonRest} className={cn(cls, loading && 'pointer-events-none')} aria-disabled={loading || undefined} data-ds="Button" aria-busy={loading || undefined}>
      {content}
    </button>
  );
});

export type IconButtonStyle = 'primary' | 'floating' | 'subtle' | 'ghost';
const ibStyles: Record<IconButtonStyle, string> = {
  primary: 'bg-action-primary text-fg-onbrand shadow-sm hover:bg-action-primary-hover hover:-translate-y-px hover:shadow-md',
  floating: 'bg-raised text-fg border border-line shadow-float hover:border-line-strong hover:bg-surface hover:-translate-y-px',
  subtle: 'bg-canvas text-fg border border-line shadow-sm hover:border-line-strong hover:bg-surface',
  ghost: 'bg-transparent text-fg-secondary hover:bg-subtle hover:text-fg',
};
const ibSizes: Record<ButtonSize, [string, number]> = { large: ['h-11 w-11', 20], medium: ['h-9 w-9', 18], small: ['h-8 w-8', 16] };

type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'style'> & {
  icon: LucideIcon;
  label: string;
  variant?: IconButtonStyle;
  size?: ButtonSize;
  to?: string;
  badge?: boolean;
};

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon: Icon, label, variant = 'subtle', size = 'medium', className, to, badge, ...rest }, ref,
) {
  const [s, px] = ibSizes[size];
  const cls = cn(
    'relative inline-flex shrink-0 items-center justify-center transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 disabled:opacity-40',
    s,
    variant === 'primary' || variant === 'floating' ? 'rounded-full' : 'rounded-lg',
    ibStyles[variant],
    className,
  );
  const inner = (
    <>
      <Icon size={px} strokeWidth={2} aria-hidden />
      {badge && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-accent-yellow ring-2 ring-[var(--color-bg-canvas)]" />}
    </>
  );
  if (to) return <Link to={to} aria-label={label} title={label} className={cls} data-ds="IconButton">{inner}</Link>;
  return <button ref={ref} type="button" aria-label={label} title={label} className={cls} data-ds="IconButton" {...rest}>{inner}</button>;
});

/** Connected group of related action buttons. */
export function ButtonGroup({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      data-ds="ButtonGroup"
      role="group"
      className={cn(
        'inline-flex items-center [&>*]:rounded-none [&>*:first-child]:rounded-l-lg [&>*:last-child]:rounded-r-lg [&>*:not(:first-child)]:-ml-px',
        className,
      )}
    >
      {children}
    </div>
  );
}

/** One-click copy-to-clipboard button with animated checkmark feedback. */
export function CopyButton({ value, label = 'Copy', className }: { value: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? 'Copied' : `${label}: ${value}`}
      title={copied ? 'Copied' : label}
      data-ds="CopyButton"
      className={cn(
        'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-sm text-icon-secondary transition-all duration-150 hover:bg-subtle hover:text-fg active:scale-90',
        copied && 'bg-tint-success text-fg-success scale-105',
        className,
      )}
    >
      {copied ? <Check size={13} strokeWidth={2.5} aria-hidden /> : <Copy size={13} aria-hidden />}
    </button>
  );
}
