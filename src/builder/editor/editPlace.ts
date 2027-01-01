import type { PmlNode } from '../../language';

/** Which of an element's own things differ: `props.text`, `style.color`, `key`. Its id and its children are not its own. */
function ownChanges(before: PmlNode, after: PmlNode): string[] {
  const a = before as unknown as Record<string, unknown>;
  const b = after as unknown as Record<string, unknown>;

  return [...new Set([...Object.keys(a), ...Object.keys(b)])].sort().flatMap((key) => {
    if (key === 'children' || key === 'uid' || a[key] === b[key]) return [];
    if (key !== 'props' && key !== 'style') return [key];

    const was = (a[key] ?? {}) as Record<string, unknown>;
    const is = (b[key] ?? {}) as Record<string, unknown>;

    return [...new Set([...Object.keys(was), ...Object.keys(is)])]
      .sort()
      .filter((name) => was[name] !== is[name])
      .map((name) => `${key}.${name}`);
  });
}

/**
 * WHERE a change was made: the element and which of its settings. Two changes in the same place are one act going on
 * (typing a word, dragging a slider). `null` is a change of the page's build, which is always an act of its own: a part
 * added, taken out, or turned into another kind. `*` is several elements at once (the code pane writes the whole page).
 *
 * Trees share their unchanged branches, so this follows only the branch that changed.
 */
export function editPlace(before: PmlNode[], after: PmlNode[]): string | null {
  if (before.length !== after.length) return null;

  const at = before.flatMap((node, i) => (node === after[i] ? [] : [i]));

  if (at.length !== 1) return at.length === 0 ? '' : '*';

  const [i] = at;
  const [was, is] = [before[i], after[i]];

  if (was.primitive !== is.primitive || was.component !== is.component) return null;

  const inside = was.children === is.children ? '' : editPlace(was.children ?? [], is.children ?? []);

  return inside === null ? null : `${i}[${ownChanges(was, is).join()}]/${inside}`;
}
