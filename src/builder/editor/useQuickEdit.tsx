'use client';

import React, { useLayoutEffect, useRef, useState } from 'react';

import { getNodeAtPath, holdsWords, renderedPathFor, sourcePathFor } from '../../language';
import type { PmlNode } from '../../language';
import { componentTextField, fontOf, InlineTextOverlay, inlineField, type InlineEdit } from './InlineTextOverlay';
import { InlineWordsOverlay, type InlineWordsEdit } from './InlineWordsOverlay';
import { isBracketedExample } from '../../pml/examples';
import { canEditVisually } from './ParagraphEditor';
import { holderOf, pathElement } from './pathElement';

export interface QuickEditOptions {
  nodes: PmlNode[];
  canvas: React.RefObject<HTMLDivElement | null>;
  onEditText?: (path: number[], field: string, value: string) => void;
  /** A paragraph's new words (its children), from the rich editor in place. */
  onEditWords?: (path: number[], children: PmlNode[]) => void;
  /** Text inside components and rich paragraphs too, not only plain headings, paragraphs and buttons. */
  quickEditAll: boolean;
  onQuickEdit?: (editing: boolean) => void;
  /**
   * The document's own text fields (a post's title, line under the title, author), when the host has them: a
   * double-click on the piece that draws one types it in place and saves it to the document, never to the design.
   */
  documentText?: {
    /** The one document field this element's words are, when a double-click types it in place (its profile's piece). */
    fieldOf: (node: PmlNode) => string | undefined;
    read: (name: string) => Promise<{ value: string; revision: string }>;
    /** `before` is the words as they were opened, so the host can offer the change to Undo. */
    write: (name: string, value: string, revision: string, before?: string) => void;
  };
  /**
   * On the desk one press is enough (src/builder/desk): the words open where they were pressed, a point of a list is
   * words too, the page makes room as they grow, and what else may be done with them stands above them.
   */
  desk?: DeskWriting;
}

/** What the desk offers beside Bold, Italic and Link while words are written. */
export interface DeskWriting {
  /** The words, one line a point. Given them as they stand now: nothing has been kept yet. */
  toList?: (path: number[], words: PmlNode[]) => void;
  /** Have the assistant write them; what was typed is kept first. */
  ask?: { label: string; onAsk: (path: number[]) => void; may?: (path: number[]) => boolean };
}

/** Where in an element's words a press landed, counted in letters; nothing where a browser cannot say. */
function lettersBefore(element: Element, x: number, y: number): number | undefined {
  const page = document as Document & { caretRangeFromPoint?: (x: number, y: number) => Range | null; caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null };
  const position = page.caretPositionFromPoint?.(x, y);
  const range = position ? null : page.caretRangeFromPoint?.(x, y);
  const node = position?.offsetNode ?? range?.startContainer;

  if (!node || !element.contains(node)) return undefined;

  const before = document.createRange();
  before.selectNodeContents(element);
  before.setEnd(node, position?.offset ?? range?.startOffset ?? 0);

  return before.toString().length;
}

/** A point of a plain list holds its words as a title and a text; on the desk they are written as one line of words. */
const PLAIN_LISTS = new Set(['bullet', 'numbered', 'check', '']);

function pointWords(nodes: PmlNode[], path: number[]): PmlNode[] {
  const node = getNodeAtPath(nodes, path);
  const list = getNodeAtPath(nodes, path.slice(0, -1));
  if (node?.primitive !== 'list_item' || !PLAIN_LISTS.has(typeof list?.props?.type === 'string' ? list.props.type : '')) return [];

  const title = typeof node.props?.title === 'string' ? node.props.title : '';
  const held = (node.children ?? []).filter((child) => child.primitive !== 'list');
  // It holds words of its own already: only a bold label before them, which is drawn with them, must come along.
  if (held.length > 0) {
    if (!title) return [];
    const first = typeof held[0].props?.value === 'string' ? held[0].props.value : '';

    return [
      { primitive: 'strong', children: [{ primitive: 'text', props: { value: title } }] },
      ...(/^[:;,.!?)\s]/.test(first) ? [] : [{ primitive: 'text', props: { value: ' ' } }]),
      ...held,
    ] as PmlNode[];
  }
  const said = typeof node.props?.text === 'string' ? node.props.text : '';

  return [
    ...(title ? [{ primitive: 'strong', children: [{ primitive: 'text', props: { value: title } }] }] : []),
    ...(said || !title ? [{ primitive: 'text', props: { value: title && !/^[:;,.!?)]/.test(said) ? ` ${said}` : said } }] : []),
  ] as PmlNode[];
}

/** Run-level tags: a paragraph's own words, never a wrapper around it. */
const RUN_TAGS = new Set(['SPAN', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'A', 'CODE', 'MARK', 'SMALL', 'BR', 'SUB', 'SUP']);

/**
 * The element a block of words renders as. A nested block is marked by its `data-pml-path` holder; a TOP-LEVEL one has
 * no mark (its section is the mark, as PmlCanvas finds a section's tools), so it is the first element its section
 * draws, past any wrapper around it. Without this a paragraph straight on the page, which is most of an email, could
 * never be quick-edited (found in the email designer's tests, 2026-11-17).
 */
function wordsElement(root: HTMLElement, nodes: PmlNode[], path: number[]): HTMLElement | null {
  if (path.length > 1) return pathElement(root.querySelector(`[data-pml-path="${renderedPathFor(nodes, path).join('.')}"]`));

  const section = root.querySelector(`[data-pml-section="${path[0]}"]`);
  let element: HTMLElement | null = section ? (drawn(section)[0] ?? null) : null;

  while (element && element.tagName !== 'P') {
    const inside = drawn(element);

    if (inside.length !== 1 || RUN_TAGS.has(inside[0].tagName)) break;
    element = inside[0];
  }

  return element;
}

/** Tags that draw nothing (a section's own `<style>` comes first): never the element a reader sees. */
const NOT_DRAWN = new Set(['STYLE', 'SCRIPT', 'TEMPLATE', 'LINK', 'META', 'NOSCRIPT']);

function drawn(parent: Element): HTMLElement[] {
  return [...parent.children].filter((child) => !NOT_DRAWN.has(child.tagName)) as HTMLElement[];
}

/**
 * The outermost element holding the words at `path`. A click lands on a run (`text`) or a bold or a link inside a
 * paragraph, so climb past those to the paragraph, and stop at the first container above it.
 */
function wordsHolder(nodes: PmlNode[], path: number[]): number[] | null {
  let found: number[] | null = null;

  for (let at = path; at.length > 0; at = at.slice(0, -1)) {
    const node = getNodeAtPath(nodes, at);

    if (node && holdsWords(node)) found = at;
    else if (found) break;
  }

  return found;
}

/**
 * Double-click to edit words where they sit (S4-05, widened by post layouts E1/E2). Plain text gets a plain box,
 * a paragraph with bold, links or page data gets the rich editor, and a component's words edit the one prop they
 * come from. The covered element is hidden meanwhile so the box can be see-through.
 */
export function useQuickEdit({ nodes, canvas, onEditText, onEditWords, quickEditAll, onQuickEdit, documentText, desk }: QuickEditOptions): {
  start: (event: React.MouseEvent, index: number) => void;
  overlay: React.ReactNode;
  /** Words are being written now. */
  writing: boolean;
  /** The page moved under the box: put it back on its words (the desk). */
  place: () => void;
} {
  const [text, setText] = useState<InlineEdit | null>(null);
  const [words, setWords] = useState<InlineWordsEdit | null>(null);
  const covered = useRef<HTMLElement | null>(null);

  const writing = text !== null || words !== null;
  const onDesk = desk !== undefined;
  const again = useRef<(() => void) | null>(null);

  // On the desk the page makes room for the words as they grow, and the box stays on the words when the page moves
  // (the room under the part chosen before closes as this one opens). A position is not state: set on the node.
  useLayoutEffect(() => {
    const root = canvas.current;
    const box = onDesk && writing ? root?.querySelector<HTMLElement>('[data-pml-writing]') : null;
    const element = covered.current;
    if (!root || !box || !element) return undefined;

    const grows = getComputedStyle(element).display === 'inline' ? (element.parentElement ?? element) : element;
    const kept = grows.style.minHeight;
    const own = grows.getBoundingClientRect().height;
    const place = () => {
      grows.style.minHeight = `${Math.max(box.offsetHeight, own)}px`;
      const at = element.getBoundingClientRect();
      const frame = root.getBoundingClientRect();
      box.style.top = `${at.top - frame.top}px`;
      box.style.left = `${at.left - frame.left}px`;
      box.style.width = `${Math.max(at.width, 120)}px`;
      // The chosen part's frame is on the words themselves when they stand inside something (a point, a note): it is
      // covered with them, so the box carries it meanwhile. Straight on the page the frame is around them already.
      if (element.closest('[data-pml-path]')) Object.assign(box.style, { outline: '2px solid #4361EE', outlineOffset: '6px', borderRadius: '8px' });
    };
    place();
    again.current = place;
    const seen = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    seen?.observe(box);
    seen?.observe(root);

    return () => {
      again.current = null;
      seen?.disconnect();
      grows.style.minHeight = kept;
    };
  }, [canvas, onDesk, writing, text, words]);

  const end = () => {
    if (covered.current) covered.current.style.visibility = '';
    covered.current = null;
    setText(null);
    setWords(null);
    onQuickEdit?.(false);
  };

  const cover = (element: Element) => {
    if (!(element instanceof HTMLElement)) return;
    element.style.visibility = 'hidden';
    covered.current = element;
  };

  const rectOf = (element: Element) => {
    const box = element.getBoundingClientRect();
    const frame = canvas.current!.getBoundingClientRect();

    return { top: box.top - frame.top, left: box.left - frame.left, width: box.width, height: box.height };
  };

  const start = (event: React.MouseEvent, index: number) => {
    if (!canvas.current || (!onEditText && !onEditWords && !documentText)) return;

    const target = event.target as HTMLElement;
    const pressed = onDesk && event.clientX + event.clientY > 0 ? { x: event.clientX, y: event.clientY } : undefined;
    // On the desk a press starts the words where it landed; a double-click elsewhere selects all of them, as before.
    const caretIn = (element: Element) => (onDesk ? { caret: pressed ? (lettersBefore(element, pressed.x, pressed.y) ?? null) : null } : {});
    const holder = holderOf(target);
    const path = sourcePathFor(nodes, holder?.dataset.pmlPath?.split('.').map(Number) ?? [index]);
    const node = getNodeAtPath(nodes, path);

    // A piece whose words are the document's own field: read it fresh, type it where it sits, save it to the document.
    const fieldName = documentText && node ? documentText.fieldOf(node) : undefined;

    if (documentText && fieldName) {
      const element = holder ? pathElement(holder) : null;
      if (!element) return;
      const rect = rectOf(element);
      const font = fontOf(element);
      const caret = caretIn(element);

      void documentText
        .read(fieldName)
        .then(({ value, revision }) => {
          setText({ path, field: fieldName, value, rect, font, documentRevision: revision, ...caret });
          cover(element);
          onQuickEdit?.(true);
        })
        // The host reports a failed read itself (its port); nothing opens.
        .catch(() => undefined);

      return;
    }

    // A paragraph with rich words: the rich editor, over the whole paragraph.
    const paragraph = quickEditAll && onEditWords ? wordsHolder(nodes, path) : null;
    const paragraphNode = paragraph ? getNodeAtPath(nodes, paragraph) : null;

    // Words held as children only: a heading or text whose words are a prop keeps the plain box below. A list item's
    // nested list is not words: it is left out of the editor and put back after them on commit (pml-kit 0.25.0).
    const all = paragraphNode?.children ?? [];
    const point = onDesk && paragraph ? pointWords(nodes, paragraph) : [];
    const held = point.length > 0 ? point : all.filter((child) => child.primitive !== 'list');
    const tail = all.filter((child) => child.primitive === 'list');

    // A paragraph that is wholly a template's example: the plain box, empty with the example as its placeholder, so the
    // words typed replace it in one go and never mix with it (the rich editor would open with the brackets as text).
    const lone = held.length === 1 && held[0].primitive === 'text' && isBracketedExample(held[0].props?.value) ? held[0] : null;

    if (paragraph && lone && point.length === 0 && onEditText) {
      const element = wordsElement(canvas.current, nodes, paragraph);

      if (element) {
        setText({ path: [...paragraph, all.indexOf(lone)], field: 'value', value: String(lone.props?.value), rect: rectOf(element), font: fontOf(element) });
        cover(element);
        onQuickEdit?.(true);

        return;
      }
    }

    if (paragraph && held.length > 0 && canEditVisually(held)) {
      const element = wordsElement(canvas.current, nodes, paragraph);

      if (element) {
        setWords({ path: paragraph, words: held, tail, rect: rectOf(element), font: fontOf(element), ...(onDesk ? { pressed: pressed ?? null } : {}) });
        cover(element);
        onQuickEdit?.(true);

        return;
      }
    }

    if (!onEditText) return;

    let field = inlineField(node);
    let element: Element | null | undefined = target.closest('h1, h2, h3, h4, h5, h6, p, a, button') ?? holder?.firstElementChild;

    // Inside a component: the innermost element under the pointer whose words are one of its props.
    if (!field && quickEditAll && node?.component) {
      const section = target.closest('[data-pml-section]');

      for (let at: HTMLElement | null = target; at && at !== section; at = at.parentElement) {
        field = componentTextField(node, at.textContent ?? '');

        if (field) {
          element = at;
          break;
        }
      }
    }

    if (!field || !element) return;

    setText({ path, field, value: String(((node?.props ?? {}) as Record<string, unknown>)[field] ?? ''), rect: rectOf(element), font: fontOf(element), ...caretIn(element) });
    cover(element);
    onQuickEdit?.(true);
  };

  // A document's own words (its title) and a design's: the assistant takes either, where the host says so.
  const asks = (path: number[]) => (desk?.ask && (desk.ask.may?.(path) ?? true) ? { label: desk.ask.label, onAsk: () => desk.ask?.onAsk(path) } : undefined);

  const overlay = text ? (
    <InlineTextOverlay
      key={text.path.join('.')}
      edit={text}
      ask={asks(text.path)}
      onCancel={end}
      onCommit={(value) => {
        if (value !== text.value) {
          if (text.documentRevision !== undefined) documentText?.write(text.field, value, text.documentRevision, text.value);
          else onEditText?.(text.path, text.field, value);
        }
        end();
      }}
    />
  ) : words ? (
    <InlineWordsOverlay
      key={words.path.join('.')}
      edit={words}
      ask={asks(words.path)}
      toList={
        desk?.toList && getNodeAtPath(nodes, words.path)?.primitive === 'p'
          ? (children) => {
              desk.toList?.(words.path, children);
              end();
            }
          : undefined
      }
      onCancel={end}
      onCommit={(children) => {
        onEditWords?.(words.path, [...children, ...(words.tail ?? [])]);
        end();
      }}
    />
  ) : null;

  return { start, overlay, writing, place: () => again.current?.() };
}
