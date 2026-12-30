'use client';

import React, { useEffect, useRef, type ReactNode } from 'react';

import { DESK_STYLES } from './styles';
import type { DeskOptions, DeskTab } from './types';

/** The page and, beside it, the panel with its four parts. Below the page where there is no room beside it. */
export function DeskFrame({
  desk,
  shown,
  show,
  phone,
  email = false,
  bar,
  page,
  side,
  chosenKey,
}: {
  desk: DeskOptions;
  shown: DeskTab;
  show: (part: DeskTab) => void;
  phone: boolean;
  /** An email is a letter, as wide as inboxes show one. */
  email?: boolean;
  bar?: ReactNode;
  page: ReactNode;
  side: ReactNode;
  /** Changes with what is chosen: the panel begins at its top again. */
  chosenKey: string;
}): React.JSX.Element {
  const panel = useRef<HTMLElement>(null);
  const parts: { key: DeskTab; label: string }[] = [
    { key: 'part', label: 'Part' },
    { key: 'document', label: desk.document.label },
    { key: 'check', label: desk.check.label ?? 'Check' },
    ...(desk.assistant ? [{ key: 'assistant' as const, label: desk.assistant.label }] : []),
  ];

  useEffect(() => {
    if (panel.current) panel.current.scrollTop = 0;
  }, [chosenKey, shown]);

  return (
    <div className="pd">
      <style>{DESK_STYLES}</style>
      <div className="pd-desk">
        <div className="pd-zone">
          <div className="pd-bar">{bar}</div>
          <div className={`pd-paper${email ? ' pd-letter' : ''}${phone ? ' pd-phone' : ''}`}>{page}</div>
        </div>
        <aside ref={panel} className="pd-side" aria-label="The panel" data-builder-keep-panel="">
          {desk.alone ? null : (
            <div className="pd-kinds" role="group" aria-label="The parts of the panel">
              {parts.map((one) => (
                <button key={one.key} type="button" aria-pressed={one.key === shown} onClick={() => show(one.key)}>
                  {one.label}
                </button>
              ))}
            </div>
          )}
          {side}
        </aside>
      </div>
    </div>
  );
}
