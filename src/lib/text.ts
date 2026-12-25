/** "beli luk" → "Beli luk" (catalog names are lowercase). */
export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * "Putin (pomfrit sa sirom i sosom)" → name "Putin", note "pomfrit sa sirom i sosom".
 * Cards show the two apart, so a name is never cut in the middle of its explanation.
 */
export function splitTitle(title: string): { name: string; note?: string } {
  const m = title.match(/^(.+?)(?: \((.+)\)| – (.+))$/);
  return m ? { name: m[1], note: m[2] ?? m[3] } : { name: title };
}
