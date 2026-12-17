import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getRolePolicy,
  hasAnyPermission,
  hasPermission,
  isPortalRole,
  listPermissions,
} from '../rbac.ts';
import { safeNextPath } from '../security.ts';

describe('RBAC policy engine', () => {
  it('restricts portal access to non-student roles', () => {
    assert.equal(isPortalRole('STUDENT'), false);
    assert.equal(isPortalRole(null), false);
    assert.equal(isPortalRole('INSTRUCTOR'), true);
    assert.equal(isPortalRole('ORG_ADMIN'), true);
    assert.equal(isPortalRole('SUPER_ADMIN'), true);
  });

  it('gives SUPER_ADMIN exclusive governance and platform ops permissions', () => {
    assert.equal(hasPermission('SUPER_ADMIN', 'dashboard:platform'), true);
    assert.equal(hasPermission('SUPER_ADMIN', 'approvals:decide'), true);
    assert.equal(hasPermission('SUPER_ADMIN', 'platform:ops'), true);
    assert.equal(hasPermission('SUPER_ADMIN', 'audit:read'), true);

    assert.equal(hasPermission('ORG_ADMIN', 'approvals:decide'), false);
    assert.equal(hasPermission('ORG_ADMIN', 'platform:ops'), false);
    assert.equal(hasPermission('ORG_ADMIN', 'audit:read'), false);

    assert.equal(hasPermission('INSTRUCTOR', 'approvals:decide'), false);
    assert.equal(hasPermission('INSTRUCTOR', 'commerce:read'), false);
    assert.equal(hasPermission('INSTRUCTOR', 'kyc:review'), false);
  });

  it('scopes ORG_ADMIN and INSTRUCTOR to their respective dashboards', () => {
    assert.equal(hasPermission('ORG_ADMIN', 'dashboard:org'), true);
    assert.equal(hasPermission('ORG_ADMIN', 'commerce:read'), true);
    assert.equal(hasPermission('ORG_ADMIN', 'kyc:review'), true);

    assert.equal(hasPermission('INSTRUCTOR', 'dashboard:instructor'), true);
    assert.equal(hasPermission('INSTRUCTOR', 'dashboard:org'), false);
    assert.equal(hasAnyPermission('INSTRUCTOR', ['courses:read', 'commerce:read']), true);
    assert.equal(hasAnyPermission('INSTRUCTOR', ['platform:ops', 'audit:read']), false);
  });

  it('returns policy metadata and permission lists safely', () => {
    assert.equal(getRolePolicy('SUPER_ADMIN').label, 'Super Admin');
    assert.equal(getRolePolicy(undefined).role, 'STUDENT');
    assert.equal(listPermissions('STUDENT').length, 0);
    assert.ok(listPermissions('SUPER_ADMIN').includes('approvals:decide'));
  });
});

describe('safeNextPath open-redirect guard', () => {
  it('allows relative internal paths and blocks external/protocol-relative URLs', () => {
    assert.equal(safeNextPath('/courses'), '/courses');
    assert.equal(safeNextPath('/approvals?tab=pending'), '/approvals?tab=pending');
    assert.equal(safeNextPath('https://evil.com'), '/');
    assert.equal(safeNextPath('//evil.com'), '/');
    assert.equal(safeNextPath('/\\evil.com'), '/');
    assert.equal(safeNextPath(null), '/');
  });
});
