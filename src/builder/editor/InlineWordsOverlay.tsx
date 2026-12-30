'use client';

import React, { useEffect, useRef } from 'react';

import type { PmlNode } from '../../language';
import { DESK_SURFACE, EDIT_SURFACE } from './InlineTextOverlay';
import { ParagraphEditor } from './ParagraphEditor';

/** A paragraph's words opened for editing where they sit (post layouts E2). */
export interface InlineWordsEdit {
  path: number[];
  words: PmlNode[];
  /** What follows the words and is not words (a list item's nested list): kept as is, put back after them. */
  tail?: PmlNode[];
  rect: { top: number; left: number; width: number; height: number };
  font: React.CSSProperties;
  /** On the desk: where the press landed (null: at the end). Absent, not on the desk. */
  pressed?: { x: number; y: number } | null;
}

/**
 * Rich words edited in place (post layouts E2, owner 2026-11-16: "a text area (simple or WYSIWYG/rich based on the
 * type/kind) in place"): the panel's own words editor, laid over the paragraph in its own type, with its toolbar
 * floating above. Enter, Ctrl+Enter or clicking anywhere else keeps the words; Shift+Enter adds a line; Escape leaves
 * them as they were (2026-12-19: Enter used to split the words into a new line, unlike the one-line overlay beside it,
 * so a person pressing Enter to finish was left still editing). Keys stay inside, so typing never reaches the canvas
 * (Enter would select the section).
 */
export function InlineWordsOverlay({
  edit,
  onCommit,
  onCancel,
  ask,
  toList,
}: {
  edit: InlineWordsEdit;
  /** The desk's own: have the assistant write these words (what was typed is kept first), or make a list of them. */
  ask?: { label: string; onAsk: () => void };
  toList?: (children: PmlNode[]) => void;
  onCommit: (children: PmlNode[]) => void;
  onCancel: () => void;
}): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef<PmlNode[] | null>(null);
  const finished = useRef(false);
  const commit = useRef(onCommit);
  const cancel = useRef(onCancel);

  useEffect(() => {
    commit.current = onCommit;
    cancel.current = onCancel;
  });

  // One ending only. Keeping words nobody changed is the same as leaving them.
  const finish = useRef((keep: boolean) => {
    if (finished.current) return;
    finished.current = true;

    if (keep && latest.current) commit.current(latest.current);
    else cancel.current();
  });

  useEffect(() => {
    const away = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) finish.current(true);
    };

    document.addEventListener('mousedown', away, true);

    return () => document.removeEventListener('mousedown', away, true);
  }, []);

  const onDesk = edit.pressed !== undefined;

  return (
    <div
      ref={box}
      data-pml-writing=""
      // On the desk one goes on to the panel with the keyboard too: the words are kept before anything there acts on them.
      onBlur={onDesk ? (event) => event.relatedTarget && !event.currentTarget.contains(event.relatedTarget) && finish.current(true) : undefined}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      // Capture: Enter is taken before the words editor below would split the paragraph with it.
      onKeyDownCapture={(event) => {
        if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
          event.preventDefault();
          event.stopPropagation();
          finish.current(true);
        }
      }}
      onKeyDown={(event) => {
        event.stopPropagation();

        if (event.key === 'Escape') finish.current(false);
      }}
      style={{ ...edit.rect, height: undefined, minHeight: edit.rect.height, ...edit.font, ...(onDesk ? DESK_SURFACE : EDIT_SURFACE), position: 'absolute', zIndex: 20 }}
      className={onDesk ? undefined : 'rounded-sm outline outline-2 outline-offset-2 outline-[var(--site-accent)]'}
    >
      <ParagraphEditor
        words={edit.words}
        variant={onDesk ? 'desk' : 'inline'}
        autoFocus
        focusAt={edit.pressed ?? undefined}
        onChange={(children) => (latest.current = children)}
        extra={
          onDesk
            ? [
                ...(toList
                  ? [{
                      label: 'List',
                      run: () => {
                        if (finished.current) return;
                        finished.current = true;
                        toList(latest.current ?? edit.words);
                      },
                    }]
                  : []),
                ...(ask
                  ? [{
                      label: ask.label,
                      run: () => {
                        finish.current(true);
                        ask.onAsk();
                      },
                    }]
                  : []),
              ]
            : undefined
        }
      />
    </div>
  );
}
