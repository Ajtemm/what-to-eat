import { normalizeText, searchIngredients } from '@/lib/normalize';
import type { Ingredient } from '@/types';

const ing = (id: string, sr: string, en: string, syn: { sr?: string[]; en?: string[] } = {}): Ingredient => ({
  id,
  name: { sr, en },
  synonyms: { sr: syn.sr ?? [], en: syn.en ?? [] },
  category: 'other',
  isStaple: false,
});

const catalog: Ingredient[] = [
  ing('egg', 'jaja', 'eggs', { sr: ['jaje'], en: ['egg'] }),
  ing('sour-cream', 'kisela pavlaka', 'sour cream', { sr: ['pavlaka'] }),
  ing('cabbage', 'kupus', 'cabbage'),
  ing('sauerkraut', 'kiseli kupus', 'sauerkraut'),
  ing('chili-pepper', 'ljuta paprika', 'chili pepper'),
  ing('bell-pepper', 'paprika', 'bell pepper'),
  ing('zucchini', 'tikvica', 'zucchini', { sr: ['tikvice'] }),
  ing('chicken', 'piletina', 'chicken', { sr: ['pile', 'pileće meso'] }),
];

describe('normalizeText', () => {
  it('lowercases, strips diacritics and trims', () => {
    expect(normalizeText('  Čokolada ŠEĆER žuto  ')).toBe('cokolada secer zuto');
  });
  it('maps đ to dj', () => {
    expect(normalizeText('Đuveč')).toBe('djuvec');
  });
  it('collapses whitespace', () => {
    expect(normalizeText('kisela   pavlaka')).toBe('kisela pavlaka');
  });
});

describe('searchIngredients', () => {
  it('finds by Serbian name without diacritics', () => {
    expect(searchIngredients('pilece', catalog).map((i) => i.id)).toEqual(['chicken']);
  });
  it('finds by synonym (singular form)', () => {
    expect(searchIngredients('jaje', catalog)[0].id).toBe('egg');
  });
  it('finds by English name regardless of UI language', () => {
    expect(searchIngredients('sour', catalog)[0].id).toBe('sour-cream');
  });
  it('ranks exact/prefix matches before substring matches', () => {
    const ids = searchIngredients('kupus', catalog).map((i) => i.id);
    expect(ids).toEqual(['cabbage', 'sauerkraut']);
    const p = searchIngredients('paprika', catalog).map((i) => i.id);
    expect(p[0]).toBe('bell-pepper');
    expect(p).toContain('chili-pepper');
  });
  it('puts a name before a synonym that matches equally well', () => {
    const items = [ing('jam', 'džem', 'jam', { sr: ['slatko'] }), ing('bacon', 'slanina', 'bacon')];
    expect(searchIngredients('sla', items).map((i) => i.id)).toEqual(['bacon', 'jam']);
  });
  it('returns empty for blank query', () => {
    expect(searchIngredients('  ', catalog)).toEqual([]);
  });
});
