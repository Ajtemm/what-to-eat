import type { Ingredient, Recipe, SubstitutionMap } from '@/types';

/**
 * Read-only sync with Supabase over its REST API (PostgREST). Uses the public anon key;
 * the tables only allow SELECT (see supabase/schema.sql).
 * Configure in `.env.local`: EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
 * (a legacy anon JWT in EXPO_PUBLIC_SUPABASE_ANON_KEY also works).
 */
const URL_ = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

export const isSyncConfigured = () => Boolean(URL_ && KEY);

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${URL_.replace(/\/$/, '')}/rest/v1/${path}`, {
    // sb_publishable_ keys go only on the apikey header (not JWTs); legacy anon JWTs also need Authorization.
    headers: KEY.startsWith('sb_')
      ? { apikey: KEY, Accept: 'application/json' }
      : { apikey: KEY, Authorization: `Bearer ${KEY}`, Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  return (await res.json()) as T;
}

export interface SyncResult {
  /** Recipes that are new or newer than the local copy. */
  recipes: Recipe[];
  /** Every recipe id currently on the server (to drop recipes that were deleted there). */
  remoteIds: string[];
  ingredients: Ingredient[];
  substitutions: SubstitutionMap;
}

/**
 * @param localVersions recipe id -> updatedAt of the copy the app already has
 */
export async function fetchRemote(localVersions: Record<string, string>): Promise<SyncResult> {
  // 1) Cheap version listing, then 2) fetch only changed recipes.
  const versions = await get<{ id: string; v: string | null }[]>('recipes?select=id,v:data->>updatedAt');
  const changed = versions.filter((r) => !localVersions[r.id] || (r.v ?? '') > localVersions[r.id]).map((r) => r.id);

  const recipes: Recipe[] = [];
  for (let i = 0; i < changed.length; i += 50) {
    const chunk = changed.slice(i, i + 50).map((id) => `"${id}"`).join(',');
    const rows = await get<{ data: Recipe }[]>(`recipes?select=data&id=in.(${encodeURIComponent(chunk)})`);
    recipes.push(...rows.map((r) => r.data));
  }

  const ingRows = await get<{ data: Ingredient }[]>('ingredients?select=data');
  const subRows = await get<{ ingredient_id: string; data: SubstitutionMap[string] }[]>(
    'substitutions?select=ingredient_id,data',
  );
  const substitutions: SubstitutionMap = {};
  for (const r of subRows) substitutions[r.ingredient_id] = r.data;

  return { recipes, remoteIds: versions.map((r) => r.id), ingredients: ingRows.map((r) => r.data), substitutions };
}
