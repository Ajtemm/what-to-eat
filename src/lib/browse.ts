import type { Recipe, RecipeCategory } from '@/types';

export const RECIPE_CATEGORIES: RecipeCategory[] = ['main', 'soup', 'salad', 'breakfast', 'side', 'snack', 'bread', 'dessert', 'drink'];

/** A row on Discover, and the page behind its "See all". */
export type Group = 'domestic' | RecipeCategory;

export const isGroup = (x: unknown): x is Group => x === 'domestic' || RECIPE_CATEGORIES.includes(x as RecipeCategory);

export const inGroup = (group: Group) => (r: Recipe) => (group === 'domestic' ? r.source === 'domace' : r.category === group);

/** A steady shuffle: the same all day, different tomorrow. */
function rank(id: string, day: number): number {
  let h = 2166136261 ^ day;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}

/**
 * Today's dishes for one row. Dishes in `used` (already higher on the page) come only when nothing else is left.
 * Adds what it picked to `used`.
 */
export function pickRow(list: Recipe[], day: number, count: number, used: Set<string>): Recipe[] {
  const order = [...list].sort((a, b) => rank(a.id, day) - rank(b.id, day));
  const picked = [...order.filter((r) => !used.has(r.id)), ...order.filter((r) => used.has(r.id))].slice(0, count);
  for (const r of picked) used.add(r.id);
  return picked;
}
