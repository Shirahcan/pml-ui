import { act, renderHook } from '@testing-library/react';

import type { PmlNode } from '../../../src/language';

import { useEditHistory, type HistoryStep } from '../../../src/builder/editor/useEditHistory';

const tree = (text: string): PmlNode[] => [{ primitive: 'heading', props: { text, level: 2 } } as PmlNode];

describe('undo and redo of the page tree', () => {
  beforeEach(() => vi.useFakeTimers({ now: 1_000_000 }));
  afterEach(() => vi.useRealTimers());

  it('goes back and forward through separate changes', () => {
    const { result } = renderHook(() => useEditHistory());
    const [a, b] = [tree('a'), tree('b')];

    act(() => result.current.record(a));
    expect(result.current.canUndo).toBe(true);

    let back: HistoryStep | null = null;
    act(() => {
      back = result.current.undo(b);
    });
    expect(back).toEqual({ kind: 'tree', nodes: a });
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(true);

    let forward: HistoryStep | null = null;
    act(() => {
      forward = result.current.redo(a);
    });
    expect(forward).toEqual({ kind: 'tree', nodes: b });
  });

  it('keeps a field typed in place as its own step, in order with the design, and forgets redo after it', () => {
    const { result } = renderHook(() => useEditHistory());
    const [a, b] = [tree('a'), tree('b')];

    act(() => result.current.record(a));
    act(() => result.current.recordField({ field: 'title', before: 'Old title', after: 'New title' }));

    const steps: Array<HistoryStep | null> = [];
    act(() => {
      steps.push(result.current.undo(b));
    });
    act(() => {
      steps.push(result.current.undo(b));
    });
    expect(steps).toEqual([
      { kind: 'field', field: 'title', value: 'Old title' },
      { kind: 'tree', nodes: a },
    ]);
    expect(result.current.canUndo).toBe(false);

    act(() => {
      steps.push(result.current.redo(a));
    });
    act(() => {
      steps.push(result.current.redo(b));
    });
    expect(steps.slice(2)).toEqual([
      { kind: 'tree', nodes: b },
      { kind: 'field', field: 'title', value: 'New title' },
    ]);

    act(() => {
      result.current.undo(b);
    });
    expect(result.current.canRedo).toBe(true);
    act(() => result.current.recordField({ field: 'subtitle', before: '', after: 'Line' }));
    expect(result.current.canRedo).toBe(false);
  });

  it('treats typing as one step, and a pause as a new one', () => {
    const { result } = renderHook(() => useEditHistory());

    act(() => result.current.record(tree('a')));
    act(() => {
      vi.setSystemTime(1_000_300);
      result.current.record(tree('ab'));
    });
    act(() => {
      vi.setSystemTime(1_000_600);
      result.current.record(tree('abc'));
    });

    let back: HistoryStep | null = null;
    act(() => {
      back = result.current.undo(tree('abcd'));
    });
    expect(back).toEqual({ kind: 'tree', nodes: tree('a') });
    expect(result.current.canUndo).toBe(false);
  });

  it('forgets redo after a new change, and answers null with nothing to undo', () => {
    const { result } = renderHook(() => useEditHistory());

    expect(result.current.undo(tree('a'))).toBeNull();

    act(() => result.current.record(tree('a')));
    act(() => {
      result.current.undo(tree('b'));
    });
    expect(result.current.canRedo).toBe(true);

    act(() => {
      vi.setSystemTime(1_005_000);
      result.current.record(tree('a'));
    });
    expect(result.current.canRedo).toBe(false);
  });
});
