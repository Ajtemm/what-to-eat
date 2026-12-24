import { mealAt } from '@/lib/day';
import type { MatchResult } from '@/lib/matching';
import { suggest, suggestIdeas } from '@/lib/suggestions';
import type { Recipe, RecipeCategory } from '@/types';

const m = (id: string, category: RecipeCategory, imageUrl: string | null = 'x') => ({ recipe: { id, category, imageUrl } }) as unknown as MatchResult;
const ids = (l: MatchResult[]) => l.map((x) => x.recipe.id);

it('knows which meal is next', () => {
  const at = (h: number) => mealAt(new Date(2026, 0, 1, h));
  expect([5, 9, 10, 15, 16, 22, 1].map(at)).toEqual(['breakfast', 'breakfast', 'lunch', 'lunch', 'dinner', 'dinner', 'dinner']);
});

describe('suggest', () => {
  const list = [m('cake', 'dessert'), m('eggs', 'breakfast'), m('stew', 'main'), m('soup', 'soup'), m('nophoto', 'main', null), m('oats', 'breakfast'), m('pie', 'main')];
  it('puts dishes for that meal first and fills up with other meals', () => {
    expect(ids(suggest(list, [], 'breakfast', 0, 4))).toEqual(['eggs', 'oats', 'stew', 'soup']);
    expect(ids(suggest(list, [], 'lunch', 0, 3))).toEqual(['stew', 'soup', 'pie']);
  });
  it('starts with another dish the next day', () => {
    expect(ids(suggest(list, [], 'lunch', 1, 3))).toEqual(['soup', 'pie', 'stew']);
  });
  it('never suggests desserts or dishes without a photo while there are real meals', () => {
    expect(ids(suggest(list, [], 'dinner', 3, 9))).not.toEqual(expect.arrayContaining(['cake']));
    expect(ids(suggest(list, [], 'dinner', 3, 9))).not.toContain('nophoto');
  });
  it('falls back to whatever there is', () => {
    expect(ids(suggest([m('cake', 'dessert')], [], 'lunch', 5, 3))).toEqual(['cake']);
    expect(suggest([], [], 'lunch', 5, 3)).toEqual([]);
  });
  it('fills up with dishes that lack something small, after the ones that can be cooked now', () => {
    expect(ids(suggest([m('eggs', 'breakfast'), m('cake', 'dessert')], [m('pie', 'main'), m('jam', 'dessert')], 'dinner', 0, 5))).toEqual(['eggs', 'pie']);
  });
});

it('has ideas for an empty fridge, simplest first', () => {
  const r = (id: string, category: RecipeCategory, n: number, timeMin = 10, difficulty = 1) => ({ id, category, imageUrl: 'x', timeMin, difficulty, ingredients: Array(n).fill({}) }) as unknown as Recipe;
  const list = [r('asado', 'main', 1, 180, 3), r('feast', 'main', 12), r('slow', 'main', 3, 90), r('cake', 'dessert', 2), r('quick', 'soup', 3, 15)];
  expect(ids(suggestIdeas(list, 'dinner', 0, 5))).toEqual(['quick', 'slow', 'feast', 'asado']);
});
