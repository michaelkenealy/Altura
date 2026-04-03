'use client';

import { useAuthStore } from '@/stores/authStore';
import { hasPermission } from '@/config/permissions';
import type { Permission } from '@/types/auth';

export function usePermissions() {
  const { userRole, isSuperadmin } = useAuthStore();

  function can(permission: Permission): boolean {
    // Tier 1: superadmin has every permission.
    if (isSuperadmin) return true;
    if (!userRole) return false;
    return hasPermission(userRole, permission);
  }

  function canAny(...permissions: Permission[]): boolean {
    return permissions.some((p) => can(p));
  }

  function canAll(...permissions: Permission[]): boolean {
    return permissions.every((p) => can(p));
  }

  return { can, canAny, canAll, role: userRole, isSuperadmin };
}
