'use client';

import React, { useEffect, useRef, type ReactNode } from 'react';

import { getNodeAtPath, pieceOf, removeNodeAtPath, updateNodeAtPath, type PmlNode, type ProfilePieces } from '../../language';
import type { PmlSite } from '../../renderer/PmlRenderer';
import type { DocumentFieldGroup, DocumentLayout, EditableDocumentAdapter } from '../document';
import { DocumentFieldsPanel } from '../editor/DocumentFieldsPanel';
import { useBuilderHost } from '../editor/host';
import type { PageEditorHostPanel, PageEditorPanel, PageEditorProps } from '../editor/PageEditor';
import { PieceFieldsPanel } from '../editor/PieceFields';
import { PmlCanvas, type CanvasFrame } from '../editor/PmlCanvas';
import { PmlSettings } from '../editor/PmlSettings';
import type { useDocumentEditor } from '../editor/useDocumentEditor';
import type { useStudioComments } from '../editor/useStudioComments';
import type { QuickEditOptions } from '../editor/useQuickEdit';
import { VersionsPanel } from '../editor/VersionsPanel';
import { AddSomething } from './AddSomething';
import { BesidePage } from './BesidePage';
import { DeskFrame } from './DeskFrame';
import { GuideField, useGuideLines } from './guides';
import { OrderPanel } from './OrderPanel';
import { PartPanel } from './PartPanel';
import type { DeskControls, DeskOptions } from './types';
import type { useDeskState } from './useDeskState';
import { plainName, putUnder, toList } from './words';

/** A point of a list written as words keeps them as words: its older title and text are the same words, and go. */
function withWords(node: PmlNode, children: PmlNode[]): PmlNode {
  if (node.primitive !== 'list_item' || !node.props || !children.some((child) => child.primitive !== 'list')) return { ...node, children };
  const { title: _title, text: _text, ...props } = node.props as Record<string, unknown>;

  return { ...node, props, children } as PmlNode;
}

/**
 * The desk on a document that is open: the page in the middle as its reader gets it, and beside it what may be done with
 * the part that is chosen, with the whole, what the checks say, and the assistant.
 */
export function DeskStage({
  desk,
  controls,
  state,
  editor,
  comments,
  id,
  adapter,
  email,
  site,
  frame,
  layout,
  pieces,
  partGroup,
  documentText,
  selectedPath,
  selectPath,
  asked,
  leaveAsked,
  fieldGroups,
  hostPanels,
  aside,
  fieldSaved,
  unavailable,
  locked,
  onAsk,
  canAsk,
  notice,
  above,
  below,
}: {
  desk: DeskOptions;
  controls: DeskControls;
  state: ReturnType<typeof useDeskState>;
  editor: ReturnType<typeof useDocumentEditor>;
  comments: ReturnType<typeof useStudioComments>;
  id: string;
  adapter: EditableDocumentAdapter;
  email: boolean;
  site: PmlSite;
  frame?: CanvasFrame;
  layout: DocumentLayout | null;
  pieces: ProfilePieces;
  /** The settings of the template part that is chosen, when it has any. */
  partGroup: DocumentFieldGroup | null;
  documentText: QuickEditOptions['documentText'];
  selectedPath: number[] | null;
  selectPath: (path: number[] | null) => void;
  /** What the host opened in the document's part (a group of fields, the order, earlier versions, a panel of its own). */
  asked: PageEditorPanel | null;
  leaveAsked: () => void;
  fieldGroups: DocumentFieldGroup[];
  hostPanels: PageEditorHostPanel[];
  aside?: ReactNode;
  fieldSaved: (name: string) => void;
  unavailable: readonly string[];
  locked: boolean;
  onAsk: PageEditorProps['onAskAssistant'];
  canAsk: PageEditorProps['canAskAssistant'];
  notice?: ReactNode;
  above?: ReactNode;
  below?: ReactNode;
}): React.JSX.Element {
  const host = useBuilderHost();
  const { nodes, change } = editor;
  const beside = desk.beside ?? null;
  const reading = locked || desk.readOnly === true || beside !== null;
  const chosen = controls.chosen;
  // What was just added is brought into view once the page has drawn it.
  const bring = useRef(false);
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!bring.current) return;
    bring.current = false;
    stage.current?.querySelector('[data-pml-room]')?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }, [editor.compiled]);
  useGuideLines(stage, nodes, `${selectedPath?.join('.') ?? ''}|${state.phone}|${editor.saving}`, beside === null, desk.template === true);
  // Back on the net: what stood only here is kept with us at once.
  const waits = editor.notKept;
  const keep = useRef(editor.flush);
  useEffect(() => {
    keep.current = editor.flush;
  });
  useEffect(() => {
    if (!waits) return;
    const back = () => void keep.current();
    window.addEventListener('online', back);

    return () => window.removeEventListener('online', back);
  }, [waits]);

  const select = (path: number[] | null) => {
    selectPath(path);
    if (path) state.chosen();
    leaveAsked();
  };
  const takeOut = (path: number[], name: string) => {
    const after = removeNodeAtPath(nodes, path);
    change(after);
    selectPath(null);
    state.setOut({ name, after });
  };
  const add = (node: PmlNode) => {
    const placed = putUnder(nodes, selectedPath, node);
    change(placed.nodes);
    select(placed.path);
    bring.current = true;
  };
  const askAbout = (path: number[]) => {
    const node = getNodeAtPath(nodes, path);
    if (!node || !onAsk) return;
    selectPath(path);
    state.show('assistant');
    onAsk({ kind: 'write', path, node, label: plainName(node, editor.studioComponents) });
  };

  const partSide = () => {
    if (state.own && adapter.fields) {
      return (
        <>
          <h2 className="pd-h">{state.own.name}</h2>
          {state.own.says ? <p className="pd-sub">{state.own.says}</p> : null}
          <div style={{ marginTop: 14 }}>
            <DocumentFieldsPanel key={state.own.names.join(',')} id={id} fields={adapter.fields} session={editor.session} only={state.own.names} label={state.own.name} onSaved={fieldSaved} />
          </div>
        </>
      );
    }
    if (!chosen || !selectedPath) {
      return (
        <>
          <h2 className="pd-h">Nothing is chosen</h2>
          <p className="pd-sub">Press something on the page to change it.</p>
        </>
      );
    }
    if (reading) {
      return (
        <>
          <h2 className="pd-h">{chosen.name}</h2>
          <p className="pd-sub">The page is only shown now. Nothing on it can be changed.</p>
        </>
      );
    }
    const node = chosen.node;
    const piece = pieceOf(pieces, node) !== undefined;

    return (
      <PartPanel
        key={typeof node.uid === 'string' ? node.uid : selectedPath.join('.')}
        nodes={nodes}
        path={selectedPath}
        layout={layout}
        piece={piece}
        template={desk.template}
        change={change}
        select={select}
        onTakeOut={takeOut}
        onNote={comments.canAdd ? comments.add : undefined}
        fields={
          desk.template || (adapter.fields && (partGroup || piece)) ? (
            <div className="space-y-4">
              {desk.template ? <GuideField nodes={nodes} path={selectedPath} change={change} /> : null}
              {adapter.fields && partGroup ?<DocumentFieldsPanel key={`${id}:${partGroup.key}`} id={id} fields={adapter.fields} session={editor.session} group={partGroup.key} label={partGroup.label} onSaved={fieldSaved} /> : null}
              {adapter.fields ? <PieceFieldsPanel node={node} pieces={pieces} id={id} fields={adapter.fields} session={editor.session} onSaved={fieldSaved} /> : null}
            </div>
          ) : null
        }
        settings={
          <PmlSettings
            node={node}
            pageNodes={nodes}
            onChange={(next) => change(updateNodeAtPath(nodes, selectedPath, next))}
            canDelete={false}
            onDelete={() => undefined}
          />
        }
      />
    );
  };

  const documentSide = () => {
    const back = (
      <div className="pd-acts">
        <button type="button" className="pd-txt" onClick={leaveAsked}>
          Go back
        </button>
      </div>
    );
    if (asked === 'layers') return <OrderPanel nodes={nodes} change={change} onDone={leaveAsked} />;
    if (asked === 'versions' && adapter.versions) {
      return (
        <>
          <h2 className="pd-h">Earlier words</h2>
          <div style={{ marginTop: 14 }}>
            <VersionsPanel id={id} port={adapter.versions} noun={desk.document.label.toLowerCase()} onRestore={editor.restoreVersion} changing={editor.dirty || editor.saving} compareWith={{ nodes, compiled: editor.compiled, natives: editor.natives, site, frame }} />
          </div>
          {back}
        </>
      );
    }
    const hosted = asked?.startsWith('host:') ? hostPanels.find((one) => `host:${one.key}` === asked) : undefined;
    if (hosted) {
      return (
        <>
          <h2 className="pd-h">{hosted.title}</h2>
          <div style={{ marginTop: 14 }}>{hosted.render(controls)}</div>
          {back}
        </>
      );
    }
    const group = asked?.startsWith('group:') ? fieldGroups.find((one) => `group:${one.key}` === asked) : undefined;
    if (adapter.fields && (group || asked === 'details')) {
      return (
        <>
          <h2 className="pd-h">{group ? group.label : 'Everything about it'}</h2>
          <div style={{ marginTop: 14 }} className="space-y-4">
            {group && group.key !== fieldGroups[0]?.key ? null : aside}
            <DocumentFieldsPanel key={group?.key ?? 'all'} id={id} fields={adapter.fields} session={editor.session} group={group?.key} label={group?.label ?? 'Everything about it'} onSaved={fieldSaved} />
          </div>
          {back}
        </>
      );
    }

    return desk.document.render(controls);
  };

  const said = state.out ? (
    <div className="pd-say pd-ok" role="status">
      {state.out.name === 'Words' ? 'The words are taken out.' : 'It is taken out.'}{' '}
      <button type="button" className="pd-txt" onClick={editor.undoEdit}>
        Put {state.out.name === 'Words' ? 'them' : 'it'} back
      </button>
    </div>
  ) : null;
  const broken = editor.previewError ? (
    <div className="pd-say pd-warn" role="status">
      <b>{editor.compiled ? 'This page is shown as it last could be' : 'The page cannot be shown'}</b>
      {editor.previewError.message}
    </div>
  ) : null;
  const kept = waits ? (
    <div className="pd-say pd-warn" role="status">
      <b>{navigator.onLine ? 'Your last words are not kept yet. Go on writing' : 'No connection. Go on writing'}</b>
      Your words stay in this window{navigator.onLine ? '.' : ', and are kept with us as soon as you are back.'} Do not close it.{' '}
      <button type="button" className="pd-txt" disabled={editor.saving} onClick={() => void editor.flush()}>
        Try now
      </button>
    </div>
  ) : null;
  const bar = desk.bar?.(controls);

  return (
    <div ref={stage}>
      <DeskFrame
        desk={desk}
        shown={state.shown}
        show={(part) => {
          state.show(part);
          leaveAsked();
        }}
        phone={state.phone}
        email={email}
        chosenKey={`${selectedPath?.join('.') ?? ''}|${asked ?? ''}|${state.own?.name ?? ''}`}
        bar={kept || said || broken || bar || notice ? <>{kept}{said}{broken}{bar}{notice}</> : null}
        page={
          <>
            {above}
            {beside ? (
              <BesidePage now={beside.first ? beside.nodes : nodes} next={beside.first ? nodes : beside.nodes} was={beside.was ?? 'As it is now'} will={beside.will ?? 'As it would be'} id={id} adapter={adapter} site={site} frame={frame} phone={state.phone} natives={editor.natives} />
            ) : (
            <PmlCanvas
              bare
              locked={reading}
              nodes={nodes}
              compiled={editor.compiled}
              natives={editor.natives}
              site={site}
              frame={frame}
              viewport={state.phone ? 'mobile' : 'desktop'}
              selectedIndex={selectedPath ? selectedPath[0] : null}
              selectedPath={selectedPath}
              onSelectPath={comments.pickOr(select)}
              onClearSelection={() => comments.pickOr(select)(null)}
              onSelect={(index) => comments.pickOr(select)(index === null ? null : [index])}
              onMove={() => undefined}
              onDelete={(index) => change(removeNodeAtPath(nodes, [index]))}
              overlay={comments.layer}
              desk={{
                writing: {
                  toList: (path, words) => {
                    const next = toList(nodes, path, words);
                    if (next) change(next);
                    else host.onError(new Error('A list cannot stand here. The words are as they were.'));
                  },
                  ask: onAsk ? { label: 'Write it for me', onAsk: askAbout, may: (path) => { const node = getNodeAtPath(nodes, path); return node !== null && (canAsk?.(node, path) ?? pieceOf(pieces, node) === undefined); } } : undefined,
                },
                under: reading ? undefined : (
                  <button type="button" className="pd-plus" onClick={() => state.setAdding(true)}>
                    + Add something here
                  </button>
                ),
              }}
              quickEditAll
              documentText={documentText}
              onEditText={(path, field, value) => {
                const node = getNodeAtPath(nodes, path);
                if (node) change(updateNodeAtPath(nodes, path, { ...node, props: { ...(node.props ?? {}), [field]: value } }));
              }}
              onEditWords={(path, children) => {
                const node = getNodeAtPath(nodes, path);
                if (node) change(updateNodeAtPath(nodes, path, withWords(node, children)));
              }}
            />
            )}
            {reading || selectedPath ? null : (
              <button type="button" className="pd-plus" style={{ marginTop: 14 }} onClick={() => state.setAdding(true)}>
                + Add something at the end
              </button>
            )}
            {below}
          </>
        }
        side={
          desk.alone ? desk.document.render(controls) : state.shown === 'part' ? partSide() : state.shown === 'document' ? documentSide() : state.shown === 'check' ? desk.check.render(controls) : desk.assistant?.render(controls)
        }
      />
      <AddSomething open={state.adding} under={selectedPath !== null} existing={nodes} unavailable={unavailable} onAdd={add} onClose={() => state.setAdding(false)} />
    </div>
  );
}
