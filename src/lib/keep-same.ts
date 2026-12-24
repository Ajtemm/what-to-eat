function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  const keys = Object.keys(x);
  return keys.length === Object.keys(y).length && keys.every((k) => k in y && equal(x[k], y[k]));
}

/** `next`, unless it says the same as `prev`: then `prev` itself, so nothing on screen has to redraw. */
export function keepSame<T>(prev: T | null, next: T): T {
  return prev !== null && equal(prev, next) ? prev : next;
}
