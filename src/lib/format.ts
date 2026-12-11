export const DAY_MS = 86_400_000;

const ngn = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  maximumFractionDigits: 0,
});

const compactNum = new Intl.NumberFormat('en', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

export const formatNGN = (amount: number): string => ngn.format(amount);

export const formatCompactNumber = (value: number): string => compactNum.format(value);

export const formatPercent = (value: number, decimals = 1): string => `${value.toFixed(decimals)}%`;

/** Splits "₦45,000.00" style values so decimals can be styled in a muted tone. */
export function splitDecimal(value: string): [string, string] {
  const i = value.lastIndexOf('.');
  if (i === -1) return [value, ''];
  return [value.slice(0, i), value.slice(i)];
}

export function formatDate(
  iso: string,
  opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' },
): string {
  return new Date(iso).toLocaleDateString('en-GB', opts);
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function relativeDays(iso: string, nowMs = Date.now()): string {
  const d = Math.round((new Date(iso).getTime() - nowMs) / DAY_MS);
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  if (d === -1) return 'Yesterday';
  if (d > 1) return `In ${d} days`;
  return `${Math.abs(d)} days ago`;
}

export function daysSince(iso: string, nowMs = Date.now()): number {
  return (nowMs - new Date(iso).getTime()) / DAY_MS;
}

export function formatDuration(mins: number): string {
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}
