import { keepSame } from '@/lib/keep-same';

describe('keepSame', () => {
  it('returns the old object when the content did not change, so screens do not redraw', () => {
    const old = [{ id: 'egg', name: { sr: 'jaja' } }];
    expect(keepSame(old, JSON.parse(JSON.stringify(old)))).toBe(old);
  });
  it('returns the new object when something changed', () => {
    const next = [{ id: 'egg', name: { sr: 'jaje' } }];
    expect(keepSame([{ id: 'egg', name: { sr: 'jaja' } }], next)).toBe(next);
    expect(keepSame(null, next)).toBe(next);
  });
  it('ignores the order of keys', () => {
    const old = { a: 1, b: 2 };
    expect(keepSame(old, { b: 2, a: 1 })).toBe(old);
  });
});
