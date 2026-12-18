import { useCallback, useRef, useState } from 'react';
import type { Canvas } from 'fabric';
import type { CanvasSnapshot, HistoryState } from '../../types/editor.types';
import { EDITOR_CUSTOM_PROPERTIES } from '../../fabric-setup';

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
    if (historyRef.current.lastSignature === snapshot.signature) return;

    const nextStack = historyRef.current.stack.slice(0, historyRef.current.index + 1);
    nextStack.push(snapshot);
    if (nextStack.length > HISTORY_LIMIT) nextStack.shift();

    historyRef.current = {
      stack: nextStack,
      index: nextStack.length - 1,
      lastSignature: snapshot.signature,
    };
    setVersion((current) => current + 1);
    onSync?.(canvas);
  }, [createSnapshot]);

  const initHistory = useCallback((canvas: Canvas | null) => {
    if (!canvas) return;
    const previous = historySuspendedRef.current;
    historySuspendedRef.current = true;
    try {
      const snapshot = createSnapshot(canvas);
      historyRef.current = {
        stack: [snapshot],
        index: 0,
        lastSignature: snapshot.signature,
      };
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
    const snapshot = historyRef.current.stack[index];
    if (!snapshot) return;
    historyRef.current.index = index;
    historyRef.current.lastSignature = snapshot.signature;
    setVersion((current) => current + 1);
  }, []);

  const canUndo = historyRef.current.index > 0;
  const canRedo = historyRef.current.index >= 0 && historyRef.current.index < historyRef.current.stack.length - 1;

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
