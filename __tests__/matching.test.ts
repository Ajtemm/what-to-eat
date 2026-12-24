import { applyFilters, matchRecipes } from '@/lib/matching';
import type { Recipe, RecipeIngredient, SubstitutionMap } from '@/types';

const ri = (ingredientId: string, optional = false): RecipeIngredient => ({
  ingredientId,
  amount: { sr: '1', en: '1' },
  optional,
});

const recipe = (id: string, ids: (string | RecipeIngredient)[], extra: Partial<Recipe> = {}): Recipe => ({
  id,
  source: 'domace',
  title: { sr: id, en: id },
  imageUrl: null,
  category: 'main',
  cuisine: 'serbian',
  timeMin: 30,
  difficulty: 2,
  servings: 4,
  tags: [],
  ingredients: ids.map((x) => (typeof x === 'string' ? ri(x) : x)),
  steps: { sr: ['a'], en: ['a'] },
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  ...extra,
});

const staples = new Set(['salt', 'black-pepper', 'water', 'vegetable-oil']);
const subs: SubstitutionMap = {
  'sour-cream': [{ substituteId: 'yogurt', note: { sr: 'jogurt', en: 'yogurt' } }],
  butter: [{ substituteId: 'vegetable-oil', note: { sr: 'ulje', en: 'oil' } }],
};

const kajgana = recipe('kajgana', ['egg', 'salt', 'vegetable-oil', ri('parsley', true)]);
const palacinke = recipe('palacinke', ['egg', 'flour', 'milk', 'salt'], { timeMin: 20 });
const gibanica = recipe('gibanica', ['egg', 'phyllo-dough', 'white-cheese', 'sour-cream', 'vegetable-oil']);
const pire = recipe('pire', ['potato', 'milk', 'butter', 'salt']);
const sarma = recipe('sarma', ['sauerkraut', 'minced-meat', 'rice', 'onion', 'bacon', 'paprika-powder']);
const all = [kajgana, palacinke, gibanica, pire, sarma];

const base = { staples, substitutions: subs, assumeStaples: true };

describe('matchRecipes', () => {
  it('returns recipes you can make right now, ignoring staples and optional items', () => {
    const r = matchRecipes(all, { ...base, pantry: ['egg'], maxMissing: 0 });
    expect(r.map((m) => m.recipe.id)).toEqual(['kajgana']);
    expect(r[0].canMakeNow).toBe(true);
    expect(r[0].toBuy).toEqual([]);
    expect(r[0].coverage).toBe(1);
  });

  it('has no limit with Infinity: everything that uses the pantry, fewest missing first', () => {
    const big = recipe('big', ['egg', 'a', 'b', 'c', 'd', 'e', 'f']);
    const r = matchRecipes([big, recipe('small', ['egg', 'a']), recipe('other', ['a', 'b'])], { ...base, pantry: ['egg'], maxMissing: Infinity });
    expect(r.map((m) => [m.recipe.id, m.toBuy.length])).toEqual([['small', 1], ['big', 6]]);
  });

  it('includes recipes missing up to maxMissing ingredients, listing what to buy', () => {
    const r = matchRecipes(all, { ...base, pantry: ['egg', 'flour'], maxMissing: 2 });
    const ids = r.map((m) => m.recipe.id);
    expect(ids).toEqual(['kajgana', 'palacinke']);
    expect(r[1].canMakeNow).toBe(false);
    expect(r[1].toBuy).toEqual(['milk']);
  });

  it('uses a substitute you have instead of a missing ingredient', () => {
    const r = matchRecipes(all, {
      ...base,
      pantry: ['egg', 'phyllo-dough', 'white-cheese', 'yogurt'],
      maxMissing: 0,
    });
    const g = r.find((m) => m.recipe.id === 'gibanica')!;
    expect(g).toBeDefined();
    expect(g.canMakeNow).toBe(true);
    expect(g.substituted).toEqual([
      { ingredientId: 'sour-cream', substituteId: 'yogurt', note: { sr: 'jogurt', en: 'yogurt' } },
    ]);
    expect(g.coverage).toBeLessThan(1);
  });

  it('a staple can act as substitute when staples are assumed', () => {
    const r = matchRecipes(all, { ...base, pantry: ['potato', 'milk'], maxMissing: 0 });
    const p = r.find((m) => m.recipe.id === 'pire')!;
    expect(p.canMakeNow).toBe(true);
    expect(p.substituted[0].substituteId).toBe('vegetable-oil');
  });

  it('treats staples as required when assumeStaples is false', () => {
    const r = matchRecipes(all, { ...base, assumeStaples: false, pantry: ['egg'], maxMissing: 0 });
    expect(r).toEqual([]);
    const r2 = matchRecipes(all, { ...base, assumeStaples: false, pantry: ['egg'], maxMissing: 2 });
    expect(r2.find((m) => m.recipe.id === 'kajgana')!.toBuy.sort()).toEqual(['salt', 'vegetable-oil']);
  });

  it('never returns recipes that use none of your ingredients', () => {
    expect(matchRecipes(all, { ...base, pantry: [], maxMissing: 2 })).toEqual([]);
    const r = matchRecipes([recipe('only-staples', ['salt', 'water'])], { ...base, pantry: ['egg'], maxMissing: 2 });
    expect(r).toEqual([]);
  });

  it('sorts: makeable first, then fewer to buy, then higher coverage, then faster', () => {
    const quick = recipe('quick', ['egg', 'milk'], { timeMin: 10 });
    const slow = recipe('slow', ['egg', 'milk'], { timeMin: 60 });
    const r = matchRecipes([slow, palacinke, quick], { ...base, pantry: ['egg', 'milk'], maxMissing: 2 });
    expect(r.map((m) => m.recipe.id)).toEqual(['quick', 'slow', 'palacinke']);
  });
});

describe('applyFilters', () => {
  const list = [
    recipe('a', ['egg'], { timeMin: 15, difficulty: 1, category: 'breakfast', tags: ['vegetarian', 'quick'] }),
    recipe('b', ['egg'], { timeMin: 60, difficulty: 3, category: 'main', tags: [] }),
    recipe('c', ['egg'], { timeMin: 30, difficulty: 2, category: 'dessert', tags: ['vegetarian', 'posno'], source: 'user' }),
  ];
  const ids = (f: Parameters<typeof applyFilters>[1]) => applyFilters(list, f).map((r) => r.id);

  it('returns everything with empty filters', () => expect(ids({})).toEqual(['a', 'b', 'c']));
  it('filters by max time', () => expect(ids({ maxTime: 30 })).toEqual(['a', 'c']));
  it('filters by difficulty', () => expect(ids({ difficulty: [1, 2] })).toEqual(['a', 'c']));
  it('filters by category', () => expect(ids({ categories: ['main'] })).toEqual(['b']));
  it('requires all selected tags', () => expect(ids({ tags: ['vegetarian', 'posno'] })).toEqual(['c']));
  it('filters by source', () => expect(ids({ sources: ['user'] })).toEqual(['c']));
});
