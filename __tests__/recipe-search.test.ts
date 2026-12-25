import { buildRecipeIndex, searchRecipes } from '../src/lib/recipe-search';
import type { Ingredient, Recipe } from '../src/types';

const ingredients = new Map(
  [
    ['chicken', 'piletina', 'chicken'],
    ['bean', 'pasulj', 'beans'],
    ['salt', 'so', 'salt'],
  ].map(([id, sr, en]) => [id, { id, name: { sr, en } } as Ingredient]),
);
const make = (id: string, sr: string, en: string, ids: string[] = []) =>
  ({ id, title: { sr, en }, ingredients: ids.map((ingredientId) => ({ ingredientId })) }) as Recipe;
const index = buildRecipeIndex(
  [
    make('paprikas', 'Paprikaš', 'Paprikash', ['chicken', 'salt']),
    make('baked', 'Pečena piletina', 'Roast chicken', ['chicken']),
    make('marengo', 'Piletina Marengo', 'Chicken Marengo', ['chicken']),
    make('soup', 'Čorba (gusta)', 'Thick soup', ['bean', 'salt']),
  ],
  ingredients,
);
const search = (q: string) => searchRecipes(q, index, (a, b) => (a.id < b.id ? -1 : 1)).map((r) => r.id);

describe('searchRecipes', () => {
  it('puts titles before dishes that only contain the ingredient', () => {
    expect(search('piletina')).toEqual(['marengo', 'baked', 'paprikas']);
  });
  it('ignores diacritics, brackets and word order', () => {
    expect(search('gusta corba')).toEqual(['soup']);
    expect(search('marengo piletina')).toEqual(['marengo']);
  });
  it('combines a title and an ingredient', () => expect(search('corba pasulj')).toEqual(['soup']));
  it('does not search ingredients for two letters', () => expect(search('so')).toEqual(['soup']));
  it('finds nothing for an empty or unknown word', () => {
    expect(search('  ')).toEqual([]);
    expect(search('xyz')).toEqual([]);
  });
});
