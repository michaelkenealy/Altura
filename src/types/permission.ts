/**
 * @deprecated Import directly from @/types/auth or @/config/permissions.
 * Kept only for backward compatibility — will be removed once all callsites are migrated.
 */
export type { Permission, BuysidePermission } from "@/types/auth";
export type { Role } from "@/config/permissions";
export { ROLE_PERMISSIONS, hasPermission } from "@/config/permissions";
