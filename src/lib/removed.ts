/** Something taken out of a list, and where it stood. */
export interface Removed<X> {
  item: X;
  index: number;
}

/** Splits a list into what stays and what goes, remembering the places for `putBack`. */
export function takeOut<X>(list: X[], goes: (item: X) => boolean): { rest: X[]; removed: Removed<X>[] } {
  const rest: X[] = [];
  const removed: Removed<X>[] = [];
  list.forEach((item, index) => (goes(item) ? removed.push({ item, index }) : rest.push(item)));
  return { rest, removed };
}

/** Undo of `takeOut`. The list may have changed meanwhile: whatever is in it now stays. */
export function putBack<X>(list: X[], removed: Removed<X>[]): X[] {
  const out = [...list];
  for (const { item, index } of removed) if (!out.includes(item)) out.splice(Math.min(index, out.length), 0, item);
  return out;
}
