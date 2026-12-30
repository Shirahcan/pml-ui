import { beside } from '../../../src/builder/desk/besideWords';
import type { PmlNode } from '../../../src/language';

const p = (value: string, uid?: string) => ({ primitive: 'p', ...(uid ? { uid } : {}), children: [{ primitive: 'text', props: { value } }] }) as unknown as PmlNode;
const box = (...children: PmlNode[]) => ({ primitive: 'stack', props: { gap: 'md' }, children }) as unknown as PmlNode;

describe('two ways of one page', () => {
  it('puts the new words right after the old ones, and leaves what is the same alone', () => {
    const both = beside([p('One', 'a'), p('Two', 'b'), p('Three', 'c')], [p('One', 'x'), p('Second', 'b'), p('Three')]);
    expect(both.marks).toEqual([{ path: [1], as: 'was' }, { path: [2], as: 'will' }]);
    expect(both.nodes).toHaveLength(4);
    expect(both.nodes[2]).toEqual(p('Second'));
  });

  it('tells it inside the frame it stands in', () => {
    const both = beside([p('Top'), box(p('One'), p('Two'))], [p('Top'), box(p('One'), p('Second'))]);
    expect(both.marks).toEqual([{ path: [1, 1], as: 'was' }, { path: [1, 2], as: 'will' }]);
  });

  it('knows what only came or only went', () => {
    expect(beside([p('One')], [p('New'), p('One')]).marks).toEqual([{ path: [0], as: 'will' }]);
    expect(beside([p('One'), p('Two')], [p('Two')]).marks).toEqual([{ path: [0], as: 'was' }]);
    expect(beside([p('One')], [p('One')]).marks).toEqual([]);
  });

  it('leaves notes for colleagues out', () => {
    const note = { primitive: 'comment', comment: 'look' } as unknown as PmlNode;
    expect(beside([note, p('One')], [p('Second')]).marks).toEqual([{ path: [0], as: 'was' }, { path: [1], as: 'will' }]);
  });
});
