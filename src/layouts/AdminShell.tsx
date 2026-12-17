import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Award, BellRing, BookOpen, Bot, ChevronRight, ClipboardCheck, CreditCard, Database, FileCheck2,
  LayoutDashboard, LogOut, Menu as MenuIcon, ScrollText, ShieldCheck, User as UserIcon, Users, X,
} from 'lucide-react';
import {
  AdminFooter, AppShell, Avatar, Badge, Button, IconButton, Logo, Menu, NavItem, NavSection,
  Sidebar, ThemeToggle, TopBar, useSidebar, useToast,
} from '@/components/ui';
import { focusables, useFocusTrap } from '@/lib/a11y';
import { getRolePolicy, isPortalRole, type Permission } from '@/lib/rbac';
import { useEventStream } from '@/lib/useEventStream';
import { useAuth } from '@/store/AuthContext';

export interface AdminNavEntry {
  to: string;
  icon: typeof LayoutDashboard;
  label: string;
  end?: boolean;
  permission?: Permission;
}

export const ADMIN_NAV: AdminNavEntry[] = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard', end: true },
  { to: '/courses', icon: BookOpen, label: 'Courses & S3 Media', permission: 'courses:read' },
  { to: '/students', icon: Users, label: 'Learners', permission: 'students:read' },
  { to: '/verifications', icon: FileCheck2, label: 'KYC Verifications', permission: 'kyc:review' },
  { to: '/assignments', icon: ClipboardCheck, label: 'Assessments & AI', permission: 'assessments:manage' },
  { to: '/certificates', icon: Award, label: 'Certificates', permission: 'certificates:read' },
  { to: '/engagement', icon: BellRing, label: 'Engagement & Mail', permission: 'engagement:manage' },
  { to: '/commerce', icon: CreditCard, label: 'Revenue & Coupons', permission: 'commerce:read' },
  { to: '/approvals', icon: ShieldCheck, label: 'Super Admin Approvals', permission: 'approvals:decide' },
  { to: '/automation', icon: Bot, label: 'Automation & DLQ', permission: 'automation:manage' },
  { to: '/platform', icon: Database, label: 'Platform Ops', permission: 'platform:ops' },
  { to: '/audit', icon: ScrollText, label: 'Audit Log', permission: 'audit:read' },
];

export function useAdminNav() {
  const { can } = useAuth();
  return ADMIN_NAV.filter((n) => !n.permission || can(n.permission));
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
  const { user, logout, can } = useAuth();
  const { collapsed } = useSidebar();
  const navigate = useNavigate();
  const toast = useToast();
  const signOutDialogRef = useRef<HTMLDialogElement>(null);
  const name = user?.fullName || 'Administrator';
  const policy = getRolePolicy(user?.role);
  const nav = useAdminNav();

  useEventStream(Boolean(user && isPortalRole(user.role)), (evt) => {
    toast(`Live sync: ${evt.type}`, 'neutral');
  });

  const groups: [string, typeof nav][] = can('dashboard:platform')
    ? [
        ['Command Center', nav.filter((n) => n.to === '/')],
        [
          'Four-Eyes Governance',
          nav.filter((n) => ['/approvals', '/verifications', '/students', '/courses', '/certificates'].includes(n.to)),
        ],
        [
          'Infrastructure & Audit',
          nav.filter((n) => ['/platform', '/audit', '/automation', '/commerce', '/engagement', '/assignments'].includes(n.to)),
        ],
      ]
    : can('dashboard:org')
      ? [
          ['Workspace', nav.filter((n) => n.to === '/')],
          [
            'Curriculum & Learners',
            nav.filter((n) => ['/courses', '/students', '/verifications', '/assignments', '/certificates'].includes(n.to)),
          ],
          [
            'Commerce & Engagement',
            nav.filter((n) => ['/commerce', '/engagement', '/automation'].includes(n.to)),
          ],
        ]
      : [
          ['Teaching Studio', nav.filter((n) => n.to === '/')],
          [
            'Courses & Assessments',
            nav.filter((n) => ['/courses', '/assignments', '/engagement', '/automation'].includes(n.to)),
          ],
        ];

  const openSignOut = () => signOutDialogRef.current?.showModal();
  const confirmLogout = async () => {
    signOutDialogRef.current?.close();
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
          title={policy.scopeLabel}
          crumbs={[
            {
              label: can('dashboard:platform')
                ? 'MERP Root Governance'
                : user?.organization?.name || 'Organization Account',
              to: '/',
            },
          ]}
          leading={
            <div className="flex items-center gap-2">
              <AdminDrawerTrigger />
              {collapsed && <Logo compact to="/" className="hidden lg:inline-flex" />}
            </div>
          }
          actions={
            <>
              <Badge tone={policy.badgeTone} dot className="max-xl:hidden">
                {can('dashboard:platform') ? 'ROOT · SUPER ADMIN' : policy.label}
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
          className="w-full max-w-[1600px] px-4 py-6 outline-none focus-visible:shadow-none md:px-6 lg:px-8"
        >
          <Outlet />
        </main>
      </AppShell>

      <dialog
        ref={signOutDialogRef}
        aria-labelledby="signout-title"
        className="w-full max-w-sm rounded-xl border border-line bg-canvas p-6 text-fg shadow-overlay backdrop:bg-scrim"
      >
        <h1 id="signout-title" className="text-title-md font-semibold">
          Sign out?
        </h1>
        <p className="mt-1 text-body-sm text-fg-secondary">
          Your current session token will be revoked on the server.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => signOutDialogRef.current?.close()}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => void confirmLogout()}>
            Sign out
          </Button>
        </div>
      </dialog>
    </SignOutModalCtx.Provider>
  );
}
