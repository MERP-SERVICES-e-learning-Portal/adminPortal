import type { BackendRole } from '@/lib/backendApi';

export type Permission =
  | 'dashboard:platform'
  | 'dashboard:org'
  | 'dashboard:instructor'
  | 'courses:read'
  | 'courses:write'
  | 'students:read'
  | 'kyc:review'
  | 'assessments:manage'
  | 'certificates:read'
  | 'engagement:manage'
  | 'marketing:manage'
  | 'mail:ops'
  | 'forms:manage'
  | 'onboarding:manage'
  | 'storage:manage'
  | 'commerce:read'
  | 'approvals:decide'
  | 'automation:manage'
  | 'platform:ops'
  | 'audit:read'
  | 'profile:manage';

export interface RolePolicy {
  role: BackendRole;
  label: string;
  scopeLabel: string;
  badgeTone: 'brand' | 'info' | 'highlight' | 'neutral';
  permissions: ReadonlySet<Permission>;
}

const INSTRUCTOR_PERMISSIONS: Permission[] = [
  'dashboard:instructor',
  'courses:read',
  'courses:write',
  'assessments:manage',
  'engagement:manage',
  'marketing:manage',
  'forms:manage',
  'onboarding:manage',
  'storage:manage',
  'automation:manage',
  'profile:manage',
];

const ORG_ADMIN_PERMISSIONS: Permission[] = [
  'dashboard:org',
  'courses:read',
  'courses:write',
  'students:read',
  'kyc:review',
  'assessments:manage',
  'certificates:read',
  'engagement:manage',
  'marketing:manage',
  'mail:ops',
  'forms:manage',
  'onboarding:manage',
  'storage:manage',
  'commerce:read',
  'automation:manage',
  'profile:manage',
];

const SUPER_ADMIN_PERMISSIONS: Permission[] = [
  'dashboard:platform',
  'courses:read',
  'courses:write',
  'students:read',
  'kyc:review',
  'assessments:manage',
  'certificates:read',
  'engagement:manage',
  'marketing:manage',
  'mail:ops',
  'forms:manage',
  'onboarding:manage',
  'storage:manage',
  'commerce:read',
  'approvals:decide',
  'automation:manage',
  'platform:ops',
  'audit:read',
  'profile:manage',
];

export const ROLE_POLICIES: Record<BackendRole, RolePolicy> = {
  STUDENT: {
    role: 'STUDENT',
    label: 'Learner',
    scopeLabel: 'Learner Portal Only',
    badgeTone: 'neutral',
    permissions: new Set<Permission>(),
  },
  INSTRUCTOR: {
    role: 'INSTRUCTOR',
    label: 'Instructor',
    scopeLabel: 'Course & Teaching Workspace',
    badgeTone: 'info',
    permissions: new Set<Permission>(INSTRUCTOR_PERMISSIONS),
  },
  ORG_ADMIN: {
    role: 'ORG_ADMIN',
    label: 'Org Admin',
    scopeLabel: 'Organization Account',
    badgeTone: 'highlight',
    permissions: new Set<Permission>(ORG_ADMIN_PERMISSIONS),
  },
  SUPER_ADMIN: {
    role: 'SUPER_ADMIN',
    label: 'Super Admin',
    scopeLabel: 'Platform Governance',
    badgeTone: 'brand',
    permissions: new Set<Permission>(SUPER_ADMIN_PERMISSIONS),
  },
};

export const PORTAL_ROLES: readonly BackendRole[] = ['INSTRUCTOR', 'ORG_ADMIN', 'SUPER_ADMIN'];

export function isPortalRole(role?: BackendRole | null): role is BackendRole {
  return Boolean(role && PORTAL_ROLES.includes(role));
}

export function getRolePolicy(role?: BackendRole | null): RolePolicy {
  return role && role in ROLE_POLICIES ? ROLE_POLICIES[role] : ROLE_POLICIES.STUDENT;
}

export function hasPermission(role: BackendRole | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return getRolePolicy(role).permissions.has(permission);
}

export function hasAnyPermission(
  role: BackendRole | null | undefined,
  permissions: readonly Permission[],
): boolean {
  if (!role) return false;
  const set = getRolePolicy(role).permissions;
  return permissions.some((p) => set.has(p));
}

export function listPermissions(role?: BackendRole | null): Permission[] {
  return Array.from(getRolePolicy(role).permissions);
}
