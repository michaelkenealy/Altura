import type { BuysideRole, OrgType, OrgRole } from '@/types/auth';

export interface User {
  id: string;
  email: string;
  full_name: string;
  /** The user's role slug within their org. See BuysideRole in @/types/auth. */
  role: OrgRole;
  fund_access: string[];
  is_active: boolean;
  last_login: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserProfile extends User {
  avatar_url?: string;
  phone?: string;
  department?: string;
  title?: string;
  org_id?: string;
  org_type?: OrgType;
  is_superadmin?: boolean;
}

// Re-export for convenience — components that imported Role from user.ts
export type { BuysideRole, OrgRole };
