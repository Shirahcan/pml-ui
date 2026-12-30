import { isCommentNode, type PmlNode } from '../../language';

/** Two ways of the same page in one: every part that differs stands twice, first as it is, then as it would be. */
export interface Beside {
  nodes: PmlNode[];
  marks: { path: number[]; as: 'was' | 'will' }[];
}

/** Runs of words: a paragraph changed in one word is one part that changed. */
const RUNS = new Set(['text', 'strong', 'em', 'b', 'i', 'u', 's', 'code', 'link', 'a', 'span', 'br', 'sub', 'sup', 'mark', 'icon']);

/** Its words and look alone: a part keeps its number, or gets a new one, without having changed. */
function plain(node: PmlNode): string {
  return JSON.stringify(node, (key, value) => (key === 'uid' || key === 'part' || (value !== null && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0) || (Array.isArray(value) && value.length === 0) ? undefined : value));
}

const kids = (node: PmlNode): PmlNode[] => (node.children ?? []) as PmlNode[];

/** Whether the two are the same frame around parts of their own, so what changed is told inside it. */
function sameFrame(a: PmlNode, b: PmlNode): boolean {
  const blocks = (node: PmlNode) => kids(node).length > 0 && !kids(node).every((child) => RUNS.has(child.primitive ?? ''));

  return a.primitive === b.primitive && a.component === b.component && blocks(a) && blocks(b) && plain({ ...a, children: [] }) === plain({ ...b, children: [] });
}

/** Copied to stand beside the other: a number belongs to one part only. */
function bare(node: PmlNode): PmlNode {
  const { uid: _uid, ...rest } = node;

  return { ...rest, ...(node.children ? { children: kids(node).map(bare) } : {}) } as PmlNode;
}

/** The longest run of parts both have, in order: what stands between two of them is what changed. */
function shared(a: string[], b: string[]): [number, number][] {
  const best = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) best[i]![j] = a[i] === b[j] ? best[i + 1]![j + 1]! + 1 : Math.max(best[i + 1]![j]!, best[i]![j + 1]!);
  const pairs: [number, number][] = [];
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i] === b[j]) pairs.push([i++, j++]);
    else if (best[i + 1]![j]! >= best[i]![j + 1]!) i++;
    else j++;
  }

  return pairs;
}

export function beside(now: PmlNode[], next: PmlNode[]): Beside {
  const marks: Beside['marks'] = [];

  const merge = (from: PmlNode[], to: PmlNode[], at: number[]): PmlNode[] => {
    const a = from.filter((node) => !isCommentNode(node));
    const b = to.filter((node) => !isCommentNode(node));
    const out: PmlNode[] = [];
    const put = (node: PmlNode, as: 'was' | 'will') => {
      marks.push({ path: [...at, out.length], as });
      out.push(as === 'will' ? bare(node) : node);
    };
    const between = (left: PmlNode[], right: PmlNode[]) => {
      let i = 0;
      while (i < left.length && i < right.length) {
        const [was, will] = [left[i]!, right[i]!];
        if (sameFrame(was, will)) out.push({ ...was, children: merge(kids(was), kids(will), [...at, out.length]) } as PmlNode);
        else {
          put(was, 'was');
          put(will, 'will');
        }
        i++;
      }
      left.slice(i).forEach((node) => put(node, 'was'));
      right.slice(i).forEach((node) => put(node, 'will'));
    };
    let [i, j] = [0, 0];
    for (const [x, y] of [...shared(a.map(plain), b.map(plain)), [a.length, b.length] as [number, number]]) {
      between(a.slice(i, x), b.slice(j, y));
      if (x < a.length) out.push(a[x]!);
      [i, j] = [x + 1, y + 1];
    }

    return out;
  };

  return { nodes: merge(now, next, []), marks };
}
