import { assumedMatches, findIngredient } from '../src/lib/normalize';
import type { Ingredient } from '../src/types';

const ing = (id: string, sr: string, en: string, synonyms: string[] = [], isStaple = false) =>
  ({ id, name: { sr, en }, synonyms: { sr: synonyms, en: [] }, category: 'other', isStaple }) as Ingredient;
const catalog = [
  ing('lemon', 'limun', 'lemon', ['limuna']),
  ing('milk', 'mleko', 'milk'),
  ing('coconut-milk', 'kokosovo mleko', 'coconut milk'),
  ing('flour', 'brašno', 'flour', ['belo brašno'], true),
  ing('salt', 'so', 'salt', [], true),
];

describe('findIngredient', () => {
  it.each([
    ['Limun', 'lemon'],
    ['2 limuna', 'lemon'],
    ['mleko 1 l', 'milk'],
    ['500g brasno', 'flour'],
    ['Milk', 'milk'],
  ])('%s → %s', (text, id) => expect(findIngredient(text, catalog)?.id).toBe(id));
  it.each(['mle', 'kese za đubre', '2 kg', ''])('does not guess: "%s"', (text) => expect(findIngredient(text, catalog)).toBeUndefined());
});

describe('assumedMatches', () => {
  it('finds only basics', () => {
    expect(assumedMatches('brasn', catalog).map((i) => i.id)).toEqual(['flour']);
    expect(assumedMatches('so', catalog).map((i) => i.id)).toEqual(['salt']);
    expect(assumedMatches('mleko', catalog)).toEqual([]);
  });
  it('waits for a second letter', () => expect(assumedMatches('b', catalog)).toEqual([]));
});
