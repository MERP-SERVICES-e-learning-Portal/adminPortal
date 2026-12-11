import { useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn, paginate, sortItems, type SortDir } from '@/lib/utils';
import { Button } from './Button';
import { Card, EmptyState, Skeleton } from './Display';
import type { LucideIcon } from 'lucide-react';

export type DataColumn<T> = {
  key: string;
  header: ReactNode;
  align?: 'left' | 'right';
  /** Hide column below a responsive breakpoint. */
  hideBelow?: 'sm' | 'md' | 'lg' | 'xl';
  /** Provide a sort value extractor to make this column sortable. */
  sortValue?: (row: T) => string | number | boolean | null | undefined;
  render: (row: T) => ReactNode;
  className?: string;
};

const HIDE_CLS: Record<NonNullable<DataColumn<unknown>['hideBelow']>, string> = {
  sm: 'hidden sm:table-cell',
  md: 'hidden md:table-cell',
  lg: 'hidden lg:table-cell',
  xl: 'hidden xl:table-cell',
};

/**
 * FilterToolbar — consistent top bar for DataTables (filters left, search/actions right).
 */
export function FilterToolbar({
  left,
  right,
  className,
}: {
  left?: ReactNode;
  right?: ReactNode;
  className?: string;
}) {
  return (
    <div
      data-ds="FilterToolbar"
      className={cn(
        'flex flex-col gap-3 px-4 py-3.5 md:flex-row md:items-center md:justify-between md:px-5',
        className,
      )}
    >
      {left && <div className="flex flex-wrap items-center gap-2">{left}</div>}
      {right && <div className="flex flex-wrap items-center gap-2 md:justify-end">{right}</div>}
    </div>
  );
}

/**
 * DataTable — enterprise sortable, paginated, accessible table inside a Card frame.
 */
export function DataTable<T>({
  data,
  columns,
  rowKey,
  toolbar,
  onRowClick,
  rowAriaLabel,
  pageSize = 15,
  initialSort,
  loading,
  empty,
  className,
}: {
  data: readonly T[];
  columns: readonly DataColumn<T>[];
  rowKey: (row: T) => string;
  toolbar?: ReactNode;
  onRowClick?: (row: T) => void;
  rowAriaLabel?: (row: T) => string;
  pageSize?: number;
  initialSort?: { key: string; dir: SortDir };
  loading?: boolean;
  empty?: { icon?: LucideIcon; title: string; description?: string; action?: ReactNode };
  className?: string;
}) {
  const [sort, setSort] = useState<{ key: string; dir: SortDir } | null>(initialSort ?? null);
  const [page, setPage] = useState(1);

  const sorted = useMemo(() => {
    if (!sort) return [...data];
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sortValue) return [...data];
    return sortItems(data, col.sortValue, sort.dir);
  }, [data, columns, sort]);

  const paged = useMemo(() => paginate(sorted, page, pageSize), [sorted, page, pageSize]);

  const toggleSort = (key: string) => {
    setPage(1);
    setSort((prev) => {
      if (!prev || prev.key !== key) return { key, dir: 'asc' };
      return prev.dir === 'asc' ? { key, dir: 'desc' } : null;
    });
  };

  return (
    <Card padded={false} className={cn('overflow-hidden', className)}>
      {toolbar}

      {loading ? (
        <div className="border-t border-line p-5">
          <div className="flex flex-col gap-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full rounded-md" />
            ))}
          </div>
        </div>
      ) : paged.totalItems > 0 ? (
        <>
          <div className="overflow-x-auto border-t border-line">
            <table className="w-full text-left" data-ds="DataTable">
              <thead>
                <tr className="border-b border-line bg-surface/70 text-label-sm text-fg-secondary">
                  {columns.map((c, idx) => {
                    const isFirst = idx === 0;
                    const isLast = idx === columns.length - 1;
                    const active = sort?.key === c.key;
                    const SortIcon = active ? (sort.dir === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;
                    return (
                      <th
                        key={c.key}
                        scope="col"
                        aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                        className={cn(
                          'py-2.5 font-medium whitespace-nowrap',
                          isFirst ? 'pl-5 pr-3' : isLast ? 'pl-3 pr-5' : 'px-3',
                          c.align === 'right' && 'text-right',
                          c.hideBelow && HIDE_CLS[c.hideBelow],
                          c.className,
                        )}
                      >
                        {c.sortValue ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(c.key)}
                            className={cn(
                              'inline-flex items-center gap-1 rounded-sm py-0.5 transition hover:text-fg',
                              c.align === 'right' && 'flex-row-reverse',
                              active && 'text-fg',
                            )}
                          >
                            <span>{c.header}</span>
                            <SortIcon size={12} className={cn(active ? 'text-fg-brand' : 'opacity-50')} aria-hidden />
                          </button>
                        ) : (
                          c.header
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {paged.items.map((row) => (
                  <tr
                    key={rowKey(row)}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    onKeyDown={
                      onRowClick
                        ? (e) => {
                            if (e.key === 'Enter' && e.target === e.currentTarget) onRowClick(row);
                          }
                        : undefined
                    }
                    tabIndex={onRowClick ? 0 : undefined}
                    aria-label={rowAriaLabel ? rowAriaLabel(row) : undefined}
                    className={cn(
                      'border-b border-line last:border-0 transition-colors',
                      onRowClick && 'cursor-pointer hover:bg-surface-hover focus-visible:bg-surface-hover',
                    )}
                  >
                    {columns.map((c, idx) => {
                      const isFirst = idx === 0;
                      const isLast = idx === columns.length - 1;
                      return (
                        <td
                          key={c.key}
                          className={cn(
                            'py-3 align-middle',
                            isFirst ? 'pl-5 pr-3' : isLast ? 'pl-3 pr-5' : 'px-3',
                            c.align === 'right' && 'text-right',
                            c.hideBelow && HIDE_CLS[c.hideBelow],
                            c.className,
                          )}
                        >
                          {c.render(row)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {paged.totalPages > 1 && (
            <div className="flex items-center justify-between gap-3 border-t border-line bg-surface/40 px-5 py-2.5 text-caption text-fg-secondary">
              <span className="tabular">
                Showing {(paged.page - 1) * paged.pageSize + 1}–
                {Math.min(paged.page * paged.pageSize, paged.totalItems)} of {paged.totalItems}
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  size="small"
                  variant="secondary"
                  icon={ChevronLeft}
                  disabled={paged.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  aria-label="Previous page"
                />
                <span className="px-2 tabular text-label-sm text-fg">
                  {paged.page} / {paged.totalPages}
                </span>
                <Button
                  size="small"
                  variant="secondary"
                  icon={ChevronRight}
                  disabled={paged.page >= paged.totalPages}
                  onClick={() => setPage((p) => Math.min(paged.totalPages, p + 1))}
                  aria-label="Next page"
                />
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="border-t border-line p-6">
          <EmptyState
            icon={empty?.icon}
            title={empty?.title || 'No records found'}
            description={empty?.description}
            action={empty?.action}
          />
        </div>
      )}
    </Card>
  );
}
