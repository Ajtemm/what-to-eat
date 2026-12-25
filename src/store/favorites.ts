import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { putBack, takeOut } from '@/lib/removed';
import { persistStorage } from './storage';

interface FavoritesState {
  /** Recipe ids, most recently added first. */
  ids: string[];
  toggle: (recipeId: string) => void;
  /** Takes a dish off the list. Returns the undo, which puts it back in the same place. */
  remove: (recipeId: string) => () => void;
}

export const useFavorites = create<FavoritesState>()(
  persist(
    (set, get) => ({
      ids: [],
      toggle: (id) =>
        set((s) => ({ ids: s.ids.includes(id) ? s.ids.filter((x) => x !== id) : [id, ...s.ids] })),
      remove: (id) => {
        const { rest, removed } = takeOut(get().ids, (x) => x === id);
        set({ ids: rest });
        return () => set((s) => ({ ids: putBack(s.ids, removed) }));
      },
    }),
    { name: 'favorites', storage: persistStorage },
  ),
);

export const useIsFavorite = (recipeId: string) => useFavorites((s) => s.ids.includes(recipeId));
