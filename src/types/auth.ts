/**
 * @file auth.ts
 * @description Altura Three-Tier Authorization Model — Canonical Type System
 *
 * This file is the single source of truth for all auth, org, and role types.
 * All other files should import from here; never define ad-hoc role strings.
 *
 * ─── Architecture ────────────────────────────────────────────────────────────
 *
 *   Tier 1 — Superadmin (platform level)
 *     Platform owner (Mike). Full read/write across every org, view, and dataset.
 *     Identified by user_profiles.is_superadmin = true.
 *     Not a role in the conventional sense — bypasses all org/role checks.
 *
 *   Tier 2 — Organization Type
 *     Each client org is assigned exactly ONE type, determining which product
 *     interface and feature set is available to its users.
 *       BUYSIDE     — fund managers / portfolio managers; full GUI (main product)
 *       BROKER      — API/data-feed interface; minimal GUI (future)
 *       BACK_OFFICE — fund admin; API/data-feed interface; minimal GUI (future)
 *     Stored in organizations.org_type.
 *
 *   Tier 3 — User Role within Org
 *     Each user belongs to exactly one org and has one role within it.
 *     Role sets differ per org type.
 *     Buyside roles: Master, Compliance, Portfolio Manager, Analyst, Operations.
 *     Broker / Back Office role sets: TBD — infrastructure stubs provided.
 *     Stored as roles.slug; referenced in RLS policies.
 *
 * ─── Database Schema (Supabase) ──────────────────────────────────────────────
 *
 *   organizations
 *     id        uuid PK
 *     name      text NOT NULL
 *     org_type  text NOT NULL  -- OrgType value
 *     settings  jsonb
 *     created_at timestamptz
 *
 *   roles
 *     id        uuid PK
 *     org_type  text NOT NULL  -- OrgType value (scopes the role to an org type)
 *     slug      text NOT NULL  -- RoleSlug value (used in RLS checks)
 *     label     text NOT NULL
 *     permissions jsonb        -- Permission[] array
 *     UNIQUE (org_type, slug)
 *
 *   user_profiles
 *     id           uuid PK     -- = auth.uid()
 *     org_id       uuid FK → organizations.id
 *     role_id      uuid FK → roles.id  (NULL for superadmin)
 *     is_superadmin bool DEFAULT false
 *     full_name    text
 *     email        text
 *     is_active    bool DEFAULT true
 *     fund_access  uuid[]
 *     last_login   timestamptz
 *     created_at   timestamptz
 *     updated_at   timestamptz
 *
 * ─── RLS Strategy ────────────────────────────────────────────────────────────
 *
 *   1. is_superadmin = true  → bypass all org/role restrictions (Tier 1).
 *   2. org_id isolation      → SELECT/UPDATE/DELETE only rows where org_id matches
 *                              the user's org_id from user_profiles.
 *   3. Role slug checks      → fine-grained write/approve guards using roles.slug.
 *      Current Buyside slugs in RLS: 'master' | 'portfolio_manager' | 'compliance' | 'operations'
 *
 * ─────────────────────────────────────────────────────────────────────────────
 */

// ═══════════════════════════════════════════════════════════════════════════════
// TIER 1 — PLATFORM (SUPERADMIN)
// ═══════════════════════════════════════════════════════════════════════════════

/** Sentinel constant for the platform superadmin. Not stored as a role slug. */
export const SUPERADMIN = 'superadmin' as const;
export type SuperadminRole = typeof SUPERADMIN;

// ═══════════════════════════════════════════════════════════════════════════════
// TIER 2 — ORGANIZATION TYPES
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * The three org types on the Altura platform.
 * Determines which product interface and module set an org can access.
 */
export const OrgType = {
  BUYSIDE:     'BUYSIDE',
  BROKER:      'BROKER',
  BACK_OFFICE: 'BACK_OFFICE',
} as const;
export type OrgType = typeof OrgType[keyof typeof OrgType];

export const ORG_TYPE_LABELS: Record<OrgType, string> = {
  [OrgType.BUYSIDE]:     'Buyside',
  [OrgType.BROKER]:      'Broker',
  [OrgType.BACK_OFFICE]: 'Back Office',
};

// ═══════════════════════════════════════════════════════════════════════════════
// TIER 3 — ROLES PER ORG TYPE
// ═══════════════════════════════════════════════════════════════════════════════

// ─── Buyside ─────────────────────────────────────────────────────────────────

/**
 * Buyside role set. The string values ARE the database slugs used in the
 * roles table and referenced directly in RLS policy checks.
 *
 * MASTER           — full org-level access; manage users, roles, funds, all data
 * COMPLIANCE       — monitor/enforce compliance rules; approve orders
 * PORTFOLIO_MANAGER — manage portfolios and funds; place/manage orders
 * ANALYST          — read-only access to investment data, portfolios, reports
 * OPERATIONS       — manage settlements, cash movements, operational tasks
 */
export const BuysideRole = {
  MASTER:           'master',
  COMPLIANCE:       'compliance',
  PORTFOLIO_MANAGER:'portfolio_manager',
  ANALYST:          'analyst',
  OPERATIONS:       'operations',
} as const;
export type BuysideRole = typeof BuysideRole[keyof typeof BuysideRole];

export const BUYSIDE_ROLE_LABELS: Record<BuysideRole, string> = {
  [BuysideRole.MASTER]:            'Master',
  [BuysideRole.COMPLIANCE]:        'Compliance',
  [BuysideRole.PORTFOLIO_MANAGER]: 'Portfolio Manager',
  [BuysideRole.ANALYST]:           'Analyst',
  [BuysideRole.OPERATIONS]:        'Operations',
};

// ─── Broker (TBD) ────────────────────────────────────────────────────────────

/**
 * Broker role set — TBD. Stub for infrastructure.
 * Broker orgs will have API key management and data-feed configuration.
 */
export const BrokerRole = {
  ADMIN: 'broker_admin',
} as const;
export type BrokerRole = typeof BrokerRole[keyof typeof BrokerRole];

export const BROKER_ROLE_LABELS: Record<BrokerRole, string> = {
  [BrokerRole.ADMIN]: 'Broker Admin',
};

// ─── Back Office (TBD) ───────────────────────────────────────────────────────

/**
 * Back Office role set — TBD. Stub for infrastructure.
 * Back Office orgs will have reporting and data-feed interfaces.
 */
export const BackOfficeRole = {
  ADMIN: 'backoffice_admin',
} as const;
export type BackOfficeRole = typeof BackOfficeRole[keyof typeof BackOfficeRole];

export const BACK_OFFICE_ROLE_LABELS: Record<BackOfficeRole, string> = {
  [BackOfficeRole.ADMIN]: 'Back Office Admin',
};

/** Union of all org-scoped role slugs. */
export type OrgRole = BuysideRole | BrokerRole | BackOfficeRole;

// ═══════════════════════════════════════════════════════════════════════════════
// PERMISSIONS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Granular permission strings for Buyside operations.
 * Format: {resource}:{action}
 * Stored in roles.permissions as a jsonb string array.
 *
 * Future: Broker and BackOffice will introduce their own permission sets
 * and the Permission union type will expand accordingly.
 */
export type BuysidePermission =
  // Fund operations
  | 'fund:read'            | 'fund:write'            | 'fund:delete'
  // Portfolio operations
  | 'portfolio:read'       | 'portfolio:write'
  // Order / trading operations
  | 'order:read'           | 'order:write'           | 'order:approve'
  // Compliance operations
  | 'compliance:read'      | 'compliance:write'
  // Settlement / cash operations
  | 'operations:read'      | 'operations:write'
  // Model portfolio management
  | 'model_portfolio:read' | 'model_portfolio:write'
  // User management
  | 'user:read'            | 'user:write'            | 'user:delete'
  // Role management
  | 'role:read'            | 'role:write'
  // Settings
  | 'settings:read'        | 'settings:write'
  // Reconciliation
  | 'reconciliation:read'  | 'reconciliation:write'
  // Analytics / reporting
  | 'analytics:read'       | 'report:export';

/** Platform-wide permission union. Expands as Broker/BackOffice are defined. */
export type Permission = BuysidePermission;

// ═══════════════════════════════════════════════════════════════════════════════
// VIEWS (NAV / PAGE ACCESS)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Navigable views available to Buyside orgs.
 * Maps to sidebar nav items and route segments under /dashboard/.
 */
export const BuysideView = {
  DASHBOARD:   'dashboard',
  PORTFOLIO:   'portfolio',
  TRADING:     'trading',
  COMPLIANCE:  'compliance',
  OPERATIONS:  'operations',
  ANALYTICS:   'analytics',
  SETTINGS:    'settings',
  ADMIN:       'admin',
} as const;
export type BuysideView = typeof BuysideView[keyof typeof BuysideView];

/** Views available to Broker orgs (TBD — minimal GUI). */
export const BrokerView = {
  API_MANAGEMENT: 'api_management',
  DATA_FEEDS:     'data_feeds',
  SETTINGS:       'settings',
} as const;
export type BrokerView = typeof BrokerView[keyof typeof BrokerView];

/** Views available to Back Office orgs (TBD — minimal GUI). */
export const BackOfficeView = {
  API_MANAGEMENT: 'api_management',
  REPORTING:      'reporting',
  SETTINGS:       'settings',
} as const;
export type BackOfficeView = typeof BackOfficeView[keyof typeof BackOfficeView];

// ═══════════════════════════════════════════════════════════════════════════════
// ROLE DEFINITIONS — SOURCE OF TRUTH FOR PERMISSIONS + VIEWS
// ═══════════════════════════════════════════════════════════════════════════════

export interface RoleDefinition<
  TRole extends string,
  TPermission extends string,
  TView extends string,
> {
  role: TRole;
  orgType: OrgType;
  label: string;
  description: string;
  /** Full permission set for this role. */
  permissions: TPermission[];
  /** Nav views (sidebar items) this role can access. */
  views: TView[];
}

/**
 * Buyside role definitions — the canonical source of truth.
 * Drives sidebar navigation, PermissionGuard checks, and RLS policy design.
 *
 * Any change to role permissions should be made HERE first,
 * then reflected in Supabase via a migration updating roles.permissions.
 */
export const BUYSIDE_ROLE_DEFINITIONS: Record<
  BuysideRole,
  RoleDefinition<BuysideRole, BuysidePermission, BuysideView>
> = {
  [BuysideRole.MASTER]: {
    role: BuysideRole.MASTER,
    orgType: OrgType.BUYSIDE,
    label: 'Master',
    description: 'Full org-level access. Manage users, roles, funds, and all operations.',
    permissions: [
      'fund:read', 'fund:write', 'fund:delete',
      'portfolio:read', 'portfolio:write',
      'order:read', 'order:write', 'order:approve',
      'compliance:read', 'compliance:write',
      'operations:read', 'operations:write',
      'reconciliation:read', 'reconciliation:write',
      'model_portfolio:read', 'model_portfolio:write',
      'user:read', 'user:write', 'user:delete',
      'role:read', 'role:write',
      'settings:read', 'settings:write',
      'analytics:read', 'report:export',
    ],
    views: [
      BuysideView.DASHBOARD,
      BuysideView.PORTFOLIO,
      BuysideView.TRADING,
      BuysideView.COMPLIANCE,
      BuysideView.OPERATIONS,
      BuysideView.ANALYTICS,
      BuysideView.SETTINGS,
      BuysideView.ADMIN,
    ],
  },

  [BuysideRole.COMPLIANCE]: {
    role: BuysideRole.COMPLIANCE,
    orgType: OrgType.BUYSIDE,
    label: 'Compliance',
    description: 'Monitor and enforce compliance rules. Can approve orders.',
    permissions: [
      'fund:read',
      'portfolio:read',
      'order:read', 'order:approve',
      'compliance:read', 'compliance:write',
      'operations:read',
      'reconciliation:read',
      'model_portfolio:read',
      'settings:read',
      'analytics:read', 'report:export',
    ],
    views: [
      BuysideView.DASHBOARD,
      BuysideView.PORTFOLIO,
      BuysideView.TRADING,
      BuysideView.COMPLIANCE,
      BuysideView.ANALYTICS,
      BuysideView.SETTINGS,
    ],
  },

  [BuysideRole.PORTFOLIO_MANAGER]: {
    role: BuysideRole.PORTFOLIO_MANAGER,
    orgType: OrgType.BUYSIDE,
    label: 'Portfolio Manager',
    description: 'Manage portfolios and funds. Place and manage orders.',
    permissions: [
      'fund:read', 'fund:write',
      'portfolio:read', 'portfolio:write',
      'order:read', 'order:write',
      'compliance:read',
      'operations:read',
      'model_portfolio:read', 'model_portfolio:write',
      'settings:read',
      'analytics:read', 'report:export',
    ],
    views: [
      BuysideView.DASHBOARD,
      BuysideView.PORTFOLIO,
      BuysideView.TRADING,
      BuysideView.COMPLIANCE,
      BuysideView.ANALYTICS,
      BuysideView.SETTINGS,
    ],
  },

  [BuysideRole.ANALYST]: {
    role: BuysideRole.ANALYST,
    orgType: OrgType.BUYSIDE,
    label: 'Analyst',
    description: 'Read-only access to investment data, portfolios, and reports.',
    permissions: [
      'fund:read',
      'portfolio:read',
      'order:read',
      'compliance:read',
      'operations:read',
      'reconciliation:read',
      'model_portfolio:read',
      'settings:read',
      'analytics:read',
    ],
    views: [
      BuysideView.DASHBOARD,
      BuysideView.PORTFOLIO,
      BuysideView.TRADING,
      BuysideView.ANALYTICS,
      BuysideView.SETTINGS,
    ],
  },

  [BuysideRole.OPERATIONS]: {
    role: BuysideRole.OPERATIONS,
    orgType: OrgType.BUYSIDE,
    label: 'Operations',
    description: 'Manage settlements, cash movements, and operational tasks.',
    permissions: [
      'fund:read',
      'portfolio:read',
      'order:read',
      'operations:read', 'operations:write',
      'reconciliation:read', 'reconciliation:write',
      'model_portfolio:read',
      'settings:read',
      'analytics:read',
    ],
    views: [
      BuysideView.DASHBOARD,
      BuysideView.PORTFOLIO,
      BuysideView.OPERATIONS,
      BuysideView.ANALYTICS,
      BuysideView.SETTINGS,
    ],
  },
};

// ═══════════════════════════════════════════════════════════════════════════════
// RUNTIME AUTH CONTEXT
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Resolved auth context for the current user.
 * Populated by useAuth() from the Supabase user_profiles + organizations + roles join.
 *
 * DB query:
 *   SELECT up.id, up.org_id, up.is_superadmin,
 *          o.org_type,
 *          r.slug        AS role_slug,
 *          r.permissions AS role_permissions
 *   FROM   user_profiles up
 *   JOIN   organizations o ON o.id = up.org_id
 *   LEFT   JOIN roles r    ON r.id = up.role_id
 *   WHERE  up.id = auth.uid()
 */
export interface AuthContext {
  userId: string;
  /** True for Tier 1 superadmin — bypasses all org/role checks. */
  isSuperadmin: boolean;
  /** Null only for a superadmin user who has no org assignment. */
  orgId: string | null;
  /** Determines available product interface and features. Null for unassigned superadmin. */
  orgType: OrgType | null;
  /** The user's role slug within their org. Null for superadmin without explicit role. */
  roleSlug: OrgRole | null;
  /** Resolved permission set. Superadmin always has all permissions (enforced at runtime). */
  permissions: Permission[];
}

// ═══════════════════════════════════════════════════════════════════════════════
// UTILITY FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════════

/** Resolve the full permission set for an org-role combination. */
export function resolvePermissions(orgType: OrgType, roleSlug: OrgRole): Permission[] {
  if (orgType === OrgType.BUYSIDE) {
    return BUYSIDE_ROLE_DEFINITIONS[roleSlug as BuysideRole]?.permissions ?? [];
  }
  // BROKER and BACK_OFFICE permission sets are TBD.
  return [];
}

/** Type guard — true if the context belongs to a Buyside user with a resolved role. */
export function isBuysideContext(
  ctx: AuthContext,
): ctx is AuthContext & { orgType: 'BUYSIDE'; roleSlug: BuysideRole } {
  return ctx.orgType === OrgType.BUYSIDE && ctx.roleSlug !== null;
}

/** Type guard — true if the context belongs to a Broker user with a resolved role. */
export function isBrokerContext(
  ctx: AuthContext,
): ctx is AuthContext & { orgType: 'BROKER'; roleSlug: BrokerRole } {
  return ctx.orgType === OrgType.BROKER && ctx.roleSlug !== null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// LEGACY ROLE MAPPING  (migration reference — not used at runtime)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Maps the old flat role strings (pre-three-tier) to new canonical values.
 * Used as a reference when migrating existing Supabase data.
 * NOT intended for runtime use — import from BuysideRole directly.
 *
 * Old roles removed in this model:
 *   'trader'  → merged into PORTFOLIO_MANAGER (traders place orders, same permission set)
 *   'viewer'  → merged into ANALYST (read-only subset)
 *   'admin'   → renamed to MASTER (org-level admin)
 *   'super_admin' → Tier 1 superadmin (is_superadmin flag, not a role slug)
 */
export const LEGACY_ROLE_MAP = {
  super_admin:        SUPERADMIN,
  admin:              BuysideRole.MASTER,
  portfolio_manager:  BuysideRole.PORTFOLIO_MANAGER,
  analyst:            BuysideRole.ANALYST,
  trader:             BuysideRole.PORTFOLIO_MANAGER,
  compliance_officer: BuysideRole.COMPLIANCE,
  operations:         BuysideRole.OPERATIONS,
  viewer:             BuysideRole.ANALYST,
} as const satisfies Record<string, SuperadminRole | BuysideRole>;
