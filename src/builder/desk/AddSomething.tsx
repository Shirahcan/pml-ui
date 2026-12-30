'use client';

import React, { useMemo, useState } from 'react';

import { PML_CATALOG, PML_CATALOG_BY_NAME, PML_SECTIONS, PROFILE_PIECES, type PmlNode } from '../../language';
import { useCatalog, useDocumentPieces } from '../editor/catalog';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/overlays';
import { DESK_WINDOW_STYLES } from './styles';
import { plainEntry } from './words';

interface Entry {
  key: string;
  name: string;
  says: string;
  /** Other words one may look for it by. */
  also: string;
  node: () => PmlNode;
  taken: boolean;
}

/** The nine that are used, in the order of use. The rest is one press away. */
const NINE: { of: string[]; name?: string; says: string; node?: PmlNode }[] = [
  { of: ['p'], says: 'Write', node: { primitive: 'p', children: [{ primitive: 'text', props: { value: 'Write here.' } }] } as PmlNode },
  { of: ['heading'], says: 'Starts a new part', node: { primitive: 'heading', props: { text: 'A new title', level: '2' } } as PmlNode },
  { of: ['image'], says: 'Yours or ours' },
  { of: ['list'], says: 'Points or numbers', node: { primitive: 'list', props: { type: 'bullet' }, children: ['The first point', 'The second point'].map((value) => ({ primitive: 'list_item', children: [{ primitive: 'text', props: { value } }] })) } as PmlNode },
  { of: ['table'], says: 'Amounts, times' },
  { of: ['button'], says: 'Leads somewhere' },
  { of: ['callout'], says: 'What must not be missed', node: { primitive: 'callout', props: { tone: 'info' }, children: [{ primitive: 'p', children: [{ primitive: 'text', props: { value: 'What must not be missed.' } }] }] } as PmlNode },
  { of: ['faq'], name: 'Questions', says: 'With short answers' },
  { of: ['post_cta', 'cta_banner'], says: 'Leads to a consultant' },
];

/** Pieces nobody adds by hand (see PmlAddSectionDialog, where the same two are left out). */
const NEVER = new Set(['post_header', 'post_related']);
const PIECES: ReadonlySet<string> = new Set(Object.values(PROFILE_PIECES).flatMap((pieces) => Object.keys(pieces)));

const copyOf = (node: PmlNode): PmlNode => JSON.parse(JSON.stringify(node)) as PmlNode;

/**
 * "Add something": nine things in plain words, the ones this team kept, and everything there is. It says where the new
 * part comes, and what the page may not hold is not offered.
 */
export function AddSomething({
  open,
  under,
  existing,
  unavailable,
  onAdd,
  onClose,
}: {
  open: boolean;
  /** Whether it comes under a chosen part; otherwise at the end. */
  under: boolean;
  existing: PmlNode[];
  unavailable: readonly string[];
  onAdd: (node: PmlNode) => void;
  onClose: () => void;
}): React.JSX.Element {
  const kept = useCatalog();
  const pieces = useDocumentPieces();
  const [show, setShow] = useState<'nine' | 'kept' | 'all'>('nine');
  const [look, setLook] = useState('');

  const { nine, ours, all } = useMemo(() => {
    const refused = new Set(unavailable);
    const there = new Set(existing.map((node) => node.component ?? node.primitive));
    const may = (name: string) => !refused.has(name) && (!PIECES.has(name) || pieces.includes(name)) && !NEVER.has(name);
    const entry = (name: string): Entry => {
      const def = PML_CATALOG_BY_NAME[name];

      return { key: name, name: plainEntry(name, def.label), says: def.description, also: `${def.label} ${def.description}`, node: () => copyOf(def.defaults), taken: Boolean(def.singleton && there.has(name)) };
    };

    return {
      nine: NINE.flatMap((one) => {
        const name = one.of.find((candidate) => PML_CATALOG_BY_NAME[candidate] && may(candidate));
        if (!name) return [];
        const base = entry(name);

        return [{ ...base, name: one.name ?? base.name, says: one.says, node: () => copyOf(one.node && one.of[0] === name ? one.node : PML_CATALOG_BY_NAME[name].defaults) }];
      }),
      ours: kept
        .filter((component) => component.offered)
        .map((component): Entry => ({ key: `kept:${component.key}`, name: component.name, says: component.description ?? '', also: '', node: () => ({ component: component.key, props: { version: component.current_version ?? 1 } }) as PmlNode, taken: false })),
      all: [...PML_CATALOG.filter((def) => pieces.includes(def.name)), ...PML_SECTIONS.filter((def) => !PIECES.has(def.name) && !PIECES.has(def.defaults.primitive ?? ''))]
        .filter((def) => may(def.name) && !refused.has(def.defaults.primitive ?? '') && !def.premium)
        .map((def) => entry(def.name)),
    };
  }, [existing, kept, pieces, unavailable]);

  const word = look.trim().toLowerCase();
  const from = word !== '' ? [...ours, ...all] : show === 'nine' ? nine : show === 'kept' ? ours : all;
  const shown = word === '' ? from : from.filter((one) => `${one.name} ${one.says} ${one.also}`.toLowerCase().includes(word));

  const close = () => {
    setLook('');
    setShow('nine');
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent size="xl" className="pdw">
        <style>{DESK_WINDOW_STYLES}</style>
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">Add something</DialogTitle>
          <DialogDescription>{under ? 'It comes right under the part you were at.' : 'It comes at the end of the page.'}</DialogDescription>
        </DialogHeader>
        <DialogBody className="pb-5">
          <label className="block text-[15px] font-semibold">
            Find it
            <input className="pd-field mt-1.5 font-normal" type="search" autoComplete="off" placeholder="For example: table" value={look} onChange={(event) => setLook(event.target.value)} />
          </label>
          {shown.length === 0 ? (
            <p className="mt-4 text-[15px]" role="status">
              Nothing here is called “{look.trim()}”.
            </p>
          ) : (
            <div className="pdw-adds">
              {shown.map((one) => (
                <button
                  key={one.key}
                  type="button"
                  disabled={one.taken}
                  onClick={() => {
                    onAdd(one.node());
                    close();
                  }}
                >
                  <b>{one.name}</b>
                  <span>{one.taken ? 'It is on the page already' : one.says}</span>
                </button>
              ))}
            </div>
          )}
          <div className="pdw-foot">
            {show !== 'nine' ? <button type="button" className="pd-txt" onClick={() => setShow('nine')}>What is used most</button> : null}
            {show !== 'kept' && ours.length > 0 ? <button type="button" className="pd-txt" onClick={() => setShow('kept')}>{`Something we kept, ${ours.length}`}</button> : null}
            {show !== 'all' ? <button type="button" className="pd-txt" onClick={() => setShow('all')}>{`All ${all.length} parts`}</button> : null}
            <button type="button" className="pd-txt" onClick={close}>Go back</button>
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
