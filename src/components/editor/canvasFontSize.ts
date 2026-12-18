/**
 * Canvas RichText stores the same 11–16 px values as the normal post editor,
 * but renders them at a photo-sized scale. Keeping the stored values intact
 * means the formatting toolbar still reads and edits the original tokens.
 */
export const buildCanvasFontSizeStyle = (baseFontSize: number): Record<string, string> => {
  const safeBase = Math.max(12, Number(baseFontSize) || 32);
  const result: Record<string, string> = {};
  for (let size = 11; size <= 16; size += 1) {
    result[`--media-editor-font-size-${size}`] = `${(safeBase * size) / 13}px`;
  }
  return result;
};
