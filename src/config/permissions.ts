/**
 * @file permissions.ts
 * @description Runtime permission helpers — re-exports from the canonical auth type system.
 * @see src/types/auth.ts for the source of truth.
 *
 * Import roles, permissions, and helpers from here in application code.
 * Never define role strings or permission lists inline in components.
 */

export type {
  Permission,
  BuysidePermission,
  OrgRole,
  SuperadminRole,
} from '@/types/auth';

export {
  // Org types
  OrgType,
  ORG_TYPE_LABELS,
  // Buyside roles
  BuysideRole,
  BUYSIDE_ROLE_LABELS,
  BUYSIDE_ROLE_DEFINITIONS,
  // Broker roles (stub)
  BrokerRole,
  BROKER_ROLE_LABELS,
  // Back Office roles (stub)
  BackOfficeRole,
  BACK_OFFICE_ROLE_LABELS,
  // Views
  BuysideView,
  BrokerView,
  BackOfficeView,
  // Auth context utilities
  resolvePermissions,
  isBuysideContext,
  isBrokerContext,
  // Legacy mapping reference
  LEGACY_ROLE_MAP,
} from '@/types/auth';

import {
  BuysideRole,
  BUYSIDE_ROLE_DEFINITIONS,
} from '@/types/auth';
import type { BuysidePermission, Permission } from '@/types/auth';

// ─── Backward-compatible aliases ────────────────────────────────────────────
//
// `Role` and `ROLE_PERMISSIONS` keep existing component imports working.
// Prefer importing `BuysideRole` and `BUYSIDE_ROLE_DEFINITIONS` directly
// in new code.

/** @deprecated Prefer BuysideRole from @/types/auth */
export type Role = BuysideRole;

/**
 * Flat permission-list lookup keyed by BuysideRole slug.
 * Computed from BUYSIDE_ROLE_DEFINITIONS — no duplication.
 *
 * @deprecated Prefer BUYSIDE_ROLE_DEFINITIONS[role].permissions in new code.
 */
export const ROLE_PERMISSIONS: Record<BuysideRole, BuysidePermission[]> = {
  [BuysideRole.MASTER]:            BUYSIDE_ROLE_DEFINITIONS[BuysideRole.MASTER].permissions,
  [BuysideRole.COMPLIANCE]:        BUYSIDE_ROLE_DEFINITIONS[BuysideRole.COMPLIANCE].permissions,
  [BuysideRole.PORTFOLIO_MANAGER]: BUYSIDE_ROLE_DEFINITIONS[BuysideRole.PORTFOLIO_MANAGER].permissions,
  [BuysideRole.ANALYST]:           BUYSIDE_ROLE_DEFINITIONS[BuysideRole.ANALYST].permissions,
  [BuysideRole.OPERATIONS]:        BUYSIDE_ROLE_DEFINITIONS[BuysideRole.OPERATIONS].permissions,
};

/**
 * Check whether a Buyside role has a given permission.
 * Superadmin bypass is handled at the hook level (usePermissions) — not here.
 */
export function hasPermission(role: BuysideRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission as BuysidePermission) ?? false;
}
