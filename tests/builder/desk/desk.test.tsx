import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

import type { DeskControls, DeskOptions } from '../../../src/builder/desk/types';
import type { EditableDocumentAdapter } from '../../../src/builder/document';
import { BuilderHostProvider } from '../../../src/builder/editor/host';
import { PageEditor, type PageEditorProps } from '../../../src/builder/editor/PageEditor';
import type { PmlNode } from '../../../src/language';

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
Element.prototype.scrollIntoView ??= () => undefined;

const text = (value: string) => ({ primitive: 'text', props: { value } });
const design = [
  { primitive: 'heading', props: { text: 'What it costs', level: '2' } },
  { primitive: 'p', children: [text('You pay $1,525 in all.')] },
  { primitive: 'list', props: { type: 'bullet' }, children: [{ primitive: 'list_item', props: { title: 'By mail:', text: 'it takes longer' } }, { primitive: 'list_item', props: { text: 'Online' } }] },
] as unknown as PmlNode[];

let kept: PmlNode[] = [];
let desk: DeskControls;

function open(options: Partial<DeskOptions> = {}, props: Partial<PageEditorProps> = {}, extra: Partial<EditableDocumentAdapter> = {}) {
  const adapter = {
    load: vi.fn(async () => ({ document: { nodes: design }, revision: 'd1', meta: { title: 'A post', slug: 'a-post', status: 'draft', publishedAt: null, hasUnpublishedChanges: true, publicUrl: null } })),
    saveDraft: vi.fn(async (_id: string, document: { nodes: PmlNode[] }) => {
      kept = document.nodes;
      return { revision: 'd2' };
    }),
    preview: vi.fn(async (_id: string, nodes: PmlNode[]) => ({ tree: nodes, natives: null, error: null })),
    preflight: vi.fn(async () => ({ mayPublish: true, findings: [] })),
    publish: vi.fn(async () => ({ published: true as const, url: null })),
    ...extra,
  } as unknown as EditableDocumentAdapter;

  return render(
    <BuilderHostProvider onError={vi.fn()}>
      <PageEditor
        adapter={adapter}
        id="p1"
        labels={{ noun: 'post' }}
        renderControls={(controls) => {
          desk = controls as DeskControls;
          return null;
        }}
        desk={{
          document: { label: 'Post', render: () => <p>Everything about this post</p> },
          check: { render: () => <p>Is it ready?</p> },
          assistant: { label: 'Porter', render: (d) => <p>{`Porter is at: ${d.chosen?.name ?? 'the post'}`}</p> },
          ...options,
        }}
        {...props}
      />
    </BuilderHostProvider>,
  );
}

const part = (name: string) => within(screen.getByRole('group', { name: 'The parts of the panel' })).getByRole('button', { name });
const press = async (element: Element) => {
  await act(async () => {
    // As a hand does it: what was being written is kept as the press goes down.
    fireEvent.mouseDown(element);
    fireEvent.click(element, { detail: 1 });
  });
};
const words = (list: PmlNode[]): string => list.map((node) => `${String(node.props?.value ?? '')}${words((node.children ?? []) as PmlNode[])}`).join('');

/** The desk (Growth for the admin, 2026-12-29): the page, and one panel beside it. */
describe('the desk', () => {
  const rangeProto = Range.prototype as unknown as Record<string, unknown>;
  beforeAll(() => {
    rangeProto.getClientRects ??= () => ({ length: 0, item: () => null, [Symbol.iterator]: [][Symbol.iterator] });
    rangeProto.getBoundingClientRect ??= () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => ({}) });
  });
  beforeEach(() => {
    kept = [];
  });

  it('shows the page as it is and as it would be, and keeps nothing', async () => {
    const next = [design[0], { primitive: 'p', children: [text('It costs $1,525.')] }, design[2]] as unknown as PmlNode[];
    const { container } = open({ beside: { nodes: next } });
    await waitFor(() => expect(container.querySelector('[data-pml-beside=will]')?.textContent).toContain('It costs $1,525.'));
    expect(container.querySelector('[data-pml-beside=was]')?.textContent).toContain('You pay $1,525 in all.');
    expect(container.querySelector('[data-pml-beside=was]')?.getAttribute('data-pml-beside-says')).toBe('As it is now');
    expect(screen.queryByRole('button', { name: '+ Add something at the end' })).toBeNull();
    expect(desk.dirty).toBe(false);
  });

  it('puts a new part under a list, never unseen inside it, when one of its points is chosen', async () => {
    open();
    await press(await screen.findByText(/it takes longer/));
    await press(screen.getByRole('button', { name: '+ Add something here' }));
    await press(screen.getByRole('button', { name: /^A note/ }));
    await waitFor(() => expect(kept[3]?.primitive).toBe('callout'), { timeout: 4000 });
    expect(kept[2]?.children).toHaveLength(2);
  });

  it('opens on the document’s own part, with the page whole and none of the older studio’s buttons on it', async () => {
    open();
    expect(await screen.findByText('Everything about this post')).toBeTruthy();
    expect(await screen.findByRole('heading', { name: 'What it costs' })).toBeTruthy();
    expect(part('Post').getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByRole('button', { name: /Publish|Layers|Move up|Delete section/ })).toBeNull();
  });

  it('chooses a part with one press, opens its words, and says what it is in plain words', async () => {
    open();
    await press(await screen.findByText('You pay $1,525 in all.'));

    expect(part('Part').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('heading', { name: 'Words' })).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Edit this text' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Bold' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Move up|Delete section/ })).toBeNull();
  });

  it('writes a title where it stands, and keeps it', async () => {
    open();
    await press(await screen.findByRole('heading', { name: 'What it costs' }));
    const box = screen.getByRole('textbox', { name: 'Edit this text' });
    fireEvent.change(box, { target: { value: 'What you pay' } });
    fireEvent.keyDown(box, { key: 'Enter' });

    await waitFor(() => expect(kept[0]?.props?.text).toBe('What you pay'), { timeout: 4000 });
  });

  it('makes a list of the words, and leaves the rest of the page as it was', async () => {
    open();
    await press(await screen.findByText('You pay $1,525 in all.'));
    await press(screen.getByRole('button', { name: 'List' }));

    await waitFor(() => expect(kept[1]?.primitive).toBe('list'), { timeout: 4000 });
    expect(words([kept[1]])).toBe('You pay $1,525 in all.');
    expect(kept[2]).toMatchObject(design[2] as object);
  });

  it('opens a point of a list as words, its label with it, and keeps both as words', async () => {
    open();
    await press(await screen.findByText(/it takes longer/));
    expect(screen.getByRole('heading', { name: 'One point' })).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Edit this text' }).textContent).toBe('By mail: it takes longer');

    await press(screen.getByRole('button', { name: 'Choose all of it' }));
    await press(screen.getByRole('button', { name: 'A number' }));
    await waitFor(() => expect(kept[2]?.props?.type).toBe('numbered'), { timeout: 4000 });
  });

  it('says what was taken out, and puts it back', async () => {
    open();
    await press(await screen.findByText('You pay $1,525 in all.'));
    await press(screen.getByRole('button', { name: 'Take it out' }));

    expect(screen.getByText('The words are taken out.', { exact: false })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Nothing is chosen' })).toBeTruthy();
    await press(screen.getByRole('button', { name: 'Put them back' }));
    expect(screen.queryByText('The words are taken out.', { exact: false })).toBeNull();
    expect(await screen.findByText('You pay $1,525 in all.')).toBeTruthy();
  });

  it('adds a part right under the one that is chosen, and at the end when none is', async () => {
    open();
    await press(await screen.findByText('You pay $1,525 in all.'));
    await press(screen.getByRole('button', { name: '+ Add something here' }));
    expect(screen.getByText('It comes right under the part you were at.')).toBeTruthy();
    await press(screen.getByRole('button', { name: /^A note/ }));
    await waitFor(() => expect(kept[2]?.primitive).toBe('callout'), { timeout: 4000 });
    expect(screen.getByRole('heading', { name: 'A note' })).toBeTruthy();

    act(() => desk.choose(null));
    await press(screen.getByRole('button', { name: '+ Add something at the end' }));
    await press(screen.getByRole('button', { name: /^A title/ }));
    await waitFor(() => expect(kept.at(-1)?.props?.text).toBe('A new title'), { timeout: 4000 });
  });

  it('hands the chosen words to the assistant, and stays with it while other parts are pressed', async () => {
    const onAskAssistant = vi.fn();
    open({}, { onAskAssistant });
    await press(await screen.findByRole('heading', { name: 'What it costs' }));
    await press(screen.getByRole('button', { name: 'Write it for me' }));

    expect(onAskAssistant).toHaveBeenCalledWith(expect.objectContaining({ kind: 'write', path: [0], label: 'A title' }));
    expect(screen.getByText('Porter is at: A title')).toBeTruthy();
    await press(await screen.findByText('You pay $1,525 in all.'));
    expect(screen.getByText('Porter is at: Words')).toBeTruthy();
  });

  it('only reads when the host says so', async () => {
    open({ readOnly: true });
    await press(await screen.findByText('You pay $1,525 in all.'));
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('button', { name: /Add something/ })).toBeNull();
  });

  it('shows the one thing there is to know, whatever part was open', async () => {
    open({ readOnly: true, alone: true, first: 'check' });
    expect(await screen.findByText('Everything about this post')).toBeTruthy();
    expect(screen.queryByText('Is it ready?')).toBeNull();
    expect(screen.queryByRole('group', { name: 'The parts of the panel' })).toBeNull();
  });

  it('says that it opens, and lets the host say when it did not', async () => {
    const load = vi.fn(async () => {
      throw new Error('No.');
    });
    open({ opening: <p>Opening the post</p>, notOpened: (again) => <button onClick={again}>Try again</button> }, {}, { load });
    expect(screen.getByText('Opening the post')).toBeTruthy();
    await press(await screen.findByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
  });

  it('says that the last words are not kept, and keeps them as soon as there is a connection', async () => {
    const saveDraft = vi.fn(async (): Promise<{ revision: string }> => {
      throw new Error('Network Error');
    });
    open({}, {}, { saveDraft });
    await screen.findByRole('heading', { name: 'What it costs' });
    act(() => desk.replaceNodes([design[1]!]));
    expect(await screen.findByText(/Go on writing/, {}, { timeout: 4000 })).toBeTruthy();
    expect(desk.notKept).toBe(true);

    saveDraft.mockImplementation(async () => ({ revision: 'd3' }));
    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });
    await waitFor(() => expect(screen.queryByText(/Go on writing/)).toBeNull());
    expect(desk.notKept).toBe(false);
    expect(desk.dirty).toBe(false);
  });

  it('shows what belongs in a part as a grey line under it, and lets a template change it', async () => {
    const noted = [{ comment: 'Purpose: The price, first.', note: { for: 'aaaa1111', author: 'Template' } }, { ...design[0], uid: 'aaaa1111' }, { comment: 'Is this right?', note: { for: 'aaaa1111', author: 'Ada' } }, design[1]] as unknown as PmlNode[];
    const load = vi.fn(async () => ({ document: { nodes: noted }, revision: 'd1', meta: {} }) as never);
    open({ template: true }, { commentAuthor: 'Ada' }, { load });
    const title = await screen.findByRole('heading', { name: 'What it costs' });
    await waitFor(() => expect(title.closest('[data-pml-guide]')?.getAttribute('data-pml-guide')).toBe('The price, first.'));
    // Counted without it: only a colleague's word is a word for a colleague.
    expect(desk.commentMenu[0]?.label).toBe('Hide comments (1)');

    await press(title);
    const line = screen.getByRole('textbox', { name: /The grey line/ });
    expect((line as HTMLTextAreaElement).value).toBe('The price, first.');
    fireEvent.change(line, { target: { value: 'The price and the day.' } });
    fireEvent.blur(line);
    await waitFor(() => expect(kept.find((node) => node.note?.author === 'Template')?.comment).toBe('Purpose: The price and the day.'), { timeout: 4000 });
  });

  it('says what goes in a part only while the part waits for words, and keeps what is said to the assistant to itself', async () => {
    const note = (forUid: string) => ({ comment: 'Purpose: The price, first. Porter: only from the document.', note: { for: forUid, author: 'Template' } });
    const noted = [note('aaaa1111'), { ...design[0], uid: 'aaaa1111' }, note('bbbb1111'), { primitive: 'p', uid: 'bbbb1111', children: [text('[What it costs now]')] }] as unknown as PmlNode[];
    const { container } = open({}, {}, { load: vi.fn(async () => ({ document: { nodes: noted }, revision: 'd1', meta: {} }) as never) });
    await screen.findByRole('heading', { name: 'What it costs' });
    await waitFor(() => expect([...container.querySelectorAll('[data-pml-guide]')].map((one) => one.getAttribute('data-pml-guide'))).toEqual(['The price, first.']));
    expect(screen.getByRole('heading', { name: 'What it costs' }).closest('[data-pml-guide]')).toBeNull();
  });

  it('shows an email as wide as a letter, and puts what the host brings under the chosen part', async () => {
    const { container } = open({}, { profile: 'email', allowedElements: ['heading', 'p', 'text', 'button', 'list', 'list_item'] });
    await press(await screen.findByRole('heading', { name: 'What it costs' }));
    expect(container.querySelector('.pd-paper.pd-letter')).toBeTruthy();
    act(() => desk.putIn([{ primitive: 'heading', props: { text: '500 were invited', level: '3' } }, { primitive: 'p', children: [text('What to do now.')] }] as unknown as PmlNode[]));
    await waitFor(() => expect(kept.map((node) => node.primitive)).toEqual(['heading', 'heading', 'p', 'p', 'list']), { timeout: 4000 });
    expect(desk.chosen?.path).toEqual([1]);
  });

  it('puts the parts in another order', async () => {
    open();
    await screen.findByRole('heading', { name: 'What it costs' });
    act(() => desk.openPanel('layers'));
    await press(screen.getByRole('button', { name: 'What it costs: down' }));
    await waitFor(() => expect(kept[1]?.props?.text).toBe('What it costs'), { timeout: 4000 });
    await press(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByText('Everything about this post')).toBeTruthy();
  });
});
