import type { Recipe, RecipeCategory } from '@/types';
import type { Meal } from './day';
import type { MatchResult } from './matching';

const FITS: Record<Meal, RecipeCategory[]> = {
  breakfast: ['breakfast'],
  lunch: ['main', 'soup', 'salad'],
  dinner: ['main', 'soup', 'salad'],
};
const MEALS: RecipeCategory[] = ['main', 'soup', 'salad', 'breakfast'];

/** Only the best matches take turns, so the first photo is never a stretch. */
const POOL = 10;

/**
 * Dishes for the big photo on Home, from two best-first lists: what can be cooked now, then what lacks
 * something small. In each, dishes that suit the meal come first and take turns by day, then other real meals.
 * Desserts, drinks and dishes without a photo wait in the list below.
 */
export function suggest(now: MatchResult[], almost: MatchResult[], meal: Meal, day: number, count: number): MatchResult[] {
  const pick = (list: MatchResult[]) => {
    const photos = list.filter((m) => m.recipe.imageUrl);
    const fits = photos.filter((m) => FITS[meal].includes(m.recipe.category)).slice(0, POOL);
    const start = fits.length ? day % fits.length : 0;
    const others = photos.filter((m) => MEALS.includes(m.recipe.category) && !FITS[meal].includes(m.recipe.category));
    return [...fits.slice(start), ...fits.slice(0, start), ...others];
  };
  const picked = [...pick(now), ...pick(almost)];
  return (picked.length ? picked : [...now, ...almost]).slice(0, count);
}

/** Ideas for someone with an empty fridge, where matching finds nothing: the simplest dishes for the meal. */
export function suggestIdeas(recipes: Recipe[], meal: Meal, day: number, count: number): MatchResult[] {
  const simplest = [...recipes].sort((a, b) => a.difficulty - b.difficulty || a.ingredients.length - b.ingredients.length || a.timeMin - b.timeMin);
  const list = simplest.map((recipe) => ({ recipe, have: [], substituted: [], toBuy: [], coverage: 0, canMakeNow: false }));
  return suggest(list, [], meal, day, count);
}
