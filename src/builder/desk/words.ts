import { canHold, elementLabel, getNodeAtPath, holdsWords, isCommentNode, placeAfter, updateNodeAtPath, type Moved, type PmlNode } from '../../language';

/** What the desk calls a part of a page: the words of somebody who writes, never of somebody who builds pages. */
const PLAIN: Record<string, string> = {
  heading: 'A title',
  p: 'Words',
  text: 'Words',
  rich_text: 'Words',
  list: 'A list',
  list_item: 'One point',
  image: 'A picture',
  image_text: 'A picture beside words',
  figure: 'A picture with a line under it',
  video: 'A film',
  table: 'A table',
  row: 'A row',
  cell: 'One field of the table',
  button: 'A button',
  callout: 'A note',
  blockquote: 'Somebody’s words',
  faq: 'Questions and answers',
  faq_item: 'A question',
  cta_banner: 'What we offer',
  post_cta: 'What we offer',
  box: 'Parts that belong together',
  grid: 'Parts side by side',
  details: 'More to open',
  definitions: 'Words and what they mean',
  pre: 'Shown exactly as typed',
  icon: 'A sign',
  divider: 'A line',
  spacer: 'Empty space',
  toc: 'What is on the page',
  sources: 'Where it comes from',
  source: 'One page it comes from',
  stats: 'Numbers',
  stat: 'One number',
  form: 'A form',
  field: 'One question of the form',
  growth_form: 'Where people sign up',
  hero: 'The first thing one reads',
  post_header: 'The top of the post',
  post_title: 'The title',
  post_dek: 'The line under the title',
  post_summary: 'The short answer',
  post_cover: 'The picture on top',
  post_author: 'Who wrote it',
  post_date: 'The day',
  post_read_time: 'How long it takes to read',
  post_reviewer: 'Who checked it',
  post_category: 'Its subject',
  post_tags: 'Its other subjects',
  post_breadcrumbs: 'Where it stands in the blog',
  post_related: 'Posts like this one',
  post_sources: 'Where it comes from',
  post_story: 'What a client said',
  post_disclaimer: 'The line that this is not advice',
  slot: 'Room for the page',
};

type Named = Array<{ key: string; name: string }>;

export function plainName(node: PmlNode | null | undefined, studio: Named = []): string {
  const name = node?.component ?? node?.primitive ?? '';

  return PLAIN[name] ?? elementLabel(name, studio);
}

/** The same, for one entry of the list of parts. */
export function plainEntry(name: string, label: string): string {
  return PLAIN[name] ?? label;
}

/** Everything a part says, in one line. */
export function saidBy(node: PmlNode | null | undefined): string {
  if (!node || isCommentNode(node)) return '';
  const props = (node.props ?? {}) as Record<string, unknown>;
  const own = ['title', 'text', 'value', 'label', 'heading', 'headline', 'question', 'markdown', 'alt'].map((key) => props[key]).filter((v): v is string => typeof v === 'string');

  return [...own, ...(node.children ?? []).map(saidBy)].join(' ').replace(/\s+/g, ' ').trim();
}

/** How a part is told from the others in a list: its first words, or what it is when it says nothing. */
export function shortly(node: PmlNode, studio: Named = [], max = 34): string {
  const said = saidBy(node);
  if (said === '' || node.primitive === 'list') return node.primitive === 'list' ? `A list, ${(node.children ?? []).length} points` : plainName(node, studio);

  return said.length > max ? `${said.slice(0, max).replace(/\s+\S*$/, '')}…` : said;
}

export type ShownAs = 'plain' | 'note' | 'quote';

export const SHOWN_AS: { key: ShownAs; label: string }[] = [
  { key: 'plain', label: 'Plain' },
  { key: 'note', label: 'A note' },
  { key: 'quote', label: 'Somebody’s words' },
];

/** The words of a part that is nothing but one run of words, however it is shown; null for anything more. */
function wordsOf(node: PmlNode): PmlNode[] | null {
  if (node.component) return null;
  if (node.primitive === 'text') return typeof node.props?.value === 'string' ? [{ primitive: 'text', props: { value: node.props.value } }] : null;
  if (node.primitive === 'p') return node.children ?? [];
  if (node.primitive !== 'callout' && node.primitive !== 'blockquote') return null;

  const inside = (node.children ?? []).filter((child) => !isCommentNode(child));
  const kept = (node.props ?? {}) as Record<string, unknown>;

  // A note with a title of its own, or a source, would lose it as plain words.
  return inside.length === 1 && !kept.title && !kept.cite && (inside[0].primitive === 'p' || inside[0].primitive === 'text') ? wordsOf(inside[0]) : null;
}

export function shownAs(node: PmlNode): ShownAs | null {
  if (wordsOf(node) === null) return null;

  return node.primitive === 'callout' ? 'note' : node.primitive === 'blockquote' ? 'quote' : 'plain';
}

/** The same words shown another way, on the same spot, with the part's own name in the page kept. */
export function showAs(nodes: PmlNode[], path: number[], as: ShownAs): PmlNode[] | null {
  const node = getNodeAtPath(nodes, path);
  const words = node ? wordsOf(node) : null;
  if (!node || words === null) return null;

  const { uid, part } = node;
  const kept = { ...(uid ? { uid } : {}), ...(part ? { part } : {}) };
  const said: PmlNode = { primitive: 'p', children: words };
  const next =
    as === 'plain'
      ? { ...said, ...kept }
      : as === 'note'
        ? { primitive: 'callout', ...kept, props: { tone: 'info' }, children: [said] }
        : { primitive: 'blockquote', ...kept, children: [said] };

  return replaceAt(nodes, path, next as PmlNode);
}

/** Words turned into a list: each line is one point. */
export function toList(nodes: PmlNode[], path: number[], words: PmlNode[]): PmlNode[] | null {
  const node = getNodeAtPath(nodes, path);
  if (!node || node.primitive !== 'p') return null;

  const lines: PmlNode[][] = [[]];
  for (const word of words) {
    if (word.primitive === 'br') lines.push([]);
    else lines[lines.length - 1].push(word);
  }
  const points = lines.filter((line) => line.some((word) => saidBy(word) !== ''));
  const { uid, part } = node;

  return replaceAt(nodes, path, {
    primitive: 'list',
    ...(uid ? { uid } : {}),
    ...(part ? { part } : {}),
    props: { type: 'bullet' },
    children: (points.length > 0 ? points : [words]).map((line) => ({ primitive: 'list_item', children: line })),
  } as PmlNode);
}

function replaceAt(nodes: PmlNode[], path: number[], next: PmlNode): PmlNode[] | null {
  const parent = path.length > 1 ? getNodeAtPath(nodes, path.slice(0, -1)) : null;

  return canHold(parent, next) ? updateNodeAtPath(nodes, path, next) : null;
}

/** A new part right under the one at `path`: beside it, or beside the closest thing around it that may have one there. */
export function putUnder(nodes: PmlNode[], path: number[] | null, node: PmlNode): Moved {
  for (let at = path ?? []; at.length > 0; at = at.slice(0, -1)) {
    const placed = placeAfter(nodes, at, node);
    if (placed) return placed;
  }

  return { nodes: [...nodes, node], path: [nodes.length] };
}

/** The part a person means when they press the page: a run inside words is those words. */
export function wholePart(nodes: PmlNode[], path: number[]): number[] {
  for (let at = path.slice(0, -1); at.length > 0; at = at.slice(0, -1)) {
    const node = getNodeAtPath(nodes, at);
    if (node && !node.component && holdsWords(node)) return wholePart(nodes, at);
  }

  return path;
}
