import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDown, ArrowUp, Award, BarChart3, Bell, BookOpen, CalendarClock, CheckCheck, ClipboardCheck, ClipboardList, Clock,
  CornerDownLeft, CreditCard, GraduationCap, LayoutDashboard, LogOut, Monitor, Moon, PlayCircle,
  Plus, RotateCcw, ScrollText, Search, Settings, ShieldCheck, SlidersHorizontal, Sun, TrendingUp, User, Users, Video, X, type LucideIcon,
} from 'lucide-react';
import { useStore, courseProgress } from '@/store/AdminStore';
import { useTheme } from '@/store/ThemeProvider';
import { IconButton, useToast } from '@/components/ui';
import { flatActivities, findActivity } from '@/data/content';
import { getCourseById } from '@/data/courses';
import { ASSIGNMENT_STATUS, PAYMENT_STATUS } from '@/lib/status';
import { useFocusTrap } from '@/lib/a11y';
import { cn, formatDate, formatNGN, safeStorage } from '@/lib/utils';

type Item = {
  id: string; group: string; title: string; subtitle?: string; icon: LucideIcon; keywords?: string;
  to?: string; run?: () => void; meta?: string;
};

const SearchCtx = createContext<{ open: () => void } | null>(null);
export function useSearch() { return useContext(SearchCtx) ?? { open: () => {} }; }

export const isMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
export const shortcutLabel = () => (isMac() ? '⌘K' : 'Ctrl K');

/**
 * Header Search Bar — sits directly in the TopBar header (no search in Sidebar).
 * Renders a sleek input trigger on md+ and an icon button on smaller screens.
 */
export function TopBarSearch() {
  const search = useSearch();
  return (
    <>
      <button
        type="button"
        onClick={search.open}
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K"
        className="hidden h-9 w-60 items-center gap-2 rounded-lg border border-line bg-surface/80 px-3 text-left text-body-md text-fg-tertiary transition-all duration-200 hover:border-line-strong hover:bg-canvas hover:text-fg-secondary md:flex lg:w-72"
      >
        <Search size={15} className="shrink-0" aria-hidden />
        <span className="flex-1 truncate">Search portal…</span>
        <kbd className="rounded-xs border border-line bg-canvas px-1.5 font-sans text-[11px] text-fg-secondary">
          {shortcutLabel()}
        </kbd>
      </button>
      <span className="md:hidden">
        <IconButton icon={Search} label="Search" variant="subtle" onClick={search.open} />
      </span>
    </>
  );
}

export function SearchProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const openFn = useCallback(() => setOpen(true), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      const typing = !!t?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]');
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((o) => !o); return; }
      if ((e.key === '/' || e.code === 'Slash') && !e.shiftKey && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); setOpen(true); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const value = useMemo(() => ({ open: openFn }), [openFn]);
  return (
    <SearchCtx.Provider value={value}>
      {children}
      {open && <SearchPalette onClose={() => setOpen(false)} />}
    </SearchCtx.Provider>
  );
}

const MAX_HISTORY = 8;
const historyKey = (userId: string) => `merp-admin-search-history:${userId}`;
function readHistory(userId: string): string[] {
  try { const v = JSON.parse(safeStorage.get(historyKey(userId)) || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; }
}
function writeHistory(userId: string, list: string[]) { safeStorage.set(historyKey(userId), JSON.stringify(list.slice(0, MAX_HISTORY))); }

const POPULAR = ['Pending review', 'Refund', 'Amaka', 'Profile', 'Audit log', 'Email templates', 'Settings'];

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
function score(item: Item, q: string): number | null {
  const tokens = norm(q).split(/\s+/).filter(Boolean);
  if (!tokens.length) return 0;
  const title = norm(item.title);
  const hay = `${title} ${norm(item.subtitle || '')} ${norm(item.keywords || '')} ${norm(item.group)}`;
  if (!tokens.every((t) => hay.includes(t))) return null;
  const full = norm(q.trim());
  let s = 0;
  if (title === full) s += 100;
  else if (title.startsWith(full)) s += 80;
  else if (title.split(/[\s·:/-]+/).some((w) => w.startsWith(tokens[0]))) s += 60;
  else if (title.includes(full)) s += 45;
  else s += 20;
  s += tokens.filter((t) => title.includes(t)).length * 5;
  return s;
}

function Highlight({ text, q }: { text: string; q: string }) {
  const tokens = q.trim().split(/\s+/).filter((t) => t.length > 0).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!tokens.length) return <>{text}</>;
  const parts = text.split(new RegExp(`(${tokens.join('|')})`, 'ig'));
  return <>{parts.map((p, i) => (i % 2 ? <mark key={i} className="rounded-[3px] bg-brand-subtle px-px text-fg-brand">{p}</mark> : <span key={i}>{p}</span>))}</>;
}

function useAdminIndex(): Item[] {
  const store = useStore();
  const { state } = store;
  const { setPreference } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();
  return useMemo(() => {
    const items: Item[] = [];
    const page = (id: string, title: string, to: string, icon: LucideIcon, subtitle: string, keywords = '') => items.push({ id: `p-${id}`, group: 'Pages', title, to, icon, subtitle, keywords });
    page('dash', 'Dashboard', '/', LayoutDashboard, 'Overview and key numbers', 'home overview');
    page('courses', 'Courses', '/courses', BookOpen, 'All courses and the course builder', 'catalogue curriculum');
    page('new-course', 'Create a new course', '/courses/new', Plus, 'Course builder', 'add course new');
    page('students', 'Students', '/students', Users, 'Student accounts and progress', 'learners users');
    page('assignments', 'Assignments', '/assignments', ClipboardCheck, 'Review queue', 'submissions grading review');
    page('live', 'Live classes', '/live-classes', Video, 'Schedule and manage sessions', 'zoom meet recording');
    page('certs', 'Certificates', '/certificates', Award, 'Issued certificates', 'revoke reinstate');
    page('payments', 'Payments', '/payments', CreditCard, 'Purchases and refunds', 'revenue transactions');
    page('reports', 'Reports & Analytics', '/reports', BarChart3, 'Course performance and metrics', 'analytics insights');
    page('settings', 'Settings', '/settings', Settings, 'Learning rules, email templates and platform', 'configuration');
    page('profile', 'Profile & Security', '/profile', User, 'Admin account, password and 2-step verification', 'account security otp');
    page('audit', 'Audit log', '/audit', ScrollText, 'History of important Admin actions', 'history log activity');
    page('notifications', 'Notifications', '/notifications', Bell, 'Admin alerts', 'alerts inbox');

    const sec = (id: string, title: string, to: string, icon: LucideIcon, subtitle: string, keywords = '') => items.push({ id: `s-${id}`, group: 'Settings & actions', title, to, icon, subtitle, keywords });
    sec('progression', 'Course progression', '/settings', SlidersHorizontal, 'Settings · sequential or open unlocking', 'unlock settings');
    sec('deadlines', 'Deadlines & late work', '/settings', CalendarClock, 'Settings · deadline spacing and late policy', 'late submissions settings');
    sec('cert-rules', 'Certificate completion rules', '/certificates?view=rules#completion-rules', ShieldCheck, 'Certificates · requirements to issue', 'settings minimum score');
    sec('cert-template', 'Certificate template', '/certificates?view=rules#certificate-template', Award, 'Certificates · title, issuer, signatory', 'settings design');
    sec('q-pending', 'Pending review', '/assignments?status=pending', Clock, 'Assignments · submissions waiting for you', 'queue grade');
    sec('q-revision', 'Revision requested', '/assignments?status=revision', ClipboardList, 'Assignments · sent back for corrections', 'corrections');
    sec('pay-failed', 'Failed payments', '/payments?status=failed', CreditCard, 'Payments · failed filter', 'declined');
    sec('pay-refunded', 'Refunded payments', '/payments?status=refunded', RotateCcw, 'Payments · refunded filter', 'refund');
    items.push(
      { id: 'act-dark', group: 'Settings & actions', title: 'Switch to dark mode', icon: Moon, subtitle: 'Appearance', keywords: 'theme night', run: () => { setPreference('dark'); toast('Dark mode on', 'neutral'); } },
      { id: 'act-light', group: 'Settings & actions', title: 'Switch to light mode', icon: Sun, subtitle: 'Appearance', keywords: 'theme day', run: () => { setPreference('light'); toast('Light mode on', 'neutral'); } },
      { id: 'act-system', group: 'Settings & actions', title: 'Use system theme', icon: Monitor, subtitle: 'Appearance', keywords: 'theme auto device', run: () => { setPreference('system'); toast('Following your device theme', 'neutral'); } },
      { id: 'act-read', group: 'Settings & actions', title: 'Mark all notifications as read', icon: CheckCheck, subtitle: 'Notifications', keywords: 'clear unread', run: () => { store.markAllRead('admin'); toast('All notifications marked as read', 'neutral'); } },
      { id: 'act-logout', group: 'Settings & actions', title: 'Log out', icon: LogOut, subtitle: 'Account', keywords: 'sign out exit', run: () => { store.logout(); toast('You’ve been logged out', 'neutral'); navigate('/login'); } },
    );

    state.courses.forEach((c) => {
      const enrolled = state.enrolments.filter((e) => e.courseId === c.id).length;
      items.push({ id: `c-${c.id}`, group: 'Courses', title: c.title, to: `/courses/${c.id}`, icon: GraduationCap, subtitle: `${c.status[0].toUpperCase()}${c.status.slice(1)} · ${enrolled} students · ${c.instructor}`, keywords: `${c.category} ${c.level} ${c.skills.join(' ')} edit builder`, meta: formatNGN(c.price) });
      flatActivities(c, true).forEach((r) => items.push({ id: `a-${r.activity.id}`, group: 'Course activities', title: r.activity.title, to: `/courses/${c.id}?tab=curriculum`, icon: r.activity.kind === 'lesson' ? PlayCircle : r.activity.kind === 'assessment' ? ClipboardCheck : ClipboardList,
        subtitle: `${c.title} · ${r.label} · ${r.activity.lessonTitle}${r.activity.published === false ? ' · Hidden' : ''}`, keywords: `${r.activity.kind} lesson ${(r.activity.extraLessons || []).map((x) => x.title).join(' ')}` }));
    });
    state.users.filter((u) => u.role === 'student').forEach((u) => {
      const courses = state.enrolments.filter((e) => e.userId === u.id).map((e) => getCourseById(e.courseId)).filter(Boolean);
      const avg = courses.length ? courses.reduce((n, c) => n + courseProgress(state, u.id, c!).pct, 0) / courses.length : 0;
      items.push({ id: `u-${u.id}`, group: 'Students', title: u.name, to: `/students/${u.id}`, icon: User, subtitle: `${u.email}${u.active ? '' : ' · Deactivated'}`, keywords: `student ${u.phone || ''} ${courses.map((c) => c!.title).join(' ')}`, meta: `${courses.length} course${courses.length === 1 ? '' : 's'} · ${Math.round(avg)}%` });
    });
    [...state.submissions].sort((a, b) => +new Date(b.submittedAt) - +new Date(a.submittedAt)).forEach((s) => {
      const ref = findActivity(s.activityId);
      const student = state.users.find((u) => u.id === s.userId)?.name || 'Student';
      const status = state.tasks[`${s.userId}:${s.activityId}`]?.status;
      const label = s.review ? (s.review.decision === 'approved' ? `Approved ${s.review.score}/${s.review.maxScore}` : 'Revision requested') : status ? ASSIGNMENT_STATUS[status].label : 'Submitted';
      items.push({ id: `sub-${s.id}`, group: 'Submissions', title: `${student} · ${ref?.activity.title || 'Task'}`, to: `/assignments/${s.id}`, icon: ClipboardCheck, subtitle: `${ref?.course.title} · attempt ${s.attempt} · ${label}${s.late ? ' · Late' : ''}`, keywords: 'submission review grade', meta: formatDate(s.submittedAt, { day: 'numeric', month: 'short' }) });
    });
    state.liveClasses.forEach((lc) => items.push({ id: `lc-${lc.id}`, group: 'Live classes', title: lc.title, to: '/live-classes', icon: Video,
      subtitle: `${getCourseById(lc.courseId)?.title} · ${lc.status === 'cancelled' ? 'Cancelled' : formatDate(lc.startsAt, { weekday: 'short', day: 'numeric', month: 'short' })}`, keywords: `live ${lc.host} ${lc.recordingUrl ? 'recording' : ''}` }));
    state.certificates.forEach((c) => items.push({ id: `ct-${c.id}`, group: 'Certificates', title: c.id, to: `/certificates?q=${encodeURIComponent(c.id)}`, icon: Award, subtitle: `${c.studentName} · ${getCourseById(c.courseId)?.title} · ${c.status === 'valid' ? 'Valid' : 'Revoked'}`, keywords: 'certificate' }));
    state.payments.forEach((p) => {
      const student = state.users.find((u) => u.id === p.userId)?.name || '';
      items.push({ id: `py-${p.ref}`, group: 'Payments', title: p.ref, to: `/payments?q=${encodeURIComponent(p.ref)}`, icon: CreditCard, subtitle: `${student} · ${getCourseById(p.courseId)?.title} · ${PAYMENT_STATUS[p.status].label}`, keywords: `payment ${p.provider} refund`, meta: formatNGN(p.amount) });
    });
    return items;
  }, [state, store, setPreference, toast, navigate]);
}

const GROUP_LIMIT: Record<string, number> = { Pages: 6, 'Settings & actions': 6 };

function SearchPalette({ onClose }: { onClose: () => void }) {
  const { user } = useStore();
  const userId = user?.id || 'admin';
  const navigate = useNavigate();
  const index = useAdminIndex();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const [history, setHistory] = useState<string[]>(() => readHistory(userId));
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const uidBase = useId().replace(/:/g, '');
  useFocusTrap(panel, true);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    setTimeout(() => input.current?.focus(), 10);
    return () => { document.body.style.overflow = ''; prev?.focus?.({ preventScroll: true }); };
  }, []);

  const query = q.trim();
  const groups = useMemo(() => {
    if (!query) return [] as { name: string; items: Item[] }[];
    const scored = index.map((it) => ({ it, s: score(it, query) })).filter((x): x is { it: Item; s: number } => x.s !== null).sort((a, b) => b.s - a.s);
    const by = new Map<string, { best: number; items: Item[] }>();
    scored.forEach(({ it, s }) => {
      const g = by.get(it.group) || { best: s, items: [] };
      if (g.items.length < (GROUP_LIMIT[it.group] ?? 5)) g.items.push(it);
      by.set(it.group, g);
    });
    return [...by.entries()].sort((a, b) => b[1].best - a[1].best).map(([name, g]) => ({ name, items: g.items }));
  }, [index, query]);
  const totalMatches = useMemo(() => (query ? index.filter((it) => score(it, query) !== null).length : 0), [index, query]);

  const quick = useMemo(() => index.filter((it) => it.group === 'Pages').slice(0, 8), [index]);
  type Opt = { key: string; kind: 'item'; item: Item } | { key: string; kind: 'history'; text: string };
  const options: Opt[] = query
    ? groups.flatMap((g) => g.items.map((item) => ({ key: item.id, kind: 'item' as const, item })))
    : [...history.map((text) => ({ key: `h-${text}`, kind: 'history' as const, text })), ...quick.map((item) => ({ key: item.id, kind: 'item' as const, item }))];

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    const el = list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const remember = (text: string) => {
    const t = text.trim();
    if (!t) return;
    const next = [t, ...history.filter((h) => h.toLowerCase() !== t.toLowerCase())].slice(0, MAX_HISTORY);
    setHistory(next); writeHistory(userId, next);
  };
  const forget = (text: string) => { const next = history.filter((h) => h !== text); setHistory(next); writeHistory(userId, next); };
  const clearHistory = () => { setHistory([]); writeHistory(userId, []); };

  const go = (item: Item) => {
    if (query) remember(query);
    onClose();
    if (item.run) { item.run(); return; }
    if (!item.to) return;
    const [path, hash] = item.to.split('#');
    navigate(path);
    if (hash) {
      let tries = 0;
      const t = window.setInterval(() => {
        const el = document.getElementById(hash);
        if (el || ++tries > 30) {
          window.clearInterval(t);
          if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); el.querySelector<HTMLElement>('input:not([disabled]),textarea,button,[role="switch"]')?.focus({ preventScroll: true }); }
        }
      }, 50);
    }
  };
  const choose = (o: Opt | undefined) => {
    if (!o) return;
    if (o.kind === 'history') { setQ(o.text); input.current?.focus(); return; }
    go(o.item);
  };

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (options.length ? (a + 1) % options.length : 0)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (options.length ? (a - 1 + options.length) % options.length : 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(options[active]); }
    else if (e.key === 'Escape') { e.preventDefault(); if (q) setQ(''); else onClose(); }
  };

  const optId = (i: number) => `${uidBase}-opt-${i}`;
  let idx = -1;
  const row = (o: Opt, content: ReactNode, trailing?: ReactNode) => {
    idx += 1;
    const i = idx;
    const isActive = i === active;
    return (
      <div key={o.key} id={optId(i)} role="option" aria-selected={isActive} data-index={i}
        onMouseMove={() => active !== i && setActive(i)} onClick={() => choose(o)}
        className={cn('group flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-2', isActive ? 'bg-subtle' : '')}>
        {content}
        {trailing}
        <CornerDownLeft size={14} className={cn('shrink-0 text-icon-secondary', isActive ? 'opacity-100' : 'opacity-0')} aria-hidden />
      </div>
    );
  };
  const itemContent = (it: Item) => (
    <>
      <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line bg-canvas text-icon-secondary', it.run && 'text-fg-brand')}><it.icon size={15} aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-label-lg"><Highlight text={it.title} q={query} /></span>
        {it.subtitle && <span className="block truncate text-caption text-fg-secondary"><Highlight text={it.subtitle} q={query} /></span>}
      </span>
      {it.meta && <span className="hidden shrink-0 text-caption tabular text-fg-secondary sm:block">{it.meta}</span>}
    </>
  );

  return createPortal(
    <div className="fixed inset-0 z-[95] flex items-start justify-center sm:px-4 sm:pt-[10vh]" role="presentation">
      <div className="absolute inset-0 bg-scrim animate-fade-in" onClick={onClose} aria-hidden />
      <div ref={panel} role="dialog" aria-modal="true" aria-label="Search" data-ds="SearchPalette"
        className="relative flex h-dvh w-full flex-col overflow-hidden bg-raised shadow-overlay animate-pop-in sm:h-auto sm:max-h-[min(640px,80vh)] sm:max-w-[640px] sm:rounded-xl sm:border sm:border-line">
        <div className="flex items-center gap-2.5 border-b border-line px-4 py-3">
          <Search size={18} className="shrink-0 text-icon-secondary" aria-hidden />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKeyDown}
            role="combobox" aria-expanded="true" aria-controls={`${uidBase}-list`} aria-autocomplete="list"
            aria-activedescendant={options.length ? optId(active) : undefined}
            aria-label="Search courses, students, submissions, payments and settings"
            placeholder="Search students, courses, settings…"
            className="h-9 min-w-0 flex-1 bg-transparent text-[16px] text-fg outline-none placeholder:text-fg-tertiary focus-visible:shadow-none focus-visible:outline-none sm:text-body-lg" autoComplete="off" spellCheck={false} />
          {q && <button type="button" onClick={() => { setQ(''); input.current?.focus(); }} className="rounded-sm px-1.5 py-1 text-caption text-fg-secondary hover:bg-subtle hover:text-fg">Clear</button>}
          <button type="button" onClick={onClose} aria-label="Close search" className="flex h-8 items-center gap-1 rounded-md border border-line px-2 text-caption text-fg-secondary hover:bg-subtle sm:h-7">
            <span className="hidden sm:inline">Esc</span><X size={14} className="sm:hidden" aria-hidden />
          </button>
        </div>

        <div ref={list} id={`${uidBase}-list`} role="listbox" aria-label="Search results" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2">
          {!query && (
            <>
              {history.length > 0 && (
                <div role="group" aria-labelledby={`${uidBase}-g-recent`} className="mb-2">
                  <div className="flex items-center justify-between px-2.5 pb-1 pt-1.5">
                    <p id={`${uidBase}-g-recent`} className="text-label-sm uppercase tracking-wider text-fg-tertiary">Recent searches</p>
                    <button type="button" onClick={clearHistory} className="text-caption text-fg-link hover:underline">Clear history</button>
                  </div>
                  {history.map((h) => row({ key: `h-${h}`, kind: 'history', text: h },
                    <>
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-icon-secondary"><Clock size={15} aria-hidden /></span>
                      <span className="min-w-0 flex-1 truncate text-body-lg">{h}</span>
                    </>,
                    <button type="button" aria-label={`Remove “${h}” from history`} onClick={(e) => { e.stopPropagation(); forget(h); }}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm text-icon-secondary opacity-60 hover:bg-canvas hover:opacity-100"><X size={14} aria-hidden /></button>,
                  ))}
                </div>
              )}
              <div className="mb-2 px-2.5 pb-2 pt-1.5">
                <p className="pb-2 text-label-sm uppercase tracking-wider text-fg-tertiary">Popular searches</p>
                <div className="flex flex-wrap gap-1.5">
                  {POPULAR.map((p) => (
                    <button key={p} type="button" onClick={() => { setQ(p); input.current?.focus(); }}
                      className="inline-flex h-7 items-center gap-1 rounded-full border border-line bg-canvas px-2.5 text-label-md text-fg-secondary transition hover:border-line-strong hover:text-fg">
                      <TrendingUp size={12} aria-hidden />{p}
                    </button>
                  ))}
                </div>
              </div>
              <div role="group" aria-labelledby={`${uidBase}-g-quick`}>
                <p id={`${uidBase}-g-quick`} className="px-2.5 pb-1 pt-1.5 text-label-sm uppercase tracking-wider text-fg-tertiary">Jump to</p>
                {quick.map((it) => row({ key: it.id, kind: 'item', item: it }, itemContent(it)))}
              </div>
            </>
          )}

          {query && groups.map((g) => (
            <div key={g.name} role="group" aria-labelledby={`${uidBase}-g-${g.name.replace(/\W+/g, '')}`} className="mb-2">
              <p id={`${uidBase}-g-${g.name.replace(/\W+/g, '')}`} className="px-2.5 pb-1 pt-1.5 text-label-sm uppercase tracking-wider text-fg-tertiary">{g.name}</p>
              {g.items.map((it) => row({ key: it.id, kind: 'item', item: it }, itemContent(it)))}
            </div>
          ))}

          {query && !groups.length && (
            <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-subtle text-icon-secondary"><Search size={20} aria-hidden /></span>
              <p className="text-title-md">No results for “{query}”</p>
              <p className="max-w-xs text-body-md text-fg-secondary">Check the spelling or try a broader word — like a course name, a student, or a setting.</p>
            </div>
          )}
        </div>

        <p className="sr-only" role="status" aria-live="polite">{query ? (totalMatches ? `${totalMatches} result${totalMatches === 1 ? '' : 's'}` : 'No results') : ''}</p>
        <div className="hidden items-center gap-4 border-t border-line bg-surface px-4 py-2 text-caption text-fg-secondary sm:flex">
          <span className="inline-flex items-center gap-1"><kbd className="kbd"><ArrowUp size={11} /></kbd><kbd className="kbd"><ArrowDown size={11} /></kbd> Navigate</span>
          <span className="inline-flex items-center gap-1"><kbd className="kbd"><CornerDownLeft size={11} /></kbd> Open</span>
          <span className="inline-flex items-center gap-1"><kbd className="kbd">Esc</kbd> Close</span>
          <span className="ml-auto">{query ? `${totalMatches} result${totalMatches === 1 ? '' : 's'}` : <>Tip: press <kbd className="kbd">/</kbd> anywhere to search</>}</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
