import type { Ingredient, Recipe } from '@/types';
import { normalizeText } from './normalize';

export interface RecipeIndexEntry {
  recipe: Recipe;
  title: string;
  ingredients: string;
}

const words = (list: string[]) => ` ${normalizeText(list.join(' ')).replace(/[^\p{L}\p{N}]+/gu, ' ')} `;

/** Titles and ingredient names in both languages, ready for searching. */
export function buildRecipeIndex(recipes: Recipe[], ingredientById: Map<string, Ingredient>): RecipeIndexEntry[] {
  return recipes.map((recipe) => ({
    recipe,
    title: words([recipe.title.sr, recipe.title.en]),
    ingredients: words(
      recipe.ingredients.flatMap(({ ingredientId }) => {
        const name = ingredientById.get(ingredientId)?.name;
        return name ? [name.sr, name.en] : [];
      }),
    ),
  }));
}

/** Shorter words ("so", "ul") begin too many ingredient names to be useful. */
const MIN_INGREDIENT = 3;

/**
 * Dishes for what was typed, best first: the title starts with it, a word in the title does, it stands anywhere in
 * the title, then dishes made with that ingredient. Several words must all be found, in any order.
 */
export function searchRecipes(query: string, index: RecipeIndexEntry[], compare: (a: Recipe, b: Recipe) => number): Recipe[] {
  const q = words([query]).trim();
  if (!q) return [];
  const parts = q.split(' ');
  const hits: { recipe: Recipe; rank: number }[] = [];
  for (const { recipe, title, ingredients } of index) {
    let rank: number;
    if (title.startsWith(` ${q}`)) rank = 0;
    else if (title.includes(` ${q}`)) rank = 1;
    else if (parts.every((p) => title.includes(p))) rank = 2;
    else if (parts.every((p) => title.includes(` ${p}`) || (p.length >= MIN_INGREDIENT && ingredients.includes(` ${p}`)))) rank = 3;
    else continue;
    hits.push({ recipe, rank });
  }
  return hits.sort((a, b) => a.rank - b.rank || compare(a.recipe, b.recipe)).map((h) => h.recipe);
}
