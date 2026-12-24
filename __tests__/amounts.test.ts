import seed from '../assets/seed/recipes.json';
import { scaleAmount } from '@/lib/amounts';

const sr = (a: string, f: number) => scaleAmount(a, f, 'sr');
const en = (a: string, f: number) => scaleAmount(a, f, 'en');

it.each([
  ['250 g', 2, '500 g'],
  ['1,5 kg', 0.5, '0,75 kg'],
  ['1 kašika', 2, '2 kašike'],
  ['1 kašika', 5, '5 kašika'],
  ['2 kašike', 0.25, '½ kašike'],
  ['1 ½ kašičica', 2, '3 kašičice'],
  ['1 1/2 kašike', 2, '3 kašike'],
  ['2 čena, sitno iseckana', 3, '6 čenova, sitno iseckanih'],
  ['1 velika', 2, '2 velike'],
  ['2 velika', 0.5, '1 veliki'],
  ['1 konzerva (400 g)', 2, '2 konzerve (400 g)'],
  ['350 g (2 fileta)', 2, '700 g (4 fileta)'],
  ['400 g + 50 g za fil', 0.5, '200 g + 25 g za fil'],
  ['1 kašika + 1 kašičica', 2, '2 kašike + 2 kašičice'],
  ['500 g (450 g na kockice + 50 g mlevene)', 2, '1000 g (900 g na kockice + 100 g mlevene)'],
  ['1–1,5 kašičica', 2, '2–3 kašičice'],
  ['sok od 1/2 limuna', 2, 'sok od 1 limuna'],
  ['pola veze', 4, '2 veze'],
  ['4', 1.5, '6'],
  ['4', 0.25, '1'],
])('sr %s x%s → %s', (a, f, expected) => expect(sr(a, f)).toBe(expected));

it.each([
  ['1 clove', 2, '2 cloves'],
  ['2 cloves, minced', 0.5, '1 clove, minced'],
  ['half a bunch', 2, '1 bunch'],
  ['1.5 tbsp, melted', 2, '3 tbsp, melted'],
  ['1 can (400 g)', 3, '3 cans (400 g)'],
  ['1/4 tsp', 0.5, '⅛ tsp'],
])('en %s x%s → %s', (a, f, expected) => expect(en(a, f)).toBe(expected));

it('leaves amounts without a number alone', () => {
  for (const a of ['po ukusu', 'prstohvat', 'za prženje', '']) expect(sr(a, 3)).toBe(a);
});

it('never produces broken text for any bundled recipe', () => {
  const bad: string[] = [];
  for (const r of seed as { ingredients: { amount: { sr: string; en: string } }[] }[])
    for (const i of r.ingredients)
      for (const f of [0.25, 0.5, 1.5, 2, 3])
        for (const l of ['sr', 'en'] as const) {
          const out = scaleAmount(i.amount[l], f, l);
          if (!out || /NaN|undefined|Infinity|\s{3,}/.test(out)) bad.push(`${i.amount[l]} x${f} → ${out}`);
        }
  expect(bad).toEqual([]);
});
