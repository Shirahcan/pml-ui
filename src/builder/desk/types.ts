import type { ReactNode } from 'react';

import type { PmlNode } from '../../language';
import type { DocumentPreflight } from '../document';
import type { PageEditorControls } from '../editor/PageEditor';

/** The four parts of the panel beside the page. The middle one has the document's own name (Post, Email, Page, Template). */
export type DeskTab = 'part' | 'document' | 'check' | 'assistant';

/** What is chosen on the page now. */
export interface DeskChosen {
  path: number[];
  node: PmlNode;
  /** In plain words: "A title", "Words", "The picture on top". */
  name: string;
}

/** What the host may do with the desk, besides everything an editor offers. */
export interface DeskControls extends PageEditorControls {
  /** The part of the panel that is open, and a way to open another. */
  shown: DeskTab;
  show: (part: DeskTab) => void;
  chosen: DeskChosen | null;
  choose: (path: number[] | null) => void;
  /** The page as somebody with a phone gets it. */
  phone: boolean;
  setPhone: (phone: boolean) => void;
  /** Open "Add something": what is picked comes under the chosen part, or at the end. */
  add: () => void;
  /** Put parts the host has made (a post brought into a newsletter) under the chosen part, or at the end; the first of them is chosen. */
  putIn: (parts: PmlNode[]) => void;
  /** What the checks said last; null until they ran on these words. */
  scan: DocumentPreflight | null;
  /** When the words were last kept with us; null before the first change. */
  keptAt: Date | null;
  /** The last words did not reach us and stand only in this window. The desk says so and keeps them once there is a connection. */
  notKept: boolean;
  /** The document's own words or settings, by name, in the panel's first part (a post's title and its picture). */
  openFields: (fields: readonly string[], name: string, says?: string) => void;
}

/**
 * The desk (Growth for the admin, approved by the owner 2026-12-29): the page whole in the middle, and beside it, never
 * over it, ONE panel with four parts. One writes on the page itself. The same editor underneath: how a page is kept, its
 * checks, its undo and its versions do not change. A host that gives no desk keeps the studio it has.
 */
export interface DeskOptions {
  /** The middle part: its name, and what the host shows in it. */
  document: { label: string; render: (desk: DeskControls) => ReactNode };
  check: { label?: string; render: (desk: DeskControls) => ReactNode };
  /** The assistant's part, by its name; absent where there is none. */
  assistant?: { label: string; render: (desk: DeskControls) => ReactNode };
  /** Above the page, inside its column: a word about what just happened. */
  bar?: (desk: DeskControls) => ReactNode;
  /** The part that is open first. */
  first?: DeskTab;
  /** The page is only read: somebody else is writing in it, or an earlier one is shown. */
  readOnly?: boolean;
  /** The panel is only the document's part: there is one thing to know, and nothing to choose between. */
  alone?: boolean;
  /**
   * The page as it would be (an assistant's words nobody took yet, an earlier version): every part that differs stands
   * twice, with these words above each. The page is only read meanwhile, and nothing is kept. `first`: that other page
   * is the older one, so it stands before the words of now.
   */
  beside?: { nodes: PmlNode[]; was?: string; will?: string; first?: boolean } | null;
  /** This is a template: the grey line under a part (what belongs in it) is written in the panel. Everywhere else it is only read. */
  template?: boolean;
  /** While the page opens, and when it did not. */
  opening?: ReactNode;
  notOpened?: (again: () => void) => ReactNode;
}
