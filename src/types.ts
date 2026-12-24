/**
 * Shared data contract for the app, the seed JSON files (assets/seed/*.json),
 * the Supabase tables and the Python tools. Keep tools/schema.md in sync.
 */

export type Lang = 'sr' | 'en';

/** Text in both languages. Serbian is Latin script. */
export type Localized = { sr: string; en: string };

export type IngredientCategory =
  | 'vegetables' // povrće
  | 'fruit' // voće
  | 'meat' // meso
  | 'fish' // riba i morski plodovi
  | 'dairy' // mlečni proizvodi i jaja
  | 'grains' // žitarice, brašno, testenina, pirinač, hleb
  | 'legumes' // mahunarke (pasulj, sočivo, leblebija)
  | 'nuts' // orašasti plodovi i semenke
  | 'spices' // začini i bilje
  | 'condiments' // sosevi, ulja, sirće, med, šećer
  | 'other';

export interface Ingredient {
  /** kebab-case English id, e.g. "egg", "chicken-breast", "sour-cream" */
  id: string;
  name: Localized;
  /** Extra spellings people might type (plural forms, regional words). */
  synonyms: { sr: string[]; en: string[] };
  category: IngredientCategory;
  /** Assumed to be in every kitchen (salt, pepper, oil, water...). */
  isStaple: boolean;
}

export type RecipeCategory =
  | 'breakfast'
  | 'main'
  | 'soup'
  | 'salad'
  | 'side'
  | 'dessert'
  | 'snack'
  | 'bread' // hleb i peciva
  | 'drink';

export type RecipeSource = 'mealdb' | 'domace' | 'user';

/** Tags used by filters. */
export type RecipeTag = 'vegetarian' | 'vegan' | 'posno' | 'gluten-free' | 'quick' | 'spicy';

export interface RecipeIngredient {
  ingredientId: string;
  /** Human amount, metric where possible: { sr: "200 g", en: "200 g" } */
  amount: Localized;
  optional?: boolean;
}

/** A YouTube video of the same dish. */
export interface RecipeVideo {
  youtubeId: string;
  title: string;
  channel: string;
}

export interface Recipe {
  /** Stable unique id: "mealdb-52772", "domace-sarma", "user-<uuid>" */
  id: string;
  source: RecipeSource;
  title: Localized;
  /** Remote https URL, or local file:// URI for user recipes. */
  imageUrl: string | null;
  /** Attribution for images that need it (Wikimedia etc.). */
  imageCredit?: string;
  /** Extra photos (frames of the video), in cooking order. */
  gallery?: string[];
  video?: RecipeVideo;
  category: RecipeCategory;
  /** e.g. "serbian", "italian", "mexican" (lowercase English). */
  cuisine: string;
  timeMin: number;
  difficulty: 1 | 2 | 3;
  servings: number;
  tags: RecipeTag[];
  ingredients: RecipeIngredient[];
  steps: { sr: string[]; en: string[] };
  /** ISO timestamps */
  createdAt: string;
  updatedAt: string;
}

export interface Substitute {
  substituteId: string;
  note: Localized;
}

/** ingredientId -> possible substitutes */
export type SubstitutionMap = Record<string, Substitute[]>;
