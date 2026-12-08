import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { RecipeFilters } from '@/lib/matching';
import type { Lang } from '@/types';
import { persistStorage } from './storage';

interface SettingsState {
  lang: Lang;
  /** Salt, pepper, oil, water are assumed to be at home. */
  assumeStaples: boolean;
  /** Also show recipes missing 1–2 ingredients. */
  showMissing: boolean;
  filters: RecipeFilters;
  setLang: (lang: Lang) => void;
  setAssumeStaples: (v: boolean) => void;
  setShowMissing: (v: boolean) => void;
  setFilters: (f: RecipeFilters) => void;
  resetFilters: () => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      // Serbian by default; English can be chosen in Settings.
      lang: 'sr',
      assumeStaples: true,
      showMissing: true,
      filters: {},
      setLang: (lang) => set({ lang }),
      setAssumeStaples: (assumeStaples) => set({ assumeStaples }),
      setShowMissing: (showMissing) => set({ showMissing }),
      setFilters: (filters) => set({ filters }),
      resetFilters: () => set({ filters: {} }),
    }),
    { name: 'settings', storage: persistStorage },
  ),
);
