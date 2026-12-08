import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { persistStorage } from './storage';

interface FavoritesState {
  /** Recipe ids, most recently added first. */
  ids: string[];
  toggle: (recipeId: string) => void;
}

export const useFavorites = create<FavoritesState>()(
  persist(
    (set) => ({
      ids: [],
      toggle: (id) =>
        set((s) => ({ ids: s.ids.includes(id) ? s.ids.filter((x) => x !== id) : [id, ...s.ids] })),
    }),
    { name: 'favorites', storage: persistStorage },
  ),
);

export const useIsFavorite = (recipeId: string) => useFavorites((s) => s.ids.includes(recipeId));
