import recipes from '../assets/seed/recipes.json';
import { capitalize, splitTitle } from '../src/lib/text';

describe('splitTitle', () => {
  it('takes the explanation out of the name', () => {
    expect(splitTitle('Putin (pomfrit sa sirom i sosom)')).toEqual({ name: 'Putin', note: 'pomfrit sa sirom i sosom' });
    expect(splitTitle('Šakšuka – jaja u paradajz sosu')).toEqual({ name: 'Šakšuka', note: 'jaja u paradajz sosu' });
  });
  it('leaves other names whole', () => {
    expect(splitTitle('Sarma')).toEqual({ name: 'Sarma' });
    expect(splitTitle('Karbonader (norveške pljeskavice) sa karamelizovanim lukom').name).toContain('lukom');
  });
  it('never leaves an empty or half-open name in the real recipes', () => {
    for (const r of recipes as { title: { sr: string; en: string } }[]) {
      for (const title of [r.title.sr, r.title.en]) {
        const { name, note } = splitTitle(title);
        expect(name.length).toBeGreaterThan(1);
        for (const part of [name, note ?? '']) expect(part.split('(').length).toBe(part.split(')').length);
      }
    }
  });
});

it('capitalize keeps the rest as it is', () => {
  expect(capitalize('beli luk')).toBe('Beli luk');
  expect(capitalize('šargarepa')).toBe('Šargarepa');
  expect(capitalize('')).toBe('');
});
