import { describe, expect, it } from 'vitest';
import {
  appendHistorySnapshot,
  clampHistoryIndex,
  getHistoryCapabilities,
} from '../utils/historyUtils';

interface Snapshot { signature: string; value: number }

const state = (stack: Snapshot[], index: number) => ({
  stack,
  index,
  lastSignature: stack[index]?.signature ?? '',
});

describe('Media editor history utilities', () => {
  it('does not create duplicate consecutive snapshots', () => {
    const current = state([{ signature: 'a', value: 1 }], 0);
    expect(appendHistorySnapshot(current, { signature: 'a', value: 1 })).toBe(current);
  });

  it('truncates the redo branch after a new edit', () => {
    const current = state([
      { signature: 'a', value: 1 },
      { signature: 'b', value: 2 },
      { signature: 'c', value: 3 },
    ], 1);
    const next = appendHistorySnapshot(current, { signature: 'd', value: 4 });
    expect(next.stack.map((item) => item.signature)).toEqual(['a', 'b', 'd']);
    expect(next.index).toBe(2);
    expect(next.lastSignature).toBe('d');
  });

  it('keeps the configured maximum number of snapshots', () => {
    let current = state([{ signature: '0', value: 0 }], 0);
    for (let index = 1; index <= 5; index += 1) {
      current = appendHistorySnapshot(current, { signature: String(index), value: index }, 3);
    }
    expect(current.stack.map((item) => item.value)).toEqual([3, 4, 5]);
    expect(current.index).toBe(2);
  });

  it('reports undo and redo capability for the current cursor', () => {
    expect(getHistoryCapabilities(state([{ signature: 'a', value: 1 }], 0))).toEqual({ canUndo: false, canRedo: false });
    expect(getHistoryCapabilities(state([
      { signature: 'a', value: 1 },
      { signature: 'b', value: 2 },
    ], 0))).toEqual({ canUndo: false, canRedo: true });
    expect(getHistoryCapabilities(state([
      { signature: 'a', value: 1 },
      { signature: 'b', value: 2 },
    ], 1))).toEqual({ canUndo: true, canRedo: false });
  });

  it('clamps invalid cursor positions', () => {
    expect(clampHistoryIndex(-5, 3)).toBe(0);
    expect(clampHistoryIndex(99, 3)).toBe(2);
    expect(clampHistoryIndex(2.9, 3)).toBe(2);
    expect(clampHistoryIndex(0, 0)).toBe(-1);
  });
});
