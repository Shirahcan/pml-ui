'use client';

import React, { useEffect, useMemo, useState, type RefObject } from 'react';

import { addComment, collectComments, getNodeAtPath, removeComment, updateComment, type PmlNode, type StudioComment } from '../../language';
import { isBracketedExample } from '../../pml/examples';
import { useBuilderHost } from '../editor/host';

/** Who a template's notes are signed by (the package's PinnedNotes::TEMPLATE_AUTHOR). */
const TEMPLATE = 'Template';
const MARK = 'data-pml-guide';

/** What belongs in a part, as its template says: a grey line under the part, never a note among colleagues' words. */
export const isGuide = (comment: StudioComment): boolean => comment.note.author === TEMPLATE;

const wordsOf = (text: string): string => text.replace(/^\s*purpose:\s*/i, '').trim();

/** The same, for a person: what a template says to the assistant ("Porter: ...") ends its line and is not theirs to read. */
const forAPerson = (text: string, assistant: string): string => {
  const words = wordsOf(text);
  const at = words.search(new RegExp(`(^|[\\s(])${assistant.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:\\s`, 'i'));

  return (at < 0 ? words : words.slice(0, at)).trim();
};

/** The props that hold the words a person writes (growth-service's TemplateFill::WORD_PROPS). */
const WORDS = ['value', 'text', 'question', 'caption', 'title', 'label', 'heading', 'publisher'];

/** Something in it is still to be written: a template's example words, or a place left empty. */
export const waitsForWords = (node: PmlNode | null | undefined): boolean => {
  if (!node) return false;
  const props = (node.props ?? {}) as Record<string, unknown>;

  return WORDS.some((name) => isBracketedExample(props[name]) || (typeof props[name] === 'string' && (props[name] as string).trim() === '')) || (node.children ?? []).some(waitsForWords);
};

/**
 * The grey lines, on the parts as they are drawn. They stand on the page's drawing only: no reader gets one. In a
 * template every line stands; in what is written with it, only under a part that still waits for words.
 */
export function useGuideLines(stage: RefObject<HTMLElement | null>, nodes: PmlNode[], drawn: unknown, on: boolean, template = false): void {
  const { assistantName } = useBuilderHost();
  const assistant = assistantName ?? 'Porter';
  const lines = useMemo(
    () => (on ? collectComments(nodes).filter((one) => isGuide(one) && one.target && !one.note.resolved && forAPerson(one.text, assistant) !== '' && (template || waitsForWords(getNodeAtPath(nodes, one.target)))) : []),
    [assistant, nodes, on, template],
  );

  // After every drawing of the page: a part that was drawn anew has lost its line.
  useEffect(() => {
    const root = stage.current;
    if (!root) return;
    root.querySelectorAll(`[${MARK}]`).forEach((element) => element.removeAttribute(MARK));
    for (const line of lines) {
      const path = line.target!;
      const holder = root.querySelector(`[data-pml-path="${path.join('.')}"]`) ?? (path.length === 1 ? root.querySelector(`[data-pml-section="${path[0]}"]`) : null);
      holder?.setAttribute(MARK, forAPerson(line.text, assistant));
    }
  }, [assistant, stage, lines, drawn]);
}

/** In a template: what the grey line under the chosen part says. */
export function GuideField({ nodes, path, change }: { nodes: PmlNode[]; path: number[]; change: (next: PmlNode[]) => void }): React.JSX.Element {
  const { assistantName } = useBuilderHost();
  const uid = getNodeAtPath(nodes, path)?.uid;
  const line = collectComments(nodes).find((one) => isGuide(one) && one.note.for !== undefined && one.note.for === uid);
  const now = line ? wordsOf(line.text) : '';
  const [words, setWords] = useState(now);
  const keep = () => {
    const next = words.trim();
    if (next === now) return;
    if (line) change(next === '' ? removeComment(nodes, line.path) : updateComment(nodes, line.path, { text: `Purpose: ${next}` }));
    else {
      const added = addComment(nodes, path, `Purpose: ${next}`, { author: TEMPLATE, color: 'blue', placement: 'top-right' });
      if (added) change(added.nodes);
    }
  };

  return (
    <label style={{ display: 'block', marginTop: 14 }}>
      <span className="pd-lab" style={{ display: 'block', marginTop: 0 }}>The grey line</span>
      <textarea className="pd-field" value={words} maxLength={600} placeholder="What belongs in this part" onChange={(event) => setWords(event.target.value)} onBlur={keep} />
      <span className="pd-sub" style={{ display: 'block' }}>Whoever starts with this template sees it, and {assistantName ?? 'the assistant'} follows it too.</span>
    </label>
  );
}
