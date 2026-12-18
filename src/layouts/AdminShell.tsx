import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle, Award, BarChart3, BellRing, BookOpen, Bot, CalendarDays, ChevronRight, ClipboardCheck,
  Database, FileCheck2, FolderKanban, Globe, Inbox, Landmark, LayoutDashboard, LogOut, Mail, Megaphone,
  Menu as MenuIcon, MessageSquareQuote, ScrollText, ShieldCheck, Sparkles, Tag, User as UserIcon, UserPlus,
  Users, X,
} from 'lucide-react';
import {
  AdminFooter, AppShell, Avatar, Badge, Button, Dialog, IconButton, Logo, Menu, NavItem, NavSection,
  Sidebar, TextInput, ThemeToggle, TopBar, useSidebar, useToast,
} from '@/components/ui';
import { focusables, useFocusTrap } from '@/lib/a11y';
import { backendApi } from '@/lib/backendApi';
import { useEventStream } from '@/lib/useEventStream';
import { useIdleLogout } from '@/lib/useIdleLogout';
import { useAuth } from '@/store/AuthContext';

export const ADMIN_NAV = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard', end: true },
  { to: '/web-studio', icon: Globe, label: 'Web Studio (CMS)', roles: ['ORG_ADMIN', 'SUPER_ADMIN'] },
  { to: '/inbox', icon: Inbox, label: 'Leads & Support', roles: ['ORG_ADMIN', 'SUPER_ADMIN'] },
  { to: '/email-marketing', icon: Megaphone, label: 'Email Marketing' },
  { to: '/forms', icon: CalendarDays, label: 'Event Forms' },
  { to: '/surveys', icon: MessageSquareQuote, label: 'Surveys' },
  { to: '/courses', icon: BookOpen, label: 'Courses' },
  { to: '/assignments', icon: ClipboardCheck, label: 'Assessments' },
  { to: '/ai-grading', icon: Sparkles, label: 'AI Grading' },
  { to: '/students', icon: Users, label: 'Learners', roles: ['ORG_ADMIN', 'SUPER_ADMIN'] },
  { to: '/engagement', icon: BellRing, label: 'Engagement Tracker' },
  { to: '/analytics', icon: BarChart3, label: 'Course Analytics' },
  { to: '/certificates', icon: Award, label: 'Certificates', roles: ['ORG_ADMIN', 'SUPER_ADMIN'] },
  { to: '/storage', icon: FolderKanban, label: 'Document Storage' },
  { to: '/onboarding', icon: UserPlus, label: 'Onboarding' },
  { to: '/mail-delivery', icon: Mail, label: 'Mail Delivery', roles: ['ORG_ADMIN', 'SUPER_ADMIN'] },
  { to: '/finance', icon: Landmark, label: 'Finance Tracker', roles: ['ORG_ADMIN', 'SUPER_ADMIN'] },
  { to: '/coupons', icon: Tag, label: 'Coupons & Promos', roles: ['ORG_ADMIN', 'SUPER_ADMIN'] },
  { to: '/verifications', icon: FileCheck2, label: 'KYC Verifications', roles: ['ORG_ADMIN', 'SUPER_ADMIN'] },
  { to: '/approvals', icon: ShieldCheck, label: 'Approvals', roles: ['SUPER_ADMIN'] },
  { to: '/automation', icon: Bot, label: 'Automation' },
  { to: '/dlq', icon: AlertTriangle, label: 'Failed Jobs', roles: ['ORG_ADMIN', 'SUPER_ADMIN'] },
  { to: '/platform', icon: Database, label: 'Platform Ops', roles: ['SUPER_ADMIN'] },
  { to: '/audit', icon: ScrollText, label: 'Audit Log', roles: ['SUPER_ADMIN'] },
];

export function useAdminNav() {
  const { user } = useAuth();
  return ADMIN_NAV.filter((n) => !n.roles || (user && n.roles.includes(user.role)));
}

export function AdminDrawerTrigger() {
  const nav = useAdminNav();
  const [open, setOpen] = useState(false);
  const drawer = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLSpanElement>(null);
  useFocusTrap(drawer, open);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open) {
      wasOpen.current = true;
      setTimeout(() => drawer.current && focusables(drawer.current)[0]?.focus(), 20);
      return;
    }
    if (wasOpen.current) {
      wasOpen.current = false;
      trigger.current?.querySelector('button')?.focus({ preventScroll: true });
    }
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
      <span ref={trigger} className="lg:hidden">
        <IconButton icon={MenuIcon} label="Open navigation" variant="ghost" onClick={() => setOpen(true)} />
      </span>
      {open &&
        createPortal(
          <div className="fixed inset-0 z-[80] lg:hidden">
            <div className="absolute inset-0 bg-scrim animate-fade-in" onClick={() => setOpen(false)} aria-hidden />
            <aside
              ref={drawer}
              role="dialog"
              aria-modal="true"
              aria-label="Admin navigation"
              className="absolute inset-y-0 left-0 flex w-[280px] flex-col bg-canvas px-4 py-5 shadow-overlay animate-fade-in"
            >
              <div className="flex items-center justify-between px-3 pb-6">
                <Logo to="/" />
                <IconButton icon={X} label="Close navigation" size="small" onClick={() => setOpen(false)} />
              </div>
              <nav className="flex flex-col gap-1 overflow-y-auto" aria-label="Admin">
                {nav.map((n) => (
                  <NavItem key={n.to} {...n} />
                ))}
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
        <Link
          to="/profile"
          aria-label="Profile & security"
          title={`${name} · Profile & security`}
          className="rounded-full transition hover:ring-2 hover:ring-[var(--color-border-focus)]"
        >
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
          <p className="truncate text-caption text-fg-secondary">Profile &amp; security</p>
        </div>
        <ChevronRight
          size={14}
          className="shrink-0 text-icon-secondary transition-transform group-hover:translate-x-0.5 group-hover:text-fg"
          aria-hidden
        />
      </Link>
    </div>
  );
}

const SignOutModalCtx = createContext<() => void>(() => {});
export const useSignOutPrompt = () => useContext(SignOutModalCtx);

export default function AdminShell() {
  const { user, logout } = useAuth();
  const { collapsed } = useSidebar();
  const navigate = useNavigate();
  const toast = useToast();
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const name = user?.fullName || 'Administrator';
  const nav = useAdminNav();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdQuery('');
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEventStream(Boolean(user), (evt) => {
    toast(`Live sync: ${evt.type}`, 'neutral');
  });

  const { warningSecondsLeft, staySignedIn } = useIdleLogout(
    Boolean(user),
    async () => {
      await logout();
      toast('Signed out due to inactivity', 'neutral');
      navigate('/login?reason=idle', { replace: true });
    },
    () => backendApi.auth.me().then(() => undefined).catch(() => undefined),
  );

  useEffect(() => {
    if (!user) return;
    void backendApi.platformOps.heartbeat().catch(() => undefined);
    const id = setInterval(() => {
      void backendApi.platformOps.heartbeat().catch(() => undefined);
    }, 60_000);
    return () => clearInterval(id);
  }, [user]);

  const groups: [string, typeof nav][] = [
    ['Overview', nav.filter((n) => n.to === '/')],
    [
      'Public Website & Marketing',
      nav.filter((n) => ['/web-studio', '/inbox', '/email-marketing', '/forms', '/surveys'].includes(n.to)),
    ],
    [
      'LMS Core & Curriculum',
      nav.filter((n) =>
        ['/courses', '/assignments', '/ai-grading', '/students', '/engagement', '/analytics', '/certificates', '/storage'].includes(
          n.to,
        ),
      ),
    ],
    [
      'Onboarding & Mail',
      nav.filter((n) => ['/onboarding', '/mail-delivery'].includes(n.to)),
    ],
    [
      'Commerce & Finance',
      nav.filter((n) => ['/finance', '/coupons'].includes(n.to)),
    ],
    [
      'Governance & Platform',
      nav.filter((n) => ['/verifications', '/approvals', '/automation', '/dlq', '/platform', '/audit'].includes(n.to)),
    ],
  ];

  const openSignOut = () => setSignOutOpen(true);
  const confirmLogout = async () => {
    setSignOutOpen(false);
    await logout();
    toast('You’ve been signed out', 'neutral');
    navigate('/login');
  };

  return (
    <SignOutModalCtx.Provider value={openSignOut}>
      <AppShell
        footer={<AdminFooter />}
        sidebar={
          <Sidebar logoTo="/" footer={<SidebarAccountFooter name={name} onLogout={openSignOut} />}>
            {groups.map(([label, items]) =>
              items.length > 0 ? (
                <NavSection key={label} label={label}>
                  {items.map((n) => (
                    <NavItem key={n.to} {...n} />
                  ))}
                </NavSection>
              ) : null,
            )}
          </Sidebar>
        }
      >
        <TopBar
          title="MERP Portal"
          crumbs={[{ label: user?.organization?.name || 'Organization', to: '/' }]}
          leading={
            <div className="flex items-center gap-2">
              <AdminDrawerTrigger />
              {collapsed && <Logo compact to="/" className="hidden lg:inline-flex" />}
            </div>
          }
          actions={
            <>
              <Badge tone="brand" dot className="max-xl:hidden">
                {user?.role || 'PORTAL'}
              </Badge>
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
                  { label: 'Sign out', icon: LogOut, danger: true, onSelect: openSignOut },
                ]}
              />
            </>
          }
        />
        <main
          id="main"
          tabIndex={-1}
          className="min-w-0 w-full max-w-[1600px] overflow-x-hidden px-4 py-6 outline-none focus-visible:shadow-none md:px-6 lg:px-8"
        >
          <Outlet />
        </main>
      </AppShell>

      <Dialog
        open={warningSecondsLeft !== null}
        onClose={staySignedIn}
        title="Session Expiring Soon"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => void confirmLogout()}>
              Sign out now
            </Button>
            <Button variant="primary" onClick={staySignedIn}>
              Stay signed in
            </Button>
          </>
        }
      >
        <p className="text-body-md text-fg-secondary">
          For your security, you will be automatically signed out in{' '}
          <strong className="text-fg">{warningSecondsLeft ?? 0}s</strong> due to inactivity.
        </p>
      </Dialog>

      <Dialog
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        title="Quick Jump (⌘K)"
        size="sm"
      >
        <div className="space-y-3">
          <TextInput
            label=""
            placeholder="Type a page name (e.g. Marketing, Forms, Storage)..."
            value={cmdQuery}
            onChange={(e) => setCmdQuery(e.target.value)}
            autoFocus
          />
          <div className="max-h-72 divide-y divide-line overflow-y-auto rounded-lg border border-line">
            {nav
              .filter((item) => item.label.toLowerCase().includes(cmdQuery.trim().toLowerCase()))
              .map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.to}
                    type="button"
                    onClick={() => {
                      setCmdOpen(false);
                      navigate(item.to);
                    }}
                    className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-body-sm text-fg transition hover:bg-surface-2"
                  >
                    <Icon size={16} className="text-fg-secondary" />
                    <span className="font-medium">{item.label}</span>
                  </button>
                );
              })}
          </div>
        </div>
      </Dialog>

      <Dialog
        open={signOutOpen}
        onClose={() => setSignOutOpen(false)}
        title="Sign out?"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setSignOutOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => void confirmLogout()}>
              Sign out
            </Button>
          </>
        }
      >
        <p className="text-body-md text-fg-secondary">
          Your current session token will be revoked on the server and you will be returned to the sign-in screen.
        </p>
      </Dialog>
    </SignOutModalCtx.Provider>
  );
}
