'use client';

import React, { useRef, useState } from 'react';

import { isCommentNode, moveTopLevel, type PmlNode } from '../../language';
import { useCatalog } from '../editor/catalog';
import { reorder } from '../editor/layoutParts';
import { shortly } from './words';

/** The order of the parts: drag one, or use the arrows. Each is told by its first words. */
export function OrderPanel({ nodes, change, onDone }: { nodes: PmlNode[]; change: (next: PmlNode[]) => void; onDone: () => void }): React.JSX.Element {
  const catalog = useCatalog();
  const [over, setOver] = useState<number | null>(null);
  const held = useRef<number | null>(null);
  const [said, setSaid] = useState('');
  const parts = nodes.map((node, index) => ({ node, index })).filter(({ node }) => !isCommentNode(node));

  const step = (index: number, by: -1 | 1, name: string) => {
    const moved = reorder(nodes, null, [index], by);
    if (!moved) return;
    change(moved.nodes);
    setSaid(`${name} is now ${parts.filter((part) => part.index <= moved.path[0]).length} of ${parts.length}`);
  };

  return (
    <>
      <h2 className="pd-h">The order of the parts</h2>
      <p className="pd-sub">Drag one, or use the arrows.</p>
      <div className="pd-rows" role="list" aria-label="The parts, in their order">
        {parts.map(({ node, index }, nth) => {
          const name = shortly(node, catalog);

          return (
            <div
              key={node.uid ?? index}
              role="listitem"
              className="pd-row"
              draggable
              style={{ cursor: 'grab', flexWrap: 'nowrap', background: over === index ? '#EEF1FE' : undefined }}
              onDragStart={(event) => {
                held.current = index;
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/plain', name);
              }}
              onDragOver={(event) => {
                if (held.current === null) return;
                event.preventDefault();
                if (over !== index) setOver(index);
              }}
              onDragEnd={() => {
                held.current = null;
                setOver(null);
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (held.current !== null && held.current !== index) change(moveTopLevel(nodes, held.current, index));
                held.current = null;
                setOver(null);
              }}
            >
              <div>
                <b>{name}</b>
              </div>
              <button type="button" className="pd-ic" aria-label={`${name}: up`} disabled={nth === 0} onClick={() => step(index, -1, name)}>
                ↑
              </button>
              <button type="button" className="pd-ic" aria-label={`${name}: down`} disabled={nth === parts.length - 1} onClick={() => step(index, 1, name)}>
                ↓
              </button>
            </div>
          );
        })}
      </div>
      <p role="status" className="sr-only">
        {said}
      </p>
      <div className="pd-acts">
        <button type="button" className="pd-btn pd-go" onClick={onDone}>
          Done
        </button>
      </div>
    </>
  );
}
