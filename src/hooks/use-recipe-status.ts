import { useMemo } from 'react';

import { matchRecipe } from '@/lib/matching';
import { useCatalog } from '@/store/catalog';
import { usePantry } from '@/store/pantry';
import { useSettings } from '@/store/settings';
import type { Recipe } from '@/types';

/** What of this recipe is in the fridge, what can be swapped and what has to be bought. */
export function useRecipeStatus(recipe: Recipe) {
  const { staples, substitutions } = useCatalog();
  const pantry = usePantry((s) => s.ids);
  const assumeStaples = useSettings((s) => s.assumeStaples);
  return useMemo(() => {
    const have = new Set(pantry);
    const match = matchRecipe(recipe, { pantry, staples, substitutions, assumeStaples, maxMissing: Infinity }, have);
    // matchRecipe returns null when nothing from the fridge is used: then everything required is missing.
    const toBuy = [
      ...new Set(
        match?.toBuy ??
          recipe.ingredients
            .filter((i) => !i.optional && !have.has(i.ingredientId) && !(assumeStaples && staples.has(i.ingredientId)))
            .map((i) => i.ingredientId),
      ),
    ];
    return {
      toBuy,
      missing: new Set(toBuy),
      substitutes: new Map(match?.substituted.map((s) => [s.ingredientId, s]) ?? []),
      /** Ingredients of this recipe that are listed in the fridge. */
      fromFridge: [...new Set(recipe.ingredients.map((i) => i.ingredientId))].filter((id) => have.has(id)),
    };
  }, [recipe, pantry, staples, substitutions, assumeStaples]);
}
