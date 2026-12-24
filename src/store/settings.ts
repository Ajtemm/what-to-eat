import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { RecipeFilters } from '@/lib/matching';
import type { Lang } from '@/types';
import { persistStorage } from './storage';

export type ThemeMode = 'system' | 'light' | 'dark';

interface SettingsState {
  lang: Lang;
  theme: ThemeMode;
  /** Salt, pepper, oil, water are assumed to be at home. */
  assumeStaples: boolean;
  filters: RecipeFilters;
  /** How many ingredients a dish on Home may lack. null = any number. */
  maxMissing: number | null;
  setLang: (lang: Lang) => void;
  setTheme: (theme: ThemeMode) => void;
  setAssumeStaples: (v: boolean) => void;
  setFilters: (f: RecipeFilters) => void;
  resetFilters: () => void;
  setMaxMissing: (n: number | null) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      // Serbian by default; English can be chosen in Settings.
      lang: 'sr',
      theme: 'system',
      assumeStaples: true,
      filters: {},
      maxMissing: null,
      setLang: (lang) => set({ lang }),
      setTheme: (theme) => set({ theme }),
      setAssumeStaples: (assumeStaples) => set({ assumeStaples }),
      setFilters: (filters) => set({ filters }),
      resetFilters: () => set({ filters: {} }),
      setMaxMissing: (maxMissing) => set({ maxMissing }),
    }),
    { name: 'settings', storage: persistStorage },
  ),
);
