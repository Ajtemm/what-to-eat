import type { Ingredient } from '@/types';

/** Lowercase, strip diacritics (č→c, ž→z, đ→dj...), collapse whitespace. */
export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/đ/g, 'dj')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Best rank over names and synonyms, in both languages. A name beats a synonym that matches equally well. */
function rankIngredient(ing: Ingredient, q: string): number | null {
  const byName = rank([ing.name.sr, ing.name.en].map(normalizeText), q);
  const bySynonym = rank([...ing.synonyms.sr, ...ing.synonyms.en].map(normalizeText), q);
  if (byName === null) return bySynonym === null ? null : bySynonym + 0.5;
  return bySynonym === null ? byName : Math.min(byName, bySynonym + 0.5);
}

/**
 * Rank: 0 = exact term, 1 = term starts with query, 2 = a word in a term starts with query,
 * 3 = substring anywhere. Lower is better; null = no match.
 */
function rank(terms: string[], q: string): number | null {
  let best: number | null = null;
  for (const t of terms) {
    let r: number | null = null;
    if (t === q) r = 0;
    else if (t.startsWith(q)) r = 1;
    else if (t.split(' ').some((w) => w.startsWith(q))) r = 2;
    else if (t.includes(q)) r = 3;
    if (r !== null && (best === null || r < best)) best = r;
  }
  return best;
}

export function searchIngredients(query: string, catalog: Ingredient[], limit = 30): Ingredient[] {
  const q = normalizeText(query);
  if (!q) return [];
  const hits: { ing: Ingredient; r: number; len: number }[] = [];
  for (const ing of catalog) {
    const r = rankIngredient(ing, q);
    if (r !== null) hits.push({ ing, r, len: ing.name.sr.length });
  }
  hits.sort((a, b) => a.r - b.r || a.len - b.len);
  return hits.slice(0, limit).map((h) => h.ing);
}

/**
 * Basics that are hidden because they count as always at home, but someone is looking for them:
 * "brašno" must not end in "no such ingredient".
 */
export function assumedMatches(query: string, catalog: Ingredient[]): Ingredient[] {
  const q = normalizeText(query);
  if (q.length < 2) return [];
  return catalog.filter((i) => i.isStaple && [i.name.sr, i.name.en].some((n) => normalizeText(n).startsWith(q))).slice(0, 3);
}

const AMOUNT = /\d+(?:[.,]\d+)?\s*(?:kg|gr?|dag|ml|dl|l|kom|x|%)?(?=\s|$)/g;

/** The ingredient someone means by "Limun", "2 limuna" or "mleko 1 l". Only whole names count, never a guess. */
export function findIngredient(text: string, catalog: Ingredient[]): Ingredient | undefined {
  const q = normalizeText(normalizeText(text).replace(AMOUNT, ' '));
  if (!q) return undefined;
  const same = (terms: string[]) => terms.some((x) => normalizeText(x) === q);
  return catalog.find((i) => same([i.name.sr, i.name.en])) ?? catalog.find((i) => same([...i.synonyms.sr, ...i.synonyms.en]));
}
