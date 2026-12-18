import { describe, expect, it } from 'vitest';
import { buildCanvasFontSizeStyle } from '../../editor/canvasFontSize';

describe('canvas RichText font sizes', () => {
  it('scales post font-size tokens to canvas pixels without changing the stored token', () => {
    const style = buildCanvasFontSizeStyle(130);
    expect(style['--media-editor-font-size-11']).toBe('110px');
    expect(style['--media-editor-font-size-13']).toBe('130px');
    expect(style['--media-editor-font-size-16']).toBe('160px');
  });

  it('keeps a usable minimum size for narrow canvases', () => {
    const style = buildCanvasFontSizeStyle(4);
    expect(style['--media-editor-font-size-13']).toBe('12px');
  });
});
