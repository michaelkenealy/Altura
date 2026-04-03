import { create } from 'zustand';
import type { User } from '@supabase/supabase-js';
import type { BuysideRole, OrgType } from '@/types/auth';
import type { UserProfile } from '@/types/user';

interface AuthState {
  user: User | null;
  userProfile: UserProfile | null;
  /** The user's role slug within their org. Null until profile is loaded. */
  userRole: BuysideRole | null;
  /** The org type this user belongs to. Null until profile is loaded. */
  orgType: OrgType | null;
  /** True for Tier 1 platform superadmin — bypasses all org/role checks. */
  isSuperadmin: boolean;
  isLoading: boolean;

  setUser: (user: User | null) => void;
  setUserProfile: (profile: UserProfile | null) => void;
  setUserRole: (role: BuysideRole | null) => void;
  setOrgType: (orgType: OrgType | null) => void;
  setIsSuperadmin: (isSuperadmin: boolean) => void;
  setIsLoading: (loading: boolean) => void;
  reset: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  userProfile: null,
  userRole: null,
  orgType: null,
  isSuperadmin: false,
  isLoading: true,

  setUser: (user) => set({ user }),
  setUserProfile: (userProfile) => set({ userProfile }),
  setUserRole: (userRole) => set({ userRole }),
  setOrgType: (orgType) => set({ orgType }),
  setIsSuperadmin: (isSuperadmin) => set({ isSuperadmin }),
  setIsLoading: (isLoading) => set({ isLoading }),
  reset: () => set({
    user: null,
    userProfile: null,
    userRole: null,
    orgType: null,
    isSuperadmin: false,
    isLoading: false,
  }),
}));
