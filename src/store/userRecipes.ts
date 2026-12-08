import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { Recipe } from '@/types';
import { persistStorage, uid } from './storage';

export type UserRecipeInput = Omit<Recipe, 'id' | 'source' | 'createdAt' | 'updatedAt'>;

/** Recipes the user wrote themselves. Stored only on this phone. */
interface UserRecipesState {
  recipes: Recipe[];
  add: (input: UserRecipeInput) => string;
  update: (id: string, input: UserRecipeInput) => void;
  remove: (id: string) => void;
}

export const useUserRecipes = create<UserRecipesState>()(
  persist(
    (set) => ({
      recipes: [],
      add: (input) => {
        const now = new Date().toISOString();
        const id = `user-${uid()}`;
        set((s) => ({ recipes: [{ ...input, id, source: 'user', createdAt: now, updatedAt: now }, ...s.recipes] }));
        return id;
      },
      update: (id, input) =>
        set((s) => ({
          recipes: s.recipes.map((r) => (r.id === id ? { ...r, ...input, updatedAt: new Date().toISOString() } : r)),
        })),
      remove: (id) => set((s) => ({ recipes: s.recipes.filter((r) => r.id !== id) })),
    }),
    { name: 'user-recipes', storage: persistStorage },
  ),
);
