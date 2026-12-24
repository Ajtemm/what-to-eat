import type { Lang } from '@/types';

/**
 * Scales a human-written ingredient amount ("1 ½ kašičica", "400 g + 50 g za fil", "2 čena, iseckana")
 * by a factor, keeping the wording and fixing plural forms of the common kitchen words.
 * Text without a usable number ("po ukusu", "prstohvat") is returned unchanged.
 */

const GLYPHS: Record<string, number> = {
  '½': 1 / 2, '¼': 1 / 4, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8,
};
const G = '[½¼¾⅓⅔⅛⅜⅝⅞]';
const NUM = `(?:\\d+\\s*${G}|${G}|\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d+(?:[.,]\\d+)?)`;
// Optional lead-in ("oko", "sok od", "zest and juice of"), a number or a range, then the rest.
const LEAD = '(?:oko |cca |about |~ ?)?|(?:[a-zčćžšđ ]*\\bod |[a-z ]*\\bof )';
const SEGMENT = new RegExp(`^(\\s*(?:${LEAD}))(${NUM})(?:(\\s*[–-]\\s*)(${NUM}))?(?!\\d)(.*)$`, 'is');

const WEIGHT_OR_VOLUME = /^\s*(g|dkg|kg|ml|dl|cl|l)\b/i;

function parseNumber(s: string): number {
  const text = s.trim();
  const glyph = text.match(new RegExp(`^(\\d+)?\\s*(${G})$`));
  if (glyph) return Number(glyph[1] ?? 0) + GLYPHS[glyph[2]];
  const fraction = text.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
  if (fraction) return Number(fraction[1] ?? 0) + Number(fraction[2]) / Number(fraction[3]);
  return Number(text.replace(',', '.'));
}

const FRACTIONS: [number, string][] = [
  [0, ''], [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔'], [3 / 4, '¾'], [1, ''],
];

/** Rounds to something you can actually measure; returns the rounded value together with its text. */
function format(value: number, unit: string | undefined, lang: Lang): { value: number; text: string } {
  const decimal = (n: number) => String(n).replace('.', lang === 'sr' ? ',' : '.');
  if (unit === 'g' || unit === 'ml') {
    const v = value >= 100 ? Math.round(value / 5) * 5 : Math.max(1, Math.round(value));
    return { value: v, text: String(v) };
  }
  if (unit) {
    const v = Math.max(0.05, Math.round(value * 20) / 20);
    return { value: v, text: decimal(v) };
  }
  let whole = Math.floor(value);
  const rest = value - whole;
  // Eighths only make sense for tiny amounts, not for "3 ⅛".
  const options = whole > 0 ? FRACTIONS.filter(([f]) => f !== 1 / 8) : FRACTIONS.slice(1);
  const [f, glyph] = options.reduce((a, b) => (Math.abs(b[0] - rest) < Math.abs(a[0] - rest) ? b : a));
  if (f === 1) whole += 1;
  const part = f === 1 ? 0 : f;
  return { value: whole + part, text: [whole || '', glyph].filter(Boolean).join(' ') };
}

type Form = 0 | 1 | 2;

/** Serbian: 1 kašika, 2 kašike (also ½ kašike), 5 kašika. */
function srForm(n: number): Form {
  if (!Number.isInteger(n)) return 1;
  if (n % 10 === 1 && n % 100 !== 11) return 0;
  if (n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14)) return 1;
  return 2;
}

const SR_WORDS: [string, string, string][] = [
  ...['kašik', 'kašičic', 'šolj', 'glavic', 'vez', 'grančic', 'šak', 'kesic', 'stabljik', 'trak', 'kor', 'mahun', 'ljutik', 'lepinj', 'kobasic', 'tortilj', 'pločic', 'čaš'].map(
    (s): [string, string, string] => [`${s}a`, `${s}e`, `${s}a`],
  ),
  ...['konzerv', 'krišk', 'kock', 'tegl', 'šnicl'].map((s): [string, string, string] => [`${s}a`, `${s}e`, `${s}i`]),
  ...['komad', 'štapić', 'listić', 'komadić', 'batak', 'karabatak', 'kotlet', 'koren'].map(
    (s): [string, string, string] => [s, `${s}a`, `${s}a`],
  ),
  ...['čen', 'list', 'struk'].map((s): [string, string, string] => [s, `${s}a`, `${s}ova`]),
  ['file', 'filea', 'filea'],
  ['pakovanje', 'pakovanja', 'pakovanja'],
  ['parče', 'parčeta', 'parčadi'],
  ['žumance', 'žumanca', 'žumanaca'],
  ['belance', 'belanca', 'belanaca'],
  // Adjectives and participles: feminine, masculine and neuter.
  ...['velik', 'mal', 'cel', 'crven', 'zelen', 'isečen', 'iseckan', 'seckan', 'umućen', 'zgnječen', 'narendan', 'oljušten'].flatMap(
    (s): [string, string, string][] => [
      [`${s}a`, `${s}e`, `${s}ih`],
      [/(en|an)$/.test(s) && !['crven', 'zelen'].includes(s) ? s : `${s}i`, `${s}a`, `${s}ih`],
      [`${s}o`, `${s}a`, `${s}ih`],
    ],
  ),
  ...['srednj', 'manj', 'već', 'pileć'].flatMap((s): [string, string, string][] => [
    [`${s}a`, `${s}e`, `${s}ih`],
    [`${s}i`, `${s}a`, `${s}ih`],
    [`${s}e`, `${s}a`, `${s}ih`],
  ]),
];

const EN_PLURALS: Record<string, string> = Object.fromEntries([
  ...['clove', 'piece', 'slice', 'can', 'sprig', 'stalk', 'handful', 'sachet', 'stick', 'head', 'onion', 'fillet', 'yolk', 'white', 'rasher', 'pod', 'sheet', 'cube', 'jar', 'strip', 'packet', 'shallot', 'chop', 'egg', 'breast', 'leg', 'sausage', 'knob', 'cup'].map((w) => [w, `${w}s`]),
  ['bunch', 'bunches'],
  ['leaf', 'leaves'],
]);
const EN_SINGULARS: Record<string, string> = Object.fromEntries(Object.entries(EN_PLURALS).map(([a, b]) => [b, a]));

/** Re-inflects the words after a count: "1 velika glavica" x2 → "2 velike glavice". */
function inflect(rest: string, before: number, after: number, lang: Lang): string {
  const cut = rest.search(/[(+]/);
  const head = cut < 0 ? rest : rest.slice(0, cut);
  const tail = cut < 0 ? '' : rest.slice(cut);
  const words = head.replace(/[a-zčćžšđ]+/gi, (word) => {
    if (lang === 'en') {
      if (after > 1) return EN_PLURALS[word] ?? word;
      return EN_SINGULARS[word] ?? word;
    }
    const from = srForm(before);
    const entry =
      SR_WORDS.find((w) => w[from] === word) ?? (from === 1 ? SR_WORDS.find((w) => w[2] === word) : undefined);
    return entry ? entry[srForm(after)] : word;
  });
  return words + tail;
}

function scaleSegment(segment: string, factor: number, lang: Lang): string {
  // "pola veze" / "half a bunch" → a number the rest of the code understands.
  const text = segment.replace(/^(\s*)pola (?=[a-zčćžšđ])/i, '$1½ ').replace(/^(\s*)half an? /i, '$1½ ');
  const m = text.match(SEGMENT);
  if (!m) return segment;
  const [, lead, first, dash, second, rest] = m;
  const unit = rest.match(WEIGHT_OR_VOLUME)?.[1].toLowerCase();
  const from = parseNumber(first);
  if (!Number.isFinite(from) || from <= 0) return segment;
  const a = format(from * factor, unit, lang);
  const b = second ? format(parseNumber(second) * factor, unit, lang) : undefined;
  const number = b && b.text !== a.text ? `${a.text}${dash}${b.text}` : a.text;
  if (unit) {
    // "350 g (2 fileta)": the note counts the same food, so it scales too.
    const tail = rest.replace(/\(([^)]*)\)/g, (_, inner: string) => `(${scaleAmount(inner, factor, lang)})`);
    return `${lead}${number}${tail}`;
  }
  // "1 konzerva (400 g)": the note is the size of one piece, so it stays.
  const wasLast = second ? parseNumber(second) : from;
  return `${lead}${number}${inflect(rest, wasLast, (b ?? a).value, lang)}`;
}

export function scaleAmount(text: string, factor: number, lang: Lang): string {
  if (!text || factor === 1 || !Number.isFinite(factor) || factor <= 0) return text;
  // Split on "+" outside parentheses.
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of text) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === '+' && depth === 0) {
      parts.push(current);
      current = '';
    } else current += ch;
  }
  parts.push(current);
  return parts.map((p) => scaleSegment(p, factor, lang)).join('+');
}
