import { useCallback, useRef, useState } from 'react';
import type { Canvas } from 'fabric';
import type { CanvasSnapshot, HistoryState } from '../../types/editor.types';
import { EDITOR_CUSTOM_PROPERTIES } from '../../fabric-setup';
import { appendHistorySnapshot, clampHistoryIndex, getHistoryCapabilities } from '../../utils/historyUtils';

const HISTORY_LIMIT = 40;

export const useHistory = () => {
  const historyRef = useRef<HistoryState>({ stack: [], index: -1, lastSignature: '' });
  const historySuspendedRef = useRef(false);
  const [version, setVersion] = useState(0);

  const createSnapshot = useCallback((canvas: Canvas): CanvasSnapshot => {
    const json = canvas.toObject([...EDITOR_CUSTOM_PROPERTIES]) as Record<string, unknown>;
    const base = {
      json,
      width: canvas.getWidth(),
      height: canvas.getHeight(),
      backgroundColor: String(canvas.backgroundColor ?? ''),
    };
    return { ...base, signature: JSON.stringify(base) };
  }, []);

  const pushHistory = useCallback((canvas: Canvas | null | undefined, onSync?: (canvas: Canvas) => void) => {
    if (!canvas || historySuspendedRef.current) return;
    const snapshot = createSnapshot(canvas);
    const next = appendHistorySnapshot(historyRef.current, snapshot, HISTORY_LIMIT);
    if (next === historyRef.current) return;
    historyRef.current = next;
    setVersion((current) => current + 1);
    onSync?.(canvas);
  }, [createSnapshot]);

  const initHistory = useCallback((canvas: Canvas | null) => {
    if (!canvas) return;
    const previous = historySuspendedRef.current;
    historySuspendedRef.current = true;
    try {
      const snapshot = createSnapshot(canvas);
      historyRef.current = { stack: [snapshot], index: 0, lastSignature: snapshot.signature };
      setVersion((current) => current + 1);
    } finally {
      historySuspendedRef.current = previous;
    }
  }, [createSnapshot]);

  const withHistorySuspended = useCallback(async <T,>(operation: () => T | Promise<T>): Promise<T> => {
    const previous = historySuspendedRef.current;
    historySuspendedRef.current = true;
    try {
      return await operation();
    } finally {
      historySuspendedRef.current = previous;
    }
  }, []);

  const setHistoryIndex = useCallback((index: number) => {
    const nextIndex = clampHistoryIndex(index, historyRef.current.stack.length);
    const snapshot = historyRef.current.stack[nextIndex];
    if (!snapshot) return;
    historyRef.current.index = nextIndex;
    historyRef.current.lastSignature = snapshot.signature;
    setVersion((current) => current + 1);
  }, []);

  const { canUndo, canRedo } = getHistoryCapabilities(historyRef.current);

  return {
    historyRef,
    historySuspendedRef,
    historyVersion: version,
    canUndo,
    canRedo,
    pushHistory,
    initHistory,
    withHistorySuspended,
    createSnapshot,
    setHistoryIndex,
  };
};
