export interface CanvasDimensions {
  width: number;
  height: number;
}

export interface RectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

export type MemeTextPosition = 'top' | 'bottom';

export interface DemotivatorLayout {
  width: number;
  height: number;
  imageLeft: number;
  imageTop: number;
  titleTop: number;
  subtitleTop: number;
}

export interface StickerPlacement {
  left: number;
  top: number;
  scale: number;
  width: number;
  height: number;
}

export interface RichTextDocument {
  type: 'doc';
  content: Array<{
    type: 'paragraph';
    attrs?: { textAlign?: 'left' | 'center' | 'right' | 'justify' };
    content: Array<{ type: 'text'; text: string }>;
  }>;
}

export const createRichTextDocument = (text: string): RichTextDocument => ({
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      attrs: { textAlign: 'center' },
      content: text.length > 0 ? [{ type: 'text', text }] : [],
    },
  ],
});

/**
 * Return a large, landscape text box that wraps at word boundaries. The width
 * is deliberately tied to the canvas width; it must never be divided by the
 * font scale (that was the cause of one-character-per-line wrapping).
 */
export const getMemeTextBox = (
  canvas: CanvasDimensions,
  position: MemeTextPosition,
): RectLike => {
  const width = Math.max(1, Math.min(canvas.width, Math.max(80, canvas.width * 0.92)));
  const height = Math.max(1, Math.min(canvas.height, Math.max(72, Math.min(canvas.height * 0.2, canvas.width * 0.18))));
  const left = (canvas.width - width) / 2;
  const top = position === 'top'
    ? canvas.height * 0.035
    : Math.max(0, canvas.height - height - canvas.height * 0.035);

  return { left, top, width, height };
};

export const getCanvasTextFontSize = (canvasWidth: number): number =>
  Math.max(24, canvasWidth * 0.1);

export const getDraggedPosition = (
  initial: { left: number; top: number },
  delta: { x: number; y: number },
  displayScale: { x: number; y: number },
) => ({
  left: initial.left + delta.x / Math.max(0.01, displayScale.x),
  top: initial.top + delta.y / Math.max(0.01, displayScale.y),
});

export const getDemotivatorLayout = (
  image: CanvasDimensions,
  paddingX = 50,
  paddingTop = 50,
  paddingBottom = 150,
): DemotivatorLayout => {
  const width = image.width + paddingX * 2;
  const height = image.height + paddingTop + paddingBottom;
  const titleTop = paddingTop + image.height + 24;

  return {
    width,
    height,
    imageLeft: width / 2,
    imageTop: paddingTop,
    titleTop,
    subtitleTop: titleTop + Math.max(36, width * 0.08) + 8,
  };
};

export const getStickerPlacement = (
  canvas: CanvasDimensions,
  sticker: CanvasDimensions,
  maxFraction = 0.22,
): StickerPlacement => {
  const maxSize = Math.max(24, Math.min(canvas.width, canvas.height) * maxFraction);
  const scale = maxSize / Math.max(sticker.width, sticker.height, 1);
  return {
    left: canvas.width / 2,
    top: canvas.height / 2,
    scale,
    width: sticker.width * scale,
    height: sticker.height * scale,
  };
};

export const getFolderChildProps = (folderId: string) => ({ folderId });

export const getFolderMarkerProps = (folderId: string, name: string) => ({
  left: -10000,
  top: -10000,
  width: 1,
  height: 1,
  visible: false,
  folderVisible: true,
  selectable: false,
  evented: false,
  id: folderId,
  name,
  editorType: 'folder' as const,
});

export const getStickerSource = (sticker: {
  poster_url?: string | null;
  url?: string;
  src?: string;
}): string | null => {
  const source = sticker.poster_url || sticker.url || sticker.src;
  return typeof source === 'string' && source.trim().length > 0 ? source : null;
};
