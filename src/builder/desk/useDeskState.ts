'use client';

import { useCallback, useState } from 'react';

import type { PmlNode } from '../../language';
import type { DeskOptions, DeskTab } from './types';

/** The document's own words, opened in the panel's first part from outside the design (a post's title above the page). */
export interface OwnFields {
  names: readonly string[];
  name: string;
  says?: string;
}

/** What only the desk has to remember: which part of the panel is open, how the page is shown, what was just taken out. */
export function useDeskState(desk: DeskOptions | undefined, editor: { saving: boolean; dirty: boolean }, nodes: PmlNode[]) {
  const [shown, setShown] = useState<DeskTab>(desk?.first ?? 'document');
  const [phone, setPhone] = useState(false);
  const [own, setOwn] = useState<OwnFields | null>(null);
  const [adding, setAdding] = useState(false);
  // Said until the page changes again: the tree as it stood right after, so any other change ends it.
  const [out, setOut] = useState<{ name: string; after: PmlNode[] } | null>(null);
  const [wasSaving, setWasSaving] = useState(false);
  const [keptAt, setKeptAt] = useState<Date | null>(null);

  if (editor.saving !== wasSaving) {
    setWasSaving(editor.saving);
    if (wasSaving && !editor.dirty) setKeptAt(new Date());
  }

  const show = useCallback((part: DeskTab) => {
    setShown(part);
    setOwn(null);
  }, []);

  /** Something was chosen on the page: its part opens, unless the assistant is being asked, which then means that part. */
  const chosen = useCallback(() => {
    setOwn(null);
    setShown((now) => (now === 'assistant' ? now : 'part'));
  }, []);

  return {
    shown,
    show,
    chosen,
    phone,
    setPhone,
    own,
    openFields: (names: readonly string[], name: string, says?: string) => {
      setOwn({ names, name, says });
      setShown('part');
    },
    adding,
    setAdding,
    out: out && sameTree(out.after, nodes) ? out : null,
    setOut,
    keptAt,
  };
}

/** The editor may give a tree its missing ids on the way in, so the lists are compared part by part. */
function sameTree(a: PmlNode[], b: PmlNode[]): boolean {
  return a === b || (a.length === b.length && a.every((node, index) => node === b[index]));
}
