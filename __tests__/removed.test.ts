import { putBack, takeOut } from '../src/lib/removed';

describe('takeOut / putBack', () => {
  const list = ['a', 'b', 'c', 'd'];
  it('puts everything back in its place', () => {
    const { rest, removed } = takeOut(list, (x) => x === 'a' || x === 'c');
    expect(rest).toEqual(['b', 'd']);
    expect(putBack(rest, removed)).toEqual(list);
  });
  it('keeps what was added or removed meanwhile', () => {
    const { rest, removed } = takeOut(list, (x) => x === 'd');
    expect(putBack([...rest, 'e'], removed)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(putBack([], removed)).toEqual(['d']);
  });
  it('does not add twice', () => {
    const { removed } = takeOut(list, (x) => x === 'b');
    expect(putBack(list, removed)).toEqual(list);
  });
});
