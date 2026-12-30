'use client';

import { isBracketedExample } from '../../pml/examples';
import React, { useEffect, useRef, useState } from 'react';

import type { PmlNode } from '../../language';

/** Which prop a double-click edits. Rich text stays in the panel, where its toolbar is. */
export function inlineField(node: PmlNode | null): string | null {
  if (!node || node.component) return null;

  const props = (node.props ?? {}) as Record<string, unknown>;
  const field = node.primitive === 'heading' ? 'text' : node.primitive === 'button' ? 'label' : node.primitive === 'text' ? 'value' : null;

  return field !== null && typeof (props[field] ?? '') === 'string' && props.doc === undefined ? field : null;
}

/** Words as a reader sees them: runs of white space collapsed, the ends trimmed. */
const words = (value: string): string => value.replace(/\s+/g, ' ').trim();

/**
 * Which of a component's own props a double-click on `text` edits (post layouts E1, owner 2026-11-16: "double
 * clicking on any element with text"). Only words that ARE one prop's value map back: words fixed in the
 * component's design belong to every page that uses it, and words mixed from several props have no single
 * home, so both stay with the panel. Exactly one match or none: two props holding the same words are
 * ambiguous, and a guess would change the wrong one.
 */
export function componentTextField(node: PmlNode | null, text: string): string | null {
  if (!node?.component) return null;

  const said = words(text);

  if (said === '') return null;

  const props = (node.props ?? {}) as Record<string, unknown>;
  const matches = Object.keys(props).filter((key) => typeof props[key] === 'string' && words(props[key] as string) === said);

  return matches.length === 1 ? matches[0] : null;
}

/**
 * The surface every quick edit types on (owner 2026-11-16: "The quick edit text field should use an opaque background
 * (e.g. white) - currently looks broken when it overlaps adjacent elements"). Solid white with dark words, whatever
 * the section's colours: a see-through box let the words below show through wherever the edit grew over them, and the
 * page colour alone turned white words on a banner white on white. The element's own type (font, size, weight,
 * spacing, alignment) is kept, only the colours are the editor's.
 */
export const EDIT_SURFACE: React.CSSProperties = { background: '#ffffff', color: '#0f172a', boxShadow: '0 10px 30px -12px rgba(15, 23, 42, 0.45)' };

/**
 * On the desk (src/builder/desk) the words are written on the page as it is: the page makes room as they grow, so
 * nothing can show through and no box is drawn around them. The frame is the chosen part's own.
 */
export const DESK_SURFACE: React.CSSProperties = { background: '#FAFBFF', color: '#0f172a', outline: 'none' };

/** The desk's row of buttons above the words. */
export const DESK_TOOLS = 'absolute bottom-full left-0 z-10 mb-2 flex flex-wrap items-center gap-0.5 rounded-xl border border-black/10 bg-white px-1 shadow-md';
export const DESK_TOOL = 'min-h-[44px] min-w-[44px] whitespace-nowrap rounded-lg px-2.5 text-[15px] font-semibold outline-none hover:bg-[#EEF1FE] focus-visible:ring-2 focus-visible:ring-[#4361EE]';
export const DESK_TOOL_INK: React.CSSProperties = { color: '#2F47BD', fontFamily: 'Inter, Arial, sans-serif', letterSpacing: 'normal' };

export interface InlineEdit {
  /** On the desk: how many letters stand before the press (null: at the end). Absent, not on the desk. */
  caret?: number | null;
  path: number[];
  field: string;
  value: string;
  /** Set when the words are the document's own field (a post's title): the revision they were read at. */
  documentRevision?: string;
  rect: { top: number; left: number; width: number; height: number };
  font: React.CSSProperties;
}

/** The text styles an overlay copies, so typing looks exactly like the element it covers. */
export function fontOf(element: Element): React.CSSProperties {
  const css = getComputedStyle(element);

  return {
    fontFamily: css.fontFamily,
    fontSize: css.fontSize,
    fontWeight: css.fontWeight,
    lineHeight: css.lineHeight,
    letterSpacing: css.letterSpacing,
    textAlign: css.textAlign as React.CSSProperties['textAlign'],
    color: css.color,
  };
}

/**
 * Edit text where it sits: a text box laid exactly over the element, in the element's own type. Enter
 * or clicking away keeps the words, Escape leaves them as they were, and Shift+Enter adds a line.
 */
export function InlineTextOverlay({
  edit,
  onCommit,
  onCancel,
  ask,
}: {
  edit: InlineEdit;
  /** The desk's own: have the assistant write these words; what was typed is kept first. */
  ask?: { label: string; onAsk: () => void };
  onCommit: (value: string) => void;
  onCancel: () => void;
}): React.JSX.Element {
  const box = useRef<HTMLTextAreaElement>(null);
  // A template's example words are a placeholder (owner 2026-11-17): the box opens empty with them shown, so what is
  // typed replaces them in one go and never mixes with them; left empty, they stay (the slot is still unfilled).
  const example = isBracketedExample(edit.value);
  const [value, setValue] = useState(example ? '' : edit.value);
  const finished = useRef(false);

  // One ending only: Enter must not depend on a blur, which never fires in an unfocused window.
  const finish = (keep: boolean) => {
    if (finished.current) return;

    finished.current = true;

    if (keep && !(example && value.trim() === '')) onCommit(value);
    else onCancel();
  };

  useEffect(() => {
    const el = box.current;
    if (!el) return;

    el.focus();
    // One press on the desk puts the pen where it landed; selecting everything would lose it all to the first letter.
    if (edit.caret === undefined) el.select();
    else el.setSelectionRange(edit.caret ?? el.value.length, edit.caret ?? el.value.length);
    // Only as it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const onDesk = edit.caret !== undefined;

  // The box grows with the words (never below the element's own height), so nothing typed is ever clipped.
  useEffect(() => {
    const el = box.current;

    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(edit.rect.height, el.scrollHeight)}px`;
  }, [value, edit.rect.height]);

  const field = (
    <textarea
      ref={box}
      aria-label="Edit this text"
      // One row, so the height measured below starts at one line (a textarea's default of two left an empty line).
      rows={1}
      value={value}
      placeholder={example ? edit.value.trim() : undefined}
      onChange={(event) => setValue(event.target.value)}
      onClick={(event) => event.stopPropagation()}
      onBlur={() => finish(true)}
      onKeyDown={(event) => {
        event.stopPropagation();

        if (event.key === 'Escape') finish(false);

        if (event.key === 'Enter' && !event.shiftKey) {
          event.preventDefault();
          finish(true);
        }
      }}
      style={
        onDesk
          ? { ...edit.font, ...DESK_SURFACE, display: 'block', width: '100%', resize: 'none', overflow: 'hidden', padding: 0, border: 0 }
          : { ...edit.rect, ...edit.font, ...EDIT_SURFACE, position: 'absolute', zIndex: 20, resize: 'none', overflow: 'hidden', padding: 0, border: 0 }
      }
      className={onDesk ? undefined : 'rounded-sm outline outline-2 outline-offset-2 outline-[var(--site-accent)]'}
    />
  );

  if (!onDesk) return field;

  return (
    <div data-pml-writing="" style={{ position: 'absolute', zIndex: 20, top: edit.rect.top, left: edit.rect.left, width: edit.rect.width }} onClick={(event) => event.stopPropagation()}>
      {ask ? (
        <div role="toolbar" aria-label="These words" className={DESK_TOOLS}>
          {/* Pressed before the box loses its place, so what was typed is kept and the ask is about it. */}
          <button
            type="button"
            className={DESK_TOOL}
            style={DESK_TOOL_INK}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              finish(true);
              ask.onAsk();
            }}
          >
            {ask.label}
          </button>
        </div>
      ) : null}
      {field}
    </div>
  );
}
