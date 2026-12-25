import { inGroup, isGroup, pickRow } from '../src/lib/browse';
import type { Recipe } from '../src/types';

const make = (id: string, category = 'main', source = 'mealdb') => ({ id, category, source }) as Recipe;
const many = Array.from({ length: 30 }, (_, i) => make(`r${i}`));
const ids = (list: Recipe[]) => list.map((r) => r.id);

describe('pickRow', () => {
  it('stays the same all day and changes the next day', () => {
    expect(ids(pickRow(many, 5, 10, new Set()))).toEqual(ids(pickRow([...many].reverse(), 5, 10, new Set())));
    expect(ids(pickRow(many, 5, 10, new Set()))).not.toEqual(ids(pickRow(many, 6, 10, new Set())));
  });
  it('does not repeat dishes from rows above while there are others', () => {
    const used = new Set<string>();
    const all = [...ids(pickRow(many, 5, 10, used)), ...ids(pickRow(many, 5, 10, used))];
    expect(new Set(all).size).toBe(20);
  });
  it('fills a short row with repeated dishes instead of leaving it empty', () => {
    const three = many.slice(0, 3);
    expect(pickRow(three, 1, 10, new Set(ids(three)))).toHaveLength(3);
  });
});

it('groups', () => {
  expect(isGroup('soup') && isGroup('domestic')).toBe(true);
  expect(isGroup('nope') || isGroup(undefined)).toBe(false);
  expect([make('a', 'soup', 'domace'), make('b', 'soup')].filter(inGroup('domestic')).map((r) => r.id)).toEqual(['a']);
});
