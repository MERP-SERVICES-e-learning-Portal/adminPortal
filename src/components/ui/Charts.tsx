import { useState } from 'react';
import { cn } from '@/lib/utils';

/** Mini bar sparkline for Stat Cards. */
export function Sparkbars({
  values,
  className,
  highlightLast = true,
}: {
  values: number[];
  className?: string;
  highlightLast?: boolean;
}) {
  const max = Math.max(1, ...values);
  return (
    <div className={cn('flex h-9 items-end gap-[3px]', className)} aria-hidden data-ds="Sparkbars">
      {values.map((v, i) => (
        <span
          key={i}
          className="w-[5px] rounded-t-[2px] transition-all duration-300"
          style={{
            height: `${Math.max(10, (v / max) * 100)}%`,
            background: 'var(--color-chart-1)',
            opacity: highlightLast && i === values.length - 1 ? 1 : 0.3,
          }}
        />
      ))}
    </div>
  );
}

/** Enterprise column chart with gradient bars, smooth hover states, and accessible table fallback. */
export function BarChart({
  data,
  unit = '',
  height = 220,
  label,
}: {
  data: { label: string; value: number; detail?: string }[];
  unit?: string;
  height?: number;
  label: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const step = max <= 10 ? Math.max(1, Math.ceil(max / 3)) : Math.ceil(max / 30) * 10 || 30;
  const nice = step * 3;
  const ticks = [0, step, step * 2, nice];

  return (
    <figure className="w-full" data-ds="BarChart">
      <div className="relative flex gap-3" style={{ height }}>
        {/* Y-axis */}
        <div className="flex flex-col-reverse justify-between pb-7 text-right text-[11px] tabular text-fg-tertiary" aria-hidden>
          {ticks.map((t) => (
            <span key={t} className="leading-none">
              {Math.round(t)}{unit}
            </span>
          ))}
        </div>

        <div className="relative flex-1">
          {/* Gridlines */}
          <div className="absolute inset-x-0 top-0 bottom-7 flex flex-col-reverse justify-between" aria-hidden>
            {ticks.map((t) => (
              <span
                key={t}
                className={cn('block h-px', t === 0 ? 'bg-chart-grid' : 'border-t border-dashed border-chart-grid')}
              />
            ))}
          </div>

          {/* Bars */}
          <div className="absolute inset-x-0 top-0 bottom-7 flex items-end gap-2.5" role="img" aria-label={label}>
            {data.map((d, i) => {
              const pct = (d.value / nice) * 100;
              const isHovered = hover === i;
              const isDimmed = hover !== null && hover !== i;
              return (
                <div
                  key={d.label}
                  className="relative flex h-full flex-1 cursor-pointer items-end justify-center outline-none"
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  tabIndex={0}
                >
                  <span
                    className="w-full max-w-[38px] rounded-t-[6px] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{
                      height: `${pct}%`,
                      minHeight: d.value ? 4 : 2,
                      background: d.value
                        ? 'linear-gradient(180deg, var(--color-chart-1) 0%, color-mix(in srgb, var(--color-chart-1) 70%, transparent) 100%)'
                        : 'var(--color-chart-track)',
                      opacity: isDimmed ? 0.35 : 1,
                      transform: isHovered ? 'scaleY(1.02)' : 'none',
                      transformOrigin: 'bottom',
                    }}
                  />
                  {isHovered && (
                    <div
                      className="pointer-events-none absolute z-20 mb-2.5 whitespace-nowrap rounded-lg border border-line bg-raised px-3 py-2 text-left shadow-overlay animate-pop-in"
                      style={{ bottom: `${Math.min(82, Math.max(8, pct))}%` }}
                    >
                      <p className="text-caption text-fg-secondary">{d.label}</p>
                      <p className="text-title-md tabular text-fg">
                        {d.value}{unit}
                      </p>
                      {d.detail && <p className="text-caption text-fg-secondary">{d.detail}</p>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* X-axis labels */}
          <div className="absolute inset-x-0 bottom-0 flex gap-2.5" aria-hidden>
            {data.map((d, i) => (
              <span
                key={d.label}
                title={d.detail || d.label}
                className={cn(
                  'min-w-0 flex-1 truncate px-0.5 text-center text-[11px] transition-colors',
                  hover === i ? 'font-medium text-fg' : 'text-fg-tertiary',
                )}
              >
                {d.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <th scope="row">{d.label}</th>
              <td>{d.value}{unit}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
