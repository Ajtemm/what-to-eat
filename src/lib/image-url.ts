/**
 * A copy of a photo big enough for lists (about 350 px wide) and several times lighter than the original.
 * Addresses without a known small copy (own photos, unscaled Wikimedia files) come back unchanged.
 */
export function thumbUrl(uri: string): string {
  if (/^https:\/\/www\.themealdb\.com\/images\/media\/meals\/[^/?]+$/.test(uri)) return `${uri}/medium`;
  // Wikimedia only serves listed widths: 330 is one of them.
  if (uri.startsWith('https://thumb.wikimedia.org/')) return uri.replace(/\/\d+px-/, '/330px-');
  if (uri.startsWith('https://i.ytimg.com/')) return uri.replace(/\/(?:maxres|hq)(\d)\.jpg$/, '/mq$1.jpg');
  return uri;
}
