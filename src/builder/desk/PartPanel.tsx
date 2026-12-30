'use client';

import React, { useState, type ReactNode } from 'react';

import { getNodeAtPath, updateNodeAtPath, type PmlNode } from '../../language';
import type { DocumentLayout } from '../document';
import { useCatalog } from '../editor/catalog';
import { instancePaths, partOf, reorder } from '../editor/layoutParts';
import { elementActions } from '../studio/elementActions';
import { plainName, showAs, SHOWN_AS, shownAs, wholePart } from './words';

const SLUG = /[^a-z0-9]+/g;

/** The lists people write; the others (cards, badges, steps) keep their own settings. */
const LIST_KINDS = [
  { key: 'bullet', label: 'A dot' },
  { key: 'numbered', label: 'A number' },
  { key: 'check', label: 'A tick' },
] as const;

/** What the chosen part is, in words: what one may do with it here, and what only the page does. */
function sentence(node: PmlNode, piece: boolean, template: boolean): string {
  if (piece && template) return 'Every post puts its own here. What stands there now is only an example.';
  if (piece) return 'It belongs to the post, and is the same wherever the post is shown.';
  if (['p', 'text', 'heading', 'rich_text', 'list_item', 'list', 'button', 'callout', 'blockquote', 'faq', 'faq_item'].includes(node.primitive ?? '')) return 'Write on the page itself. Here is how the part looks.';

  return 'Here is what it shows, and how it looks.';
}

/**
 * The panel's first part: the one thing that is chosen on the page. What is asked for every day stands open; everything
 * else a part can have is one press away, so nothing of the older studio is lost.
 */
export function PartPanel({
  nodes,
  path,
  layout,
  piece,
  template = false,
  change,
  select,
  onTakeOut,
  onNote,
  settings,
  fields,
}: {
  nodes: PmlNode[];
  path: number[];
  layout: DocumentLayout | null;
  /** Its words are the document's own (a post's title), not the design's. */
  piece: boolean;
  /** The page is a template: nobody's own words stand in it yet. */
  template?: boolean;
  change: (next: PmlNode[]) => void;
  select: (path: number[] | null) => void;
  onTakeOut: (path: number[], name: string) => void;
  /** Write a word for a colleague at this part; absent where nobody can. */
  onNote?: (path: number[]) => void;
  /** Everything else the part can have (its settings and its look). */
  settings: ReactNode;
  /** The document's own words this part shows, and a template part's settings. */
  fields: ReactNode;
}): React.JSX.Element | null {
  const catalog = useCatalog();
  const node = getNodeAtPath(nodes, path);
  const [naming, setNaming] = useState(false);
  const [more, setMore] = useState(false);
  if (!node) return null;

  const name = plainName(node, catalog);
  const as = piece ? null : shownAs(node);
  const up = reorder(nodes, layout, path, -1);
  const down = reorder(nodes, layout, path, 1);
  const parentPath = path.length > 1 ? wholePart(nodes, path.slice(0, -1)) : null;
  const parent = parentPath ? getNodeAtPath(nodes, parentPath) : null;
  const part = partOf(layout, node.part);
  const several = part?.kind === 'repeat' ? instancePaths(nodes, part.key) : [];
  const kind = node.primitive === 'list' ? LIST_KINDS.find((one) => one.key === (node.props?.type || 'bullet'))?.key : undefined;
  const words = kind !== undefined || ['p', 'text', 'heading', 'rich_text', 'list_item'].includes(node.primitive ?? '');
  const anchor = typeof node.props?.anchor === 'string' ? node.props.anchor : '';
  const mayBeNamed = !node.component && ['heading', 'p', 'rich_text', 'table', 'list', 'callout', 'faq', 'blockquote'].includes(node.primitive ?? '');

  const go = (step: { nodes: PmlNode[]; path: number[] } | null) => {
    if (!step) return;
    change(step.nodes);
    select(step.path);
  };
  const setAnchor = (value: string) => {
    const props: Record<string, unknown> = { ...(node.props ?? {}) };
    if (value === '') delete props.anchor;
    else props.anchor = value;
    change(updateNodeAtPath(nodes, path,{ ...node, props } as PmlNode));
    setNaming(false);
  };

  return (
    <>
      <h2 className="pd-h">{name}</h2>
      <p className="pd-sub">{sentence(node, piece, template)}</p>
      {fields ? <div style={{ marginTop: 14 }}>{fields}</div> : null}
      {as ? (
        <>
          <p className="pd-lab" id="pd-as">
            Show it as
          </p>
          <div className="pd-chips" role="group" aria-labelledby="pd-as">
            {SHOWN_AS.map((one) => (
              <button
                key={one.key}
                type="button"
                aria-pressed={one.key === as}
                onClick={() => {
                  const next = one.key === as ? null : showAs(nodes, path, one.key);
                  if (next) change(next);
                }}
              >
                {one.label}
              </button>
            ))}
          </div>
        </>
      ) : null}
      {kind ? (
        <>
          <p className="pd-lab" id="pd-kind">
            Each point has
          </p>
          <div className="pd-chips" role="group" aria-labelledby="pd-kind">
            {LIST_KINDS.map((one) => (
              <button key={one.key} type="button" aria-pressed={one.key === kind} onClick={() => one.key !== kind && change(updateNodeAtPath(nodes, path, { ...node, props: { ...(node.props ?? {}), type: one.key } } as PmlNode))}>
                {one.label}
              </button>
            ))}
          </div>
        </>
      ) : null}
      {!words && !as && !piece ? <div style={{ marginTop: 14 }}>{settings}</div> : null}
      {up || down ? (
        <>
          <p className="pd-lab" id="pd-where">
            Where
          </p>
          <div className="pd-acts" role="group" aria-labelledby="pd-where" style={{ marginTop: 0 }}>
            <button type="button" className="pd-btn" disabled={!up} onClick={() => go(up)}>
              Up
            </button>
            <button type="button" className="pd-btn" disabled={!down} onClick={() => go(down)}>
              Down
            </button>
          </div>
        </>
      ) : null}
      <div className="pd-rows">
        {parent && parentPath ? (
          <div className="pd-row">
            <div>
              <b>It stands in</b>
              <span className="pd-s">{plainName(parent, catalog)}</span>
            </div>
            <button type="button" className="pd-txt" onClick={() => select(parentPath)}>
              Choose all of it
            </button>
          </div>
        ) : null}
        {part && several.length > 0 ? (
          <div className="pd-row">
            <div>
              <b>{part.label}</b>
              <span className="pd-s">{several.length === 1 ? 'The only one' : `${several.length} of them on the page`}</span>
            </div>
            {part.starter && part.starter.length > 0 ? (
              <button type="button" className="pd-txt" onClick={() => go(elementActions.pasteAfter(nodes, path, { ...(part.starter as PmlNode[])[0], part: part.key }))}>
                One more
              </button>
            ) : null}
          </div>
        ) : null}
        {onNote ? (
          <div className="pd-row">
            <div>
              <b>A word for a colleague</b>
              <span className="pd-s">Only we see it</span>
            </div>
            <button type="button" className="pd-txt" onClick={() => onNote(path)}>
              Write
            </button>
          </div>
        ) : null}
        {mayBeNamed ? (
          <div className="pd-row">
            <div>
              <b>A name to link to</b>
              <span className="pd-s">{anchor ? `#${anchor}` : 'For “Read more below”'}</span>
            </div>
            {naming ? null : (
              <button type="button" className="pd-txt" onClick={() => setNaming(true)}>
                {anchor ? 'Change' : 'Give one'}
              </button>
            )}
            {naming ? (
              <form
                style={{ flexBasis: '100%' }}
                onSubmit={(event) => {
                  event.preventDefault();
                  const said = String(new FormData(event.currentTarget).get('anchor') ?? '').toLowerCase().replace(SLUG, '-').replace(/^-+|-+$/g, '');
                  setAnchor(/^[a-z]/.test(said) || said === '' ? said : `part-${said}`);
                }}
              >
                <label className="pd-s">
                  One or two short words
                  <input className="pd-field" name="anchor" defaultValue={anchor} autoFocus autoComplete="off" maxLength={60} />
                </label>
                <div className="pd-acts" style={{ marginTop: 8 }}>
                  <button type="submit" className="pd-btn">
                    Keep it
                  </button>
                  <button type="button" className="pd-txt" onClick={() => setNaming(false)}>
                    Leave it
                  </button>
                </div>
              </form>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className="pd-acts">
        {piece ? null : (
          <button type="button" className="pd-btn" onClick={() => go(elementActions.duplicate(nodes, path))}>
            Make a copy
          </button>
        )}
        <button type="button" className="pd-txt" onClick={() => onTakeOut(path, name)}>
          Take it out
        </button>
      </div>
      {words || as || piece ? (
        <details className="pd-more" onToggle={(event) => event.target === event.currentTarget && setMore(event.currentTarget.open)}>
          <summary>Everything else about it</summary>
          {more ? settings : null}
        </details>
      ) : null}
    </>
  );
}
