'use client';

import { useCallback, useRef, useState } from 'react';

import type { PmlNode } from '../../language';

const LIMIT = 50;
/** Changes this close together (typing a word) are one step, so undo does not go letter by letter. */
const SAME_STEP_MS = 800;

/**
 * One of the document's own text fields (a post's title, line under the title), changed in place on the canvas
 * (2026-12-19). It lives in the document, not the design tree, so undoing it writes `before` back to the field.
 */
export interface FieldStep {
  field: string;
  before: string;
  after: string;
}

type Entry = PmlNode[] | FieldStep;

/** What an undo or redo brings back: a whole tree to show, or one field's words to write. */
export type HistoryStep = { kind: 'tree'; nodes: PmlNode[] } | { kind: 'field'; field: string; value: string };

const isField = (entry: Entry): entry is FieldStep => !Array.isArray(entry);

/**
 * Undo and redo for the page tree (PML v2 S4-01). Each entry is a whole tree: they share their
 * unchanged branches, so this stays cheap, and the tree is what autosave already writes, so undoing
 * simply saves the earlier tree. A field edited in place is a step of its own, in the same order as the design's
 * (2026-12-19: it used to bypass the history, so Undo could not take back a title typed on the canvas).
 */
export function useEditHistory() {
  const past = useRef<Entry[]>([]);
  const future = useRef<Entry[]>([]);
  const lastChange = useRef(0);
  const [depth, setDepth] = useState({ past: 0, future: 0 });

  const sync = useCallback(() => setDepth({ past: past.current.length, future: future.current.length }), []);

  /** Call with the tree as it was, just before a change. */
  const record = useCallback(
    (before: PmlNode[]) => {
      const now = Date.now();

      if (now - lastChange.current > SAME_STEP_MS) {
        past.current = [...past.current, before].slice(-LIMIT);
      }

      lastChange.current = now;
      future.current = [];
      sync();
    },
    [sync],
  );

  /** Call once a field edited in place has saved. Always its own step: it was typed and finished as one act. */
  const recordField = useCallback(
    (step: FieldStep) => {
      past.current = [...past.current, step].slice(-LIMIT);
      lastChange.current = 0;
      future.current = [];
      sync();
    },
    [sync],
  );

  /** What to go back to, or null when there is none. */
  const undo = useCallback(
    (current: PmlNode[]): HistoryStep | null => {
      const previous = past.current[past.current.length - 1];

      if (previous === undefined) return null;

      past.current = past.current.slice(0, -1);
      future.current = [...future.current, isField(previous) ? previous : current];
      lastChange.current = 0;
      sync();

      return isField(previous) ? { kind: 'field', field: previous.field, value: previous.before } : { kind: 'tree', nodes: previous };
    },
    [sync],
  );

  const redo = useCallback(
    (current: PmlNode[]): HistoryStep | null => {
      const next = future.current[future.current.length - 1];

      if (next === undefined) return null;

      future.current = future.current.slice(0, -1);
      past.current = [...past.current, isField(next) ? next : current];
      lastChange.current = 0;
      sync();

      return isField(next) ? { kind: 'field', field: next.field, value: next.after } : { kind: 'tree', nodes: next };
    },
    [sync],
  );

  /**
   * Forget every step. For when the tree on screen is replaced by one from elsewhere ("Load the latest", a reload,
   * another document): undo would otherwise bring back trees the author chose to throw away, and save them.
   */
  const clear = useCallback(() => {
    past.current = [];
    future.current = [];
    lastChange.current = 0;
    sync();
  }, [sync]);

  return { record, recordField, undo, redo, clear, canUndo: depth.past > 0, canRedo: depth.future > 0 };
}
