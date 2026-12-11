export type SortDir = 'asc' | 'desc';

/**
 * Case-insensitive multi-field substring filter.
 * Splits the query into whitespace-separated tokens; every token must match at least one field.
 */
export function filterByQuery<T>(
  items: readonly T[],
  query: string,
  getFields: (item: T) => Array<string | number | null | undefined>,
): T[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return [...items];
  return items.filter((item) => {
    const haystack = getFields(item)
      .filter((v) => v !== null && v !== undefined)
      .join(' ')
      .toLowerCase();
    return tokens.every((t) => haystack.includes(t));
  });
}

/**
 * Stable comparator sort for strings, numbers, booleans, and ISO date strings.
 */
export function sortItems<T>(
  items: readonly T[],
  getValue: (item: T) => string | number | boolean | null | undefined,
  dir: SortDir = 'asc',
): T[] {
  const factor = dir === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    const av = getValue(a);
    const bv = getValue(b);
    if (av === bv) return 0;
    if (av === null || av === undefined) return 1;
    if (bv === null || bv === undefined) return -1;
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * factor;
    if (typeof av === 'boolean' && typeof bv === 'boolean') return (Number(av) - Number(bv)) * factor;
    return String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: 'base' }) * factor;
  });
}

export type PageResult<T> = {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
};

export function paginate<T>(items: readonly T[], page: number, pageSize: number): PageResult<T> {
  const safeSize = Math.max(1, pageSize);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * safeSize;
  return {
    items: items.slice(start, start + safeSize),
    page: safePage,
    pageSize: safeSize,
    totalItems,
    totalPages,
  };
}
