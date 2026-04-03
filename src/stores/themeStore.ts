import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ThemePreference } from "@/types/finance";

interface ThemeState {
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      theme: "default",
      setTheme: (theme) => set({ theme }),
    }),
    { name: "altura-theme" }
  )
);
