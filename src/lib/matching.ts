import type { Localized, Recipe, RecipeCategory, RecipeSource, RecipeTag, SubstitutionMap } from '@/types';

export interface MatchOptions {
  /** Ingredient ids the user has. */
  pantry: Iterable<string>;
  /** Ids of staple ingredients (salt, pepper, oil, water). */
  staples: Set<string>;
  substitutions: SubstitutionMap;
  /** When true, staples count as always available. */
  assumeStaples: boolean;
  /** Max number of ingredients that may be missing (without a substitute). 0 = only makeable recipes. */
  maxMissing: number;
}

export interface SubstitutedItem {
  ingredientId: string;
  substituteId: string;
  note: Localized;
}

export interface MatchResult {
  recipe: Recipe;
  /** Required ingredients you have. */
  have: string[];
  /** Missing ingredients covered by a substitute you have. */
  substituted: SubstitutedItem[];
  /** Missing ingredients with no substitute: need to buy. */
  toBuy: string[];
  /** 0..1 — substitutes count as 0.75 of an ingredient. */
  coverage: number;
  canMakeNow: boolean;
}

const SUBSTITUTE_WEIGHT = 0.75;

export function matchRecipe(recipe: Recipe, opts: MatchOptions, pantrySet?: Set<string>): MatchResult | null {
  const pantry = pantrySet ?? new Set(opts.pantry);
  const available = (id: string) => pantry.has(id) || (opts.assumeStaples && opts.staples.has(id));

  const required = recipe.ingredients.filter(
    (i) => !i.optional && !(opts.assumeStaples && opts.staples.has(i.ingredientId)),
  );
  const have: string[] = [];
  const substituted: SubstitutedItem[] = [];
  const toBuy: string[] = [];

  for (const { ingredientId } of required) {
    if (pantry.has(ingredientId)) {
      have.push(ingredientId);
      continue;
    }
    const sub = opts.substitutions[ingredientId]?.find((s) => available(s.substituteId));
    if (sub) substituted.push({ ingredientId, substituteId: sub.substituteId, note: sub.note });
    else toBuy.push(ingredientId);
  }

  // A recipe only shows up if it actually uses something from the user's pantry.
  const usesPantry = recipe.ingredients.some((i) => pantry.has(i.ingredientId));
  if (!usesPantry || have.length === 0) return null;
  if (toBuy.length > opts.maxMissing) return null;

  const coverage = required.length === 0 ? 1 : (have.length + substituted.length * SUBSTITUTE_WEIGHT) / required.length;
  return { recipe, have, substituted, toBuy, coverage, canMakeNow: toBuy.length === 0 };
}

export function matchRecipes(recipes: Recipe[], opts: MatchOptions): MatchResult[] {
  const pantrySet = new Set(opts.pantry);
  const results: MatchResult[] = [];
  for (const r of recipes) {
    const m = matchRecipe(r, opts, pantrySet);
    if (m) results.push(m);
  }
  return results.sort(
    (a, b) =>
      Number(b.canMakeNow) - Number(a.canMakeNow) ||
      a.toBuy.length - b.toBuy.length ||
      b.coverage - a.coverage ||
      a.recipe.timeMin - b.recipe.timeMin,
  );
}

export interface RecipeFilters {
  maxTime?: number;
  difficulty?: number[];
  categories?: RecipeCategory[];
  /** Recipe must have all of these. */
  tags?: RecipeTag[];
  sources?: RecipeSource[];
}

export function applyFilters(recipes: Recipe[], f: RecipeFilters): Recipe[] {
  return recipes.filter(
    (r) =>
      (f.maxTime === undefined || r.timeMin <= f.maxTime) &&
      (!f.difficulty?.length || f.difficulty.includes(r.difficulty)) &&
      (!f.categories?.length || f.categories.includes(r.category)) &&
      (!f.tags?.length || f.tags.every((t) => r.tags.includes(t))) &&
      (!f.sources?.length || f.sources.includes(r.source)),
  );
}

export function countActiveFilters(f: RecipeFilters): number {
  return (
    (f.maxTime !== undefined ? 1 : 0) +
    (f.difficulty?.length ? 1 : 0) +
    (f.categories?.length ? 1 : 0) +
    (f.tags?.length ?? 0) +
    (f.sources?.length ? 1 : 0)
  );
}
