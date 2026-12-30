'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';

import type { PmlNode } from '../../language';
import type { PmlSite } from '../../renderer/PmlRenderer';
import type { DocumentPreview, EditableDocumentAdapter } from '../document';
import { useBuilderHost } from '../editor/host';
import { pathElement } from '../editor/pathElement';
import { PmlCanvas, type CanvasFrame } from '../editor/PmlCanvas';
import { beside } from './besideWords';
import { DESK_PAGE_STYLES } from './styles';

const MARK = 'data-pml-beside';
const SAYS = 'data-pml-beside-says';

/** Nothing changes while the two stand side by side: the page is only read. */
export function BesidePage({ now, next, was, will, id, adapter, site, frame, phone, natives }: {
  now: PmlNode[];
  next: PmlNode[];
  was: string;
  will: string;
  id: string;
  adapter: EditableDocumentAdapter;
  site: PmlSite;
  frame?: CanvasFrame;
  phone: boolean;
  natives: DocumentPreview['natives'];
}): React.JSX.Element {
  const host = useBuilderHost();
  const both = useMemo(() => beside(now, next), [now, next]);
  const [drawn, setDrawn] = useState<{ for: typeof both; page: DocumentPreview } | null>(null);
  const [failed, setFailed] = useState(false);
  const say = useRef(host.onError);
  const root = useRef<HTMLDivElement>(null);
  const brought = useRef<PmlNode[] | null>(null);
  useEffect(() => {
    say.current = host.onError;
  });

  useEffect(() => {
    let alive = true;
    adapter
      .preview(id, both.nodes)
      .then((page) => {
        if (!alive) return;
        setFailed(page.error !== null);
        if (page.error === null) setDrawn({ for: both, page });
      })
      .catch((error) => {
        if (!alive) return;
        setFailed(true);
        say.current(error);
      });

    return () => {
      alive = false;
    };
  }, [adapter, id, both]);

  const page = drawn?.for === both ? drawn.page : null;
  // The marks go on the parts as they are drawn, after the canvas has drawn them.
  useEffect(() => {
    const canvas = root.current;
    if (!canvas || !page) return;
    canvas.querySelectorAll(`[${MARK}]`).forEach((element) => { element.removeAttribute(MARK); element.removeAttribute(SAYS); });
    let first: Element | null = null;
    for (const mark of both.marks) {
      const element = pathElement(canvas.querySelector(`[data-pml-path="${mark.path.join('.')}"]`)) ?? (mark.path.length === 1 ? canvas.querySelector(`[data-pml-section="${mark.path[0]}"]`) : null);
      element?.setAttribute(MARK, mark.as);
      element?.setAttribute(SAYS, mark.as === 'was' ? was : will);
      first ??= element;
    }
    if (brought.current !== next) {
      brought.current = next;
      first?.scrollIntoView?.({ block: 'center' });
    }
  }, [page, both, was, will, next]);

  if (failed) return <div className="pd-say pd-warn" role="status"><b>The two cannot be shown side by side</b>Nothing on the page has changed.</div>;
  if (!page) return <div role="status" aria-label="Putting the two side by side"><div className="pd-bone" style={{ height: 120 }} /><div className="pd-bone" /><div className="pd-bone" style={{ width: '70%' }} /></div>;

  return (
    <div ref={root}>
      <style>{DESK_PAGE_STYLES}</style>
      <PmlCanvas
        bare
        locked
        nodes={both.nodes}
        compiled={page.tree}
        natives={page.natives ?? natives}
        site={site}
        frame={frame}
        viewport={phone ? 'mobile' : 'desktop'}
        selectedIndex={null}
        selectedPath={null}
        onSelectPath={() => undefined}
        onClearSelection={() => undefined}
        onSelect={() => undefined}
        onMove={() => undefined}
        onDelete={() => undefined}
      />
    </div>
  );
}
