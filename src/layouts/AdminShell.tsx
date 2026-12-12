import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Award, BarChart3, Bell, BookOpen, Bot, Building2, ChevronRight, ClipboardCheck, CreditCard,
  FileCheck2, LayoutDashboard, LogOut, Mail, Menu as MenuIcon, ScrollText, Settings, ShieldCheck, User as UserIcon, Users, Video, X,
} from 'lucide-react';
import {
  AdminFooter, AppShell, Avatar, Badge, IconButton, Logo, Menu, NavItem, NavSection,
  PageHeader, Sidebar, ThemeToggle, TopBar, useSidebar, useToast,
} from '@/components/ui';
import { SignOutModal } from '@/components/AdminModals';
import { focusables, useFocusTrap } from '@/lib/a11y';
import { useEventStream } from '@/lib/useEventStream';
import { useAuth } from '@/store/AuthContext';
import { courseProgress, meetsCompletion, useStore, type Submission, type User } from '@/store/AdminStore';
import { getCourseById, type Course } from '@/data/courses';
import { findActivity } from '@/data/content';
import { SearchProvider, TopBarSearch } from '@/components/SearchPalette';

export const ADMIN_NAV = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard', end: true },
  { to: '/courses', icon: BookOpen, label: 'Courses & S3 Media' },
  { to: '/verifications', icon: FileCheck2, label: 'KYC Verifications', roles: ['ORG_ADMIN', 'SUPER_ADMIN'] },
  { to: '/approvals', icon: ShieldCheck, label: 'Super Admin Approvals', roles: ['SUPER_ADMIN'] },
  { to: '/automation', icon: Bot, label: 'Automation & DLQ' },
  { to: '/students', icon: Users, label: 'Students' },
  { to: '/assignments', icon: ClipboardCheck, label: 'Assignments' },
  { to: '/live-classes', icon: Video, label: 'Live Classes' },
  { to: '/certificates', icon: Award, label: 'Certificates' },
  { to: '/payments', icon: CreditCard, label: 'Payments' },
  { to: '/reports', icon: BarChart3, label: 'Reports & Analytics' },
  { to: '/companies', icon: Building2, label: 'Companies' },
  { to: '/email-portal', icon: Mail, label: 'Email Portal' },
  { to: '/settings', icon: Settings, label: 'Settings' },
  { to: '/audit', icon: ScrollText, label: 'Audit log', roles: ['SUPER_ADMIN'] },
];

export function useAdminNav() {
  const { state } = useStore();
  const { user: authUser } = useAuth();
  const pending = Object.values(state.tasks).filter((t) => t.status === 'submitted' || t.status === 'under_review').length;
  const pendingCompanies = (state.companies || []).filter((c) => c.status === 'pending_review').length;
  return ADMIN_NAV
    .filter((n) => !n.roles || (authUser && n.roles.includes(authUser.role)))
    .map((n) =>
      n.to === '/assignments'
        ? { ...n, badge: pending }
        : n.to === '/companies'
          ? { ...n, badge: pendingCompanies }
          : n,
    );
}

export function AdminDrawerTrigger() {
  const nav = useAdminNav();
  const [open, setOpen] = useState(false);
  const drawer = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLSpanElement>(null);
  useFocusTrap(drawer, open);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open) { wasOpen.current = true; setTimeout(() => drawer.current && focusables(drawer.current)[0]?.focus(), 20); return; }
    if (wasOpen.current) { wasOpen.current = false; trigger.current?.querySelector('button')?.focus({ preventScroll: true }); }
  }, [open]);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [open]);
  return (
    <>
      <span ref={trigger} className="lg:hidden"><IconButton icon={MenuIcon} label="Open navigation" variant="ghost" onClick={() => setOpen(true)} /></span>
      {open && createPortal(
        <div className="fixed inset-0 z-[80] lg:hidden">
          <div className="absolute inset-0 bg-scrim animate-fade-in" onClick={() => setOpen(false)} aria-hidden />
          <aside ref={drawer} role="dialog" aria-modal="true" aria-label="Admin navigation" className="absolute inset-y-0 left-0 flex w-[280px] flex-col bg-canvas px-4 py-5 shadow-overlay animate-fade-in">
            <div className="flex items-center justify-between px-3 pb-6">
              <Logo to="/" />
              <IconButton icon={X} label="Close navigation" size="small" onClick={() => setOpen(false)} />
            </div>
            <nav className="flex flex-col gap-1 overflow-y-auto" aria-label="Admin">
              {nav.map((n) => <NavItem key={n.to} {...n} />)}
            </nav>
            <div className="flex-1" />
            <ThemeToggle />
          </aside>
        </div>,
        document.body,
      )}
    </>
  );
}

function SidebarAccountFooter({ name, onLogout }: { name: string; onLogout: () => void }) {
  const { collapsed } = useSidebar();
  if (collapsed) {
    return (
      <div className="flex flex-col items-center gap-2">
        <Link to="/profile" aria-label="Profile & security" title={`${name} · Profile & security`} className="rounded-full transition hover:ring-2 hover:ring-[var(--color-border-focus)]">
          <Avatar name={name} size={32} accent="brand" />
        </Link>
        <IconButton icon={LogOut} label="Log out" size="small" variant="ghost" onClick={onLogout} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2.5">
      <ThemeToggle />
      <Link
        to="/profile"
        className="group flex items-center gap-2.5 rounded-lg border border-transparent p-2 transition hover:border-line hover:bg-surface"
      >
        <Avatar name={name} size={32} accent="brand" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-label-md text-fg">{name}</p>
          <p className="truncate text-caption text-fg-secondary">Profile & security</p>
        </div>
        <ChevronRight size={14} className="shrink-0 text-icon-secondary transition-transform group-hover:translate-x-0.5 group-hover:text-fg" aria-hidden />
      </Link>
    </div>
  );
}

const SignOutModalCtx = createContext<() => void>(() => {});
export const useSignOutPrompt = () => useContext(SignOutModalCtx);

export default function AdminShell() {
  const { user } = useStore();
  const { user: authUser, logout: authLogout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [signOutOpen, setSignOutOpen] = useState(false);
  const name = authUser?.fullName || user?.name || 'Admin';
  const nav = useAdminNav();

  useEventStream(Boolean(authUser), (payload) => {
    toast(`Live event: ${payload}`, 'neutral');
  });

  const groups: [string, typeof nav][] = [
    ['Overview', nav.slice(0, 1)],
    ['Governance & Learning', nav.filter((n) => ['/courses', '/verifications', '/approvals', '/automation', '/students', '/assignments', '/live-classes', '/certificates'].includes(n.to))],
    ['Business', nav.filter((n) => ['/payments', '/reports', '/companies', '/email-portal'].includes(n.to))],
    ['System', nav.filter((n) => ['/settings', '/audit'].includes(n.to))],
  ];
  const openSignOut = () => setSignOutOpen(true);
  const confirmLogout = async () => {
    setSignOutOpen(false);
    await authLogout();
    toast('You’ve been signed out', 'neutral');
    navigate('/login');
  };
  return (
    <SignOutModalCtx.Provider value={openSignOut}>
      <SearchProvider>
        <AppShell
          footer={<AdminFooter />}
          sidebar={
            <Sidebar logoTo="/" footer={<SidebarAccountFooter name={name} onLogout={openSignOut} />}>
              {groups.map(([label, items]) => (
                <NavSection key={label} label={label}>
                  {items.map((n) => <NavItem key={n.to} {...n} />)}
                </NavSection>
              ))}
            </Sidebar>
          }
        >
          <Outlet />
        </AppShell>
        <SignOutModal
          open={signOutOpen}
          onClose={() => setSignOutOpen(false)}
          onConfirm={confirmLogout}
          user={user}
        />
      </SearchProvider>
    </SignOutModalCtx.Provider>
  );
}

/** Unified Admin Page Frame — Header Search, Notifications, Theme Toggle, and Account Menu in TopBar. */
export function AdminPage({ title, crumbs, heading, description, actions, eyebrow, children }: {
  title: ReactNode; crumbs?: { label: string; to?: string }[]; heading?: ReactNode; description?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode; children: ReactNode;
}) {
  const { state, user } = useStore();
  const { user: authUser } = useAuth();
  const { collapsed } = useSidebar();
  const navigate = useNavigate();
  const openSignOut = useSignOutPrompt();
  const unread = state.notifications.filter((n) => n.to === 'admin' && !n.read).length;
  const name = authUser?.fullName || user?.name || 'Admin';

  return (
    <>
      <TopBar
        title={title}
        crumbs={crumbs ?? [{ label: 'Admin', to: '/' }]}
        leading={
          <div className="flex items-center gap-2">
            <AdminDrawerTrigger />
            {collapsed && <Logo compact to="/" className="hidden lg:inline-flex" />}
          </div>
        }
        actions={
          <>
            <TopBarSearch />
            <span className="hidden h-5 w-px bg-line md:inline-block" aria-hidden />
            <Badge tone="brand" dot className="max-xl:hidden">{authUser?.role || 'Admin'}</Badge>
            <IconButton icon={Bell} label={unread ? `Notifications, ${unread} unread` : 'Notifications'} variant="subtle" to="/notifications" badge={unread > 0} />
            <ThemeToggle variant="icon" />
            <Menu
              label="Account menu"
              trigger={({ toggle }) => (
                <button
                  type="button"
                  onClick={toggle}
                  aria-label="Account menu"
                  className="rounded-full transition hover:ring-2 hover:ring-[var(--color-border-focus)]"
                >
                  <Avatar name={name} size={32} accent="brand" />
                </button>
              )}
              items={[
                { label: 'Profile & security', icon: UserIcon, onSelect: () => navigate('/profile') },
                { label: 'Settings', icon: Settings, onSelect: () => navigate('/settings') },
                { label: 'Sign out', icon: LogOut, danger: true, onSelect: openSignOut },
              ]}
            />
          </>
        }
      />
      <main id="main" tabIndex={-1} className="w-full max-w-[1600px] px-4 py-6 outline-none focus-visible:shadow-none md:px-6 lg:px-8">
        {heading && <div className="mb-6"><PageHeader eyebrow={eyebrow} title={heading} description={description} actions={actions} /></div>}
        {children}
      </main>
    </>
  );
}

export type StudentRow = User & { courses: Course[]; avgProgress: number; pending: number; spent: number; lastActive: string };
export type QueueRow = Submission & { studentName: string; courseTitle: string; taskTitle: string; status: string };

export function useAdmin() {
  const store = useStore();
  const { state } = store;
  return useMemo(() => {
    const students = state.users.filter((u) => u.role === 'student');
    const studentRows: StudentRow[] = students.map((u) => {
      const en = state.enrolments.filter((e) => e.userId === u.id);
      const courses = en.map((e) => getCourseById(e.courseId)!).filter(Boolean);
      const avgProgress = courses.length ? courses.reduce((n, c) => n + courseProgress(state, u.id, c).pct, 0) / courses.length : 0;
      const pending = state.submissions.filter((x) => x.userId === u.id && !x.review).length;
      const spent = state.payments.filter((p) => p.userId === u.id && p.status === 'success').reduce((n, p) => n + p.amount, 0);
      const times = [...Object.entries(state.lessons).filter(([k2]) => k2.startsWith(`${u.id}:`)).map(([, r]) => r.updatedAt), ...state.submissions.filter((x) => x.userId === u.id).map((x) => x.submittedAt), u.createdAt];
      const lastActive = times.sort()[times.length - 1] || u.createdAt;
      return { ...u, courses, avgProgress, pending, spent, lastActive };
    });
    const queue: QueueRow[] = state.submissions.map((x) => {
      const ref = findActivity(x.activityId);
      const taskSt = state.tasks[`${x.userId}:${x.activityId}`]?.status;
      const latest = state.submissions.filter((y) => y.userId === x.userId && y.activityId === x.activityId).sort((a, b) => b.attempt - a.attempt)[0];
      const status = x.review ? (x.review.decision === 'approved' ? 'approved' : 'revision_required') : latest.id === x.id ? (taskSt || 'submitted') : 'superseded';
      return { ...x, studentName: state.users.find((u) => u.id === x.userId)?.name || 'Student', courseTitle: ref?.course.title || '', taskTitle: ref?.activity.title || '', status };
    }).sort((a, b) => +new Date(b.submittedAt) - +new Date(a.submittedAt));
    const pendingQueue = queue.filter((q) => q.status === 'submitted' || q.status === 'under_review');
    const revenue = state.payments.filter((p) => p.status === 'success').reduce((n, p) => n + p.amount, 0);
    const completions = state.enrolments.filter((e) => { const c = getCourseById(e.courseId); return c && meetsCompletion(state, e.userId, c); }).length;
    const active = studentRows.filter((s) => s.active && Date.now() - +new Date(s.lastActive) < 14 * 86400000).length;
    return { ...store, students: studentRows, queue, pendingQueue, revenue, completions, active };
  }, [store, state]);
}
