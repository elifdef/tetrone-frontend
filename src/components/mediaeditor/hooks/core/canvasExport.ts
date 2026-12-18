import { FabricImage, type Canvas } from 'fabric';
import { toPng } from 'html-to-image';
import type { EditorFabricObject } from '../../types/editor.types';

interface TemporaryRasterState {
  images: FabricImage[];
  hiddenObjects: EditorFabricObject[];
  cleanup: () => void;
}

const hasRichTextContent = (content: unknown): boolean => {
  if (!content || typeof content !== 'object') return false;
  const document = content as { content?: Array<{ type?: string; content?: unknown[] }> };
  if (!Array.isArray(document.content) || document.content.length === 0) return false;
  if (document.content.length === 1) {
    const first = document.content[0];
    if (first.type === 'paragraph' && (!first.content || first.content.length === 0)) return false;
  }
  return true;
};

/** Temporarily rasterizes DOM-backed RichText objects so exports include their content. */
export const addRichTextRasterLayers = async (canvas: Canvas): Promise<TemporaryRasterState> => {
  const richTextObjects = canvas.getObjects().filter(
    (object) => object.editorType === 'richtext' && object.visible,
  ) as EditorFabricObject[];
  const images: FabricImage[] = [];
  const hiddenObjects: EditorFabricObject[] = [];

  try {
    for (const textObject of richTextObjects) {
      if (!textObject.id || !hasRichTextContent(textObject.richTextContent)) continue;
      const domNode = document.getElementById(`richtext-content-${textObject.id}`);
      if (!(domNode instanceof HTMLElement)) continue;

      const pixelRatio = 3;
      const dataUrl = await toPng(domNode, {
        pixelRatio,
        cacheBust: true,
        width: textObject.width,
        height: textObject.height,
        style: {
          transform: 'none',
          width: `${textObject.width}px`,
          height: `${textObject.height}px`,
        },
      });
      const image = await FabricImage.fromURL(dataUrl, { crossOrigin: 'anonymous' });
      image.set({
        left: textObject.left,
        top: textObject.top,
        width: image.width,
        height: image.height,
        scaleX: (textObject.scaleX || 1) / pixelRatio,
        scaleY: (textObject.scaleY || 1) / pixelRatio,
        originX: textObject.originX,
        originY: textObject.originY,
        angle: textObject.angle,
        opacity: textObject.opacity,
      });

      const index = canvas.getObjects().indexOf(textObject);
      canvas.insertAt(Math.max(0, index), image);
      images.push(image);
      textObject.visible = false;
      hiddenObjects.push(textObject);
    }

    return {
      images,
      hiddenObjects,
      cleanup: () => {
        images.forEach((image) => canvas.remove(image));
        hiddenObjects.forEach((object) => { object.visible = true; });
        canvas.requestRenderAll();
      },
    };
  } catch (error) {
    images.forEach((image) => canvas.remove(image));
    hiddenObjects.forEach((object) => { object.visible = true; });
    throw error;
  }
};

export const exportCanvasToBlob = (
  canvas: Canvas,
  type = 'image/png',
  quality = 0.95,
): Promise<Blob> => new Promise((resolve, reject) => {
  const output = canvas.toCanvasElement(1);
  output.toBlob((blob) => {
    if (blob) resolve(blob);
    else reject(new Error('Canvas export returned an empty Blob'));
  }, type, quality);
});
