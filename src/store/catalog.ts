import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import seedIngredients from '@/assets/seed/ingredients.json';
import seedRecipes from '@/assets/seed/recipes.json';
import seedSubstitutions from '@/assets/seed/substitutions.json';
import { keepSame } from '@/lib/keep-same';
import { fetchRemote, isSyncConfigured } from '@/lib/sync';
import type { Ingredient, Recipe, SubstitutionMap } from '@/types';
import { persistStorage } from './storage';
import { useUserRecipes } from './userRecipes';

const SEED_RECIPES = seedRecipes as unknown as Recipe[];
const SEED_INGREDIENTS = seedIngredients as unknown as Ingredient[];
const SEED_SUBS = seedSubstitutions as unknown as SubstitutionMap;
const SEED_VERSIONS: Record<string, string> = Object.fromEntries(SEED_RECIPES.map((r) => [r.id, r.updatedAt]));

/** An app update can bundle a newer copy of a recipe than the one downloaded earlier: the newer one wins. */
const isCurrent = (r: Recipe) => !(SEED_VERSIONS[r.id] > r.updatedAt);

/**
 * Recipes bundled with the app (assets/seed) + recipes synced from Supabase.
 * Only the synced *differences* are persisted, so storage stays small.
 */
interface CatalogState {
  remoteRecipes: Record<string, Recipe>;
  remoteIngredients: Ingredient[] | null;
  remoteSubstitutions: SubstitutionMap | null;
  lastSync: string | null;
  syncing: boolean;
  syncError: string | null;
  /** Returns the number of new/updated recipes. */
  sync: () => Promise<number>;
}

export const useCatalogStore = create<CatalogState>()(
  persist(
    (set, get) => ({
      remoteRecipes: {},
      remoteIngredients: null,
      remoteSubstitutions: null,
      lastSync: null,
      syncing: false,
      syncError: null,
      sync: async () => {
        if (!isSyncConfigured() || get().syncing) return 0;
        set({ syncing: true, syncError: null });
        try {
          const local: Record<string, string> = { ...SEED_VERSIONS };
          for (const r of Object.values(get().remoteRecipes)) if (isCurrent(r)) local[r.id] = r.updatedAt;
          const res = await fetchRemote(local);
          // Keep only downloaded recipes that still exist on the server, then add new/updated ones.
          const onServer = new Set(res.remoteIds);
          const remoteRecipes: Record<string, Recipe> = {};
          for (const r of Object.values(get().remoteRecipes)) if (onServer.has(r.id)) remoteRecipes[r.id] = r;
          for (const r of res.recipes) remoteRecipes[r.id] = r;
          // Most syncs bring nothing new. Keeping the old objects then spares every screen a redraw.
          const old = get();
          set({
            remoteRecipes: keepSame(old.remoteRecipes, remoteRecipes),
            remoteIngredients: res.ingredients.length ? keepSame(old.remoteIngredients, res.ingredients) : old.remoteIngredients,
            remoteSubstitutions: Object.keys(res.substitutions).length
              ? keepSame(old.remoteSubstitutions, res.substitutions)
              : old.remoteSubstitutions,
            lastSync: new Date().toISOString(),
            syncing: false,
          });
          return res.recipes.length;
        } catch (e) {
          set({ syncing: false, syncError: e instanceof Error ? e.message : String(e) });
          return 0;
        }
      },
    }),
    {
      name: 'catalog',
      storage: persistStorage,
      partialize: (s) => ({
        remoteRecipes: s.remoteRecipes,
        remoteIngredients: s.remoteIngredients,
        remoteSubstitutions: s.remoteSubstitutions,
        lastSync: s.lastSync,
      }),
    },
  ),
);

export interface Catalog {
  /** All recipes: bundled + synced + user's own. */
  recipes: Recipe[];
  recipeById: Map<string, Recipe>;
  ingredients: Ingredient[];
  ingredientById: Map<string, Ingredient>;
  substitutions: SubstitutionMap;
  staples: Set<string>;
}

// Memoize on input identity so every screen shares one merged catalog object.
let memoKey: unknown[] = [];
let memo: Catalog | null = null;

function buildCatalog(
  remoteRecipes: Record<string, Recipe>,
  remoteIngredients: Ingredient[] | null,
  remoteSubs: SubstitutionMap | null,
  userRecipes: Recipe[],
): Catalog {
  const key = [remoteRecipes, remoteIngredients, remoteSubs, userRecipes];
  if (memo && key.every((k, i) => k === memoKey[i])) return memo;

  const recipeById = new Map<string, Recipe>();
  for (const r of SEED_RECIPES) recipeById.set(r.id, r);
  for (const r of Object.values(remoteRecipes)) if (isCurrent(r)) recipeById.set(r.id, r);
  for (const r of userRecipes) recipeById.set(r.id, r);

  const ingredientById = new Map<string, Ingredient>();
  for (const i of SEED_INGREDIENTS) ingredientById.set(i.id, i);
  for (const i of remoteIngredients ?? []) ingredientById.set(i.id, i);
  const ingredients = [...ingredientById.values()];

  memo = {
    recipes: [...recipeById.values()],
    recipeById,
    ingredients,
    ingredientById,
    substitutions: { ...SEED_SUBS, ...(remoteSubs ?? {}) },
    staples: new Set(ingredients.filter((i) => i.isStaple).map((i) => i.id)),
  };
  memoKey = key;
  return memo;
}

/** The merged catalog used by every screen. */
export function useCatalog(): Catalog {
  const remoteRecipes = useCatalogStore((s) => s.remoteRecipes);
  const remoteIngredients = useCatalogStore((s) => s.remoteIngredients);
  const remoteSubs = useCatalogStore((s) => s.remoteSubstitutions);
  const userRecipes = useUserRecipes((s) => s.recipes);
  return buildCatalog(remoteRecipes, remoteIngredients, remoteSubs, userRecipes);
}
