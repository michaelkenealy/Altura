// @ts-nocheck
"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useAuthStore } from "@/stores/authStore";
import { BuysideRole, OrgType } from "@/types/auth";
import type { UserProfile } from "@/types/user";

export function useAuth() {
  const {
    user,
    userProfile,
    userRole,
    isLoading,
    setUser,
    setUserProfile,
    setUserRole,
    setOrgType,
    setIsSuperadmin,
    setIsLoading,
    reset,
  } = useAuthStore();
  const supabase = createClient();
  const router = useRouter();

  useEffect(() => {
    // Get initial session
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (user) {
        setUser(user);
        await fetchUserProfile(user.id);
      } else {
        setIsLoading(false);
      }
    });

    // Subscribe to auth state changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        setUser(session.user);
        await fetchUserProfile(session.user.id);
      } else {
        reset();
      }

      if (event === "SIGNED_OUT") {
        router.push("/login");
      }
    });

    return () => subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
    try {
      const { data: profile } = await supabase
        .from("user_profiles")
        .select(
          `
          *,
          organizations (
            org_type
          ),
          roles (
            slug,
            permissions
          )
        `
        )
        .eq("id", userId)
        .single();

      if (profile) {
        const raw = profile as any;
        // Role slug from the DB — maps directly to BuysideRole values.
        const roleSlug = raw.roles?.slug as BuysideRole | undefined;
        // Superadmin flag from user_profiles.is_superadmin
        const isSuperadmin = raw.is_superadmin === true;
        // Org type from the joined organizations row
        const orgType = raw.organizations?.org_type as OrgType | undefined;

        const userProfile: UserProfile = {
          id: profile.id,
          email: raw.email ?? "",
          full_name: raw.full_name ?? "",
          role: roleSlug ?? BuysideRole.ANALYST,
          fund_access: raw.fund_access ?? [],
          is_active: raw.is_active ?? true,
          last_login: raw.last_login ?? null,
          created_at: raw.created_at ?? "",
          updated_at: raw.updated_at ?? "",
          avatar_url: raw.avatar_url ?? undefined,
          phone: raw.phone ?? undefined,
          department: raw.department ?? undefined,
          title: raw.title ?? undefined,
          org_id: raw.org_id ?? undefined,
          org_type: orgType,
          is_superadmin: isSuperadmin,
        };

        setUserProfile(userProfile);
        setIsSuperadmin(isSuperadmin);
        if (orgType) setOrgType(orgType);
        if (roleSlug) setUserRole(roleSlug);
      }

      setIsLoading(false);
      return profile as unknown as UserProfile;
    } catch {
      setIsLoading(false);
      return null;
    }
  }

  async function signIn(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { data, error };
  }

  async function signOut() {
    await supabase.auth.signOut();
    reset();
    router.push("/login");
  }

  return {
    user,
    userProfile,
    userRole,
    isLoading,
    signIn,
    signOut,
  };
}
