import { useRef, type KeyboardEvent } from 'react';
import { cn } from '@/lib/utils';

type Option<T extends string> = { value: T; label: string; count?: number };

/**
 * Segmented Control — sleek recessed track with elevated active pill and smooth transitions.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
  ariaLabel,
}: {
  options: Option<T>[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
  ariaLabel: string;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const onKey = (e: KeyboardEvent, i: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const n = (i + (e.key === 'ArrowRight' ? 1 : -1) + options.length) % options.length;
    refs.current[n]?.focus();
    onChange(options[n].value);
  };
  return (
    <div className={cn('no-scrollbar max-w-full overflow-x-auto', className)}>
      <div
        role="tablist"
        aria-label={ariaLabel}
        data-ds="SegmentedControl"
        className="inline-flex gap-0.5 rounded-lg bg-subtle/80 p-1 ring-1 ring-inset ring-[var(--color-border-subtle)]"
      >
        {options.map((o, i) => {
          const sel = o.value === value;
          return (
            <button
              key={o.value}
              ref={(el) => (refs.current[i] = el)}
              role="tab"
              aria-selected={sel}
              tabIndex={sel ? 0 : -1}
              onClick={() => onChange(o.value)}
              onKeyDown={(e) => onKey(e, i)}
              data-ds="Segment"
              data-state={sel ? 'Selected' : 'Default'}
              className={cn(
                'inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-label-md transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98]',
                sel
                  ? 'bg-canvas text-fg shadow-sm ring-1 ring-[var(--color-border-default)]'
                  : 'text-fg-secondary hover:text-fg',
              )}
            >
              {o.label}
              {o.count !== undefined && (
                <span
                  className={cn(
                    'rounded-full px-1.5 text-[11px] tabular leading-4 transition-colors',
                    sel ? 'bg-subtle text-fg' : 'text-fg-tertiary',
                  )}
                >
                  {o.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Underline Tabs with animated active bar and subtle hover state. */
export function Tabs<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: Option<T>[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div role="tablist" data-ds="Tabs" className={cn('no-scrollbar flex gap-1 overflow-x-auto border-b border-line', className)}>
      {options.map((o) => {
        const sel = o.value === value;
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={sel}
            onClick={() => onChange(o.value)}
            data-ds="Tab"
            data-state={sel ? 'Active' : 'Default'}
            className={cn(
              'relative shrink-0 rounded-t-md px-3 pb-2.5 pt-2 text-label-lg transition-all duration-150',
              sel ? 'text-fg' : 'text-fg-secondary hover:bg-surface/70 hover:text-fg',
            )}
          >
            {o.label}
            {o.count !== undefined && (
              <span className="ml-1.5 rounded-full bg-subtle px-1.5 py-px text-[11px] tabular text-fg-secondary">
                {o.count}
              </span>
            )}
            <span
              className={cn(
                'absolute inset-x-2 -bottom-px h-0.5 rounded-full transition-all duration-200',
                sel ? 'scale-x-100 bg-fg-brand opacity-100' : 'scale-x-50 bg-transparent opacity-0',
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
