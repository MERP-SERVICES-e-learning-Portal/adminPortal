import { forwardRef, useId, useRef, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Check, ChevronDown, FileUp, Search, X, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

const fieldBase =
  'w-full rounded-lg bg-canvas border border-line shadow-sm text-[14px] text-fg placeholder:text-fg-tertiary transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-line-strong focus-within:border-line-focus focus-within:shadow-focus';

type FieldShellProps = { label?: string; helper?: string; error?: string; id: string; children: ReactNode; optional?: boolean; className?: string };
function FieldShell({ label, helper, error, id, children, optional, className }: FieldShellProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="text-label-md text-fg">
          {label} {optional && <span className="text-fg-tertiary font-normal">(optional)</span>}
        </label>
      )}
      {children}
      {(error || helper) && (
        <p id={`${id}-help`} className={cn('text-caption', error ? 'text-fg-danger' : 'text-fg-secondary')}>{error || helper}</p>
      )}
    </div>
  );
}

/** Figma: Text Input — State=Default|Focus|Filled|Error|Disabled. Props: Label, Value, Helper, Show trailing, Show helper */
type TextInputProps = InputHTMLAttributes<HTMLInputElement> & {
  label?: string; helper?: string; error?: string; trailing?: ReactNode; leadingIcon?: LucideIcon; optional?: boolean; wrapperClassName?: string;
};
export const TextInput = forwardRef<HTMLInputElement, TextInputProps>(function TextInput(
  { label, helper, error, trailing, leadingIcon: Lead, optional, wrapperClassName, className, id: idProp, disabled, ...rest }, ref,
) {
  const auto = useId(); const id = idProp || auto;
  return (
    <FieldShell label={label} helper={helper} error={error} id={id} optional={optional} className={wrapperClassName}>
      <div data-ds="TextInput" className={cn(fieldBase, 'flex h-10 items-center gap-2.5 px-3', error && 'border-accent-red focus-within:border-accent-red', disabled && 'bg-subtle opacity-60')}>
        {Lead && <Lead size={16} className="text-icon-secondary shrink-0" aria-hidden />}
        <input ref={ref} id={id} disabled={disabled} aria-invalid={!!error || undefined} aria-describedby={error || helper ? `${id}-help` : undefined}
          className={cn('h-full min-w-0 flex-1 bg-transparent outline-none', className)} {...rest} />
        {trailing && <div className="shrink-0 text-label-md">{trailing}</div>}
      </div>
    </FieldShell>
  );
});

type TextAreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; helper?: string; error?: string; optional?: boolean };
export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea({ label, helper, error, optional, className, id: idProp, ...rest }, ref) {
  const auto = useId(); const id = idProp || auto;
  return (
    <FieldShell label={label} helper={helper} error={error} id={id} optional={optional}>
      <div data-ds="TextInput" className={cn(fieldBase, 'px-3 py-2.5', error && 'border-accent-red')}>
        <textarea ref={ref} id={id} aria-invalid={!!error || undefined} className={cn('block w-full min-h-[110px] resize-y bg-transparent outline-none', className)} {...rest} />
      </div>
    </FieldShell>
  );
});

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { label?: string; helper?: string; options: { value: string; label: string }[]; wrapperClassName?: string };
export function Select({ label, helper, options, wrapperClassName, id: idProp, className, ...rest }: SelectProps) {
  const auto = useId(); const id = idProp || auto;
  return (
    <FieldShell label={label} helper={helper} id={id} className={wrapperClassName}>
      <div data-ds="Select" className={cn(fieldBase, 'relative flex h-10 items-center overflow-hidden')}>
        <select
          id={id}
          className={cn(
            'h-full w-full cursor-pointer appearance-none bg-transparent pl-3 pr-10 text-body-sm font-medium text-fg outline-none',
            className,
          )}
          {...rest}
        >
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <ChevronDown size={16} className="pointer-events-none absolute right-3 text-icon-secondary transition-colors" aria-hidden />
      </div>
    </FieldShell>
  );
}

/** Figma: Search Field — State=Default|Focus */
type SearchFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> & { value: string; onChange: (v: string) => void; className?: string; shadow?: boolean };
export function SearchField({ value, onChange, placeholder = 'Search', className, shadow = true, ...rest }: SearchFieldProps) {
  return (
    <div data-ds="SearchField" className={cn('flex h-9 items-center gap-2 rounded-lg border border-line bg-canvas px-3 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-line-strong focus-within:border-line-focus focus-within:shadow-focus', shadow && 'shadow-sm', className)}>
      <Search size={16} className="shrink-0 text-icon-secondary" aria-hidden />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder}
        className="h-full min-w-0 flex-1 bg-transparent text-body-md text-fg outline-none placeholder:text-fg-secondary [&::-webkit-search-cancel-button]:hidden" {...rest} />
      {value && <button type="button" aria-label="Clear search" onClick={() => onChange('')} className="text-icon-secondary hover:text-fg"><X size={16} /></button>}
    </div>
  );
}

/** Numeric input with optional prefix/suffix (e.g. ₦, mins, days, %). */
type NumberInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange'> & {
  label?: string; helper?: string; error?: string; prefix?: string; suffix?: string;
  value: number | string; onChange: (value: number) => void; wrapperClassName?: string;
};
export const NumberInput = forwardRef<HTMLInputElement, NumberInputProps>(function NumberInput(
  { label, helper, error, prefix, suffix, value, onChange, wrapperClassName, className, id: idProp, disabled, ...rest }, ref,
) {
  const auto = useId();
  const id = idProp || auto;
  return (
    <FieldShell label={label} helper={helper} error={error} id={id} className={wrapperClassName}>
      <div data-ds="NumberInput" className={cn(fieldBase, 'flex h-10 items-center gap-2 px-3', error && 'border-accent-red', disabled && 'bg-subtle opacity-60')}>
        {prefix && <span className="shrink-0 text-label-md text-fg-secondary select-none">{prefix}</span>}
        <input
          ref={ref}
          id={id}
          type="number"
          disabled={disabled}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-invalid={!!error || undefined}
          className={cn('h-full min-w-0 flex-1 bg-transparent tabular outline-none', className)}
          {...rest}
        />
        {suffix && <span className="shrink-0 text-caption text-fg-secondary select-none">{suffix}</span>}
      </div>
    </FieldShell>
  );
});

/** Enterprise 2-column form section (title + description left, controls right). */
export function FormSection({
  id,
  title,
  description,
  children,
  className,
}: {
  id?: string;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} data-ds="FormSection" className={cn('grid gap-4 border-b border-line py-6 first:pt-0 last:border-0 last:pb-0 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-8', className)}>
      <div>
        <h2 className="text-title-lg text-fg">{title}</h2>
        {description && <p className="mt-1 text-body-md text-fg-secondary">{description}</p>}
      </div>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </section>
  );
}

/** 6-digit OTP input for 2-step administrator verification. */
export function OTPInput({ length = 6, value, onChange, error }: { length?: number; value: string; onChange: (v: string) => void; error?: boolean }) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const latest = useRef(value);
  latest.current = value;
  const commit = (next: string) => { latest.current = next; onChange(next); };
  const set = (i: number, ch: string) => {
    const digits = latest.current.padEnd(length, ' ').split('');
    digits[i] = ch || ' ';
    commit(digits.join('').replace(/\s+$/, ''));
  };
  return (
    <div className="flex w-full gap-2" data-ds="OTPInput" role="group" aria-label="Verification code">
      {Array.from({ length }).map((_, i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${i + 1}`}
          value={value[i]?.trim() || ''}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const raw = e.target.value.replace(/\D/g, '');
            if (raw.length > 1 && i === 0 && raw.length >= length) {
              commit(raw.slice(0, length));
              refs.current[length - 1]?.focus();
              return;
            }
            const d = raw.slice(-1);
            set(i, d);
            if (d) refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => { if (e.key === 'Backspace' && !value[i]?.trim()) refs.current[i - 1]?.focus(); }}
          onPaste={(e) => {
            const t = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
            if (t) {
              e.preventDefault();
              onChange(t);
              refs.current[Math.min(t.length, length - 1)]?.focus();
            }
          }}
          className={cn(
            'h-12 w-full min-w-0 flex-1 rounded-lg border bg-canvas text-center text-h3 tabular text-fg shadow-sm outline-none transition-all duration-150 focus:border-line-focus focus:shadow-focus',
            error ? 'border-accent-red' : 'border-line hover:border-line-strong',
          )}
        />
      ))}
    </div>
  );
}

/** File drop zone */
export function FileDrop({ accept, onFiles, hint, error }: { accept: string[]; onFiles: (files: File[]) => void; hint?: string; error?: string }) {
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div>
      <button type="button" onClick={() => input.current?.click()} aria-label={`Upload files: ${hint || accept.join(', ')}`}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); onFiles(Array.from(e.dataTransfer.files)); }}
        data-ds="FileDrop"
        className={cn('group flex w-full flex-col items-center gap-1.5 rounded-xl border-[1.5px] border-dashed px-6 py-6 text-center transition-all duration-200',
          drag ? 'border-line-focus bg-brand-subtle scale-[0.99]' : 'border-line-strong hover:border-line-focus/50 hover:bg-surface', error && 'border-accent-red')}>
        <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-canvas shadow-sm transition-transform duration-200 group-hover:-translate-y-0.5"><FileUp size={16} aria-hidden /></span>
        <span className="text-title-md">Drop files here or <span className="text-fg-link">browse</span></span>
        <span className="text-caption text-fg-secondary">{hint || accept.join(', ')}</span>
      </button>
      <input ref={input} type="file" multiple hidden accept={accept.join(',')} onChange={(e) => { onFiles(Array.from(e.target.files || [])); e.target.value = ''; }} />
      {error && <p className="mt-2 text-caption text-fg-danger" role="alert">{error}</p>}
    </div>
  );
}

export function Checkbox({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <label className="group flex cursor-pointer items-start gap-3" data-ds="Checkbox">
      <span className={cn('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-xs border transition-all duration-150 group-active:scale-90', checked ? 'border-transparent bg-action-primary text-fg-onbrand shadow-sm' : 'border-line-strong bg-canvas group-hover:border-line-focus')}>
        {checked && <Check size={14} strokeWidth={3} />}
      </span>
      <input type="checkbox" className="sr-only" aria-label={label} checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span><span className="block text-label-md">{label}</span>{description && <span className="block text-caption text-fg-secondary">{description}</span>}</span>
    </label>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} data-ds="Switch"
      className={cn('relative h-6 w-10 shrink-0 rounded-full transition-colors duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95', checked ? 'bg-action-primary' : 'bg-action-disabled')}>
      <span className={cn('absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]', checked ? 'translate-x-4' : 'translate-x-0')} />
    </button>
  );
}
