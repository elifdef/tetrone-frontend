import { describe, expect, it } from 'vitest';
import {
  createRichTextDocument,
  getCanvasTextFontSize,
  getDemotivatorLayout,
  getDraggedPosition,
  getFolderChildProps,
  getFolderMarkerProps,
  getMemeTextBox,
  getStickerPlacement,
  getStickerSource,
} from '../utils/editorUtils';

describe('Media editor canvas helpers', () => {
  it('creates a valid RichText document and keeps Ukrainian text in one text node', () => {
    const doc = createRichTextDocument('привіт світ');
    expect(doc.type).toBe('doc');
    expect(doc.content[0].attrs?.textAlign).toBe('center');
    expect(doc.content[0].content).toEqual([{ type: 'text', text: 'привіт світ' }]);
  });

  it('creates a wide text field so normal words do not wrap one character per line', () => {
    const box = getMemeTextBox({ width: 1200, height: 800 }, 'top');
    expect(box.width).toBeGreaterThan(1000);
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.left + box.width).toBeLessThanOrEqual(1200);
    expect(box.height).toBeGreaterThanOrEqual(72);
  });

  it('places bottom meme text above the bottom edge', () => {
    const canvas = { width: 1200, height: 800 };
    const top = getMemeTextBox(canvas, 'top');
    const bottom = getMemeTextBox(canvas, 'bottom');
    expect(bottom.top).toBeGreaterThan(top.top);
    expect(bottom.top + bottom.height).toBeLessThanOrEqual(canvas.height);
  });

  it('scales RichText typography from the actual canvas width', () => {
    expect(getCanvasTextFontSize(100)).toBe(24);
    expect(getCanvasTextFontSize(1200)).toBe(120);
  });

  it('moves a RichText frame in scene coordinates even when the canvas is zoomed', () => {
    expect(getDraggedPosition(
      { left: 100, top: 80 },
      { x: 40, y: -20 },
      { x: 0.5, y: 0.25 },
    )).toEqual({ left: 180, top: 0 });
  });

  it('computes demotivator bounds and footer positions without overlapping the image', () => {
    const layout = getDemotivatorLayout({ width: 800, height: 600 });
    expect(layout.width).toBe(900);
    expect(layout.height).toBe(800);
    expect(layout.imageLeft).toBe(450);
    expect(layout.titleTop).toBeGreaterThan(layout.imageTop + 600);
    expect(layout.subtitleTop).toBeGreaterThan(layout.titleTop);
  });

  it('assigns every demotivator child the same folder ID', () => {
    const folderId = 'demotivator-folder';
    expect(getFolderChildProps(folderId)).toEqual({ folderId });
    expect(getFolderMarkerProps(folderId, 'Демотиватор')).toMatchObject({
      id: folderId,
      name: 'Демотиватор',
      editorType: 'folder',
      visible: false,
      folderVisible: true,
      selectable: false,
      evented: false,
    });
  });

  it('fits a sticker inside a predictable fraction of the canvas', () => {
    const placement = getStickerPlacement({ width: 1000, height: 800 }, { width: 400, height: 200 });
    expect(placement.left).toBe(500);
    expect(placement.top).toBe(400);
    expect(Math.max(placement.width, placement.height)).toBeCloseTo(176);
  });

  it('prefers a sticker poster for animated formats and safely handles missing sources', () => {
    expect(getStickerSource({ poster_url: '/poster.webp', url: '/animation.webm' })).toBe('/poster.webp');
    expect(getStickerSource({ url: '  ' })).toBeNull();
    expect(getStickerSource({ src: '/sticker.webp' })).toBe('/sticker.webp');
  });
});
