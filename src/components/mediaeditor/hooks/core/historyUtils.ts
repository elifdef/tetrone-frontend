export interface HistoryStateLike<T> {
  stack: T[];
  index: number;
  lastSignature: string;
}

export interface HistoryCapabilities {
  canUndo: boolean;
  canRedo: boolean;
}

export const appendHistorySnapshot = <T extends { signature: string }>(
  state: HistoryStateLike<T>,
  snapshot: T,
  limit = 40,
): HistoryStateLike<T> => {
  if (state.lastSignature === snapshot.signature) return state;
  const nextStack = state.stack.slice(0, state.index + 1);
  nextStack.push(snapshot);
  if (nextStack.length > limit) nextStack.shift();
  return {
    stack: nextStack,
    index: nextStack.length - 1,
    lastSignature: snapshot.signature,
  };
};

export const getHistoryCapabilities = (
  state: Pick<HistoryStateLike<unknown>, 'stack' | 'index'>,
): HistoryCapabilities => ({
  canUndo: state.index > 0,
  canRedo: state.index >= 0 && state.index < state.stack.length - 1,
});

export const clampHistoryIndex = (index: number, stackLength: number): number => {
  if (stackLength <= 0) return -1;
  return Math.max(0, Math.min(stackLength - 1, Math.trunc(index)));
};
