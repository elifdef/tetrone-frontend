import { useCallback } from 'react';
import { IText, Rect } from 'fabric';
import { generateId } from '../constants';
import { SvgIcon, SidebarButton, SmallButton, PropertyLabel } from '../EditorUI';
import type { EditorCore, EditorFabricObject } from '../types/editor.types';
import {
  createRichTextDocument,
  getDemotivatorLayout,
  getFolderChildProps,
  getFolderMarkerProps,
  getMemeTextBox,
} from '../utils/editorUtils';

export const useMemeGenerator = (core: EditorCore, t: (key: string) => string) => {
  const {
    state: { canvas, activeTool, zoom },
    actions: { setActiveTool, pushHistory, rasterizeCurrentCanvas, fitCanvasToContainer },
    refs: { backgroundImageRef, historySuspendedRef },
  } = core;
  const isActive = activeTool === 'meme';

  /** Classic meme labels are RichText canvas objects, not Fabric IText. */
  const makeClassicMeme = useCallback(() => {
    if (!canvas) return;
    const width = canvas.getWidth();
    const height = canvas.getHeight();
    const makeTextBox = (position: 'top' | 'bottom', text: string): EditorFabricObject => {
      const bounds = getMemeTextBox({ width, height }, position);
      return new Rect({
        ...bounds,
        originX: 'left',
        originY: 'top',
        fill: 'rgba(255,255,255,0.001)',
        stroke: 'rgba(0,0,0,0)',
        strokeWidth: 0,
        editorType: 'richtext',
        id: generateId(),
        name: position === 'top' ? t('media_editor.meme_top_text') : t('media_editor.meme_bottom_text'),
        richTextContent: createRichTextDocument(text),
        selectable: true,
        evented: true,
        hasControls: true,
        lockRotation: false,
        objectCaching: false,
      }) as EditorFabricObject;
    };

    const top = makeTextBox('top', t('media_editor.meme_top_text'));
    const bottom = makeTextBox('bottom', t('media_editor.meme_bottom_text'));
    canvas.add(top, bottom);
    canvas.setActiveObject(top);
    canvas.requestRenderAll();
    pushHistory(canvas);
    setActiveTool('select');
  }, [canvas, t, pushHistory, setActiveTool]);

  /**
   * Demotivator parts stay separate Fabric objects but are assigned to one
   * folder in the layer tree. This keeps the composition organized while
   * title/subtitle remain independently editable.
   */
  const makeDemotivator = useCallback(async () => {
    if (!canvas) return;
    const flattenedImage = await rasterizeCurrentCanvas();
    if (!flattenedImage) return;

    const layout = getDemotivatorLayout({
      width: flattenedImage.width,
      height: flattenedImage.height,
    });
    const folderId = generateId();
    const childProps = getFolderChildProps(folderId);

    flattenedImage.set({
      left: layout.imageLeft,
      top: layout.imageTop,
      originX: 'center',
      originY: 'top',
      name: t('media_editor.layer_image'),
      id: generateId(),
      isBackground: false,
      isLocked: false,
      editorType: 'image',
      selectable: true,
      evented: true,
      ...childProps,
    });

    const frame = new Rect({
      left: layout.imageLeft,
      top: layout.imageTop,
      originX: 'center',
      originY: 'top',
      width: flattenedImage.width + 12,
      height: flattenedImage.height + 12,
      fill: 'rgba(0,0,0,0)',
      stroke: '#ffffff',
      strokeWidth: 2,
      selectable: false,
      evented: false,
      id: generateId(),
      name: t('media_editor.layer_shape'),
      editorType: 'shape',
      ...childProps,
    });

    const title = new IText(t('media_editor.demotivator_title'), {
      fontFamily: 'Times New Roman',
      fontSize: Math.max(30, layout.width * 0.08),
      fill: '#ffffff',
      originX: 'center',
      originY: 'top',
      textAlign: 'center',
      top: layout.titleTop,
      left: layout.imageLeft,
      width: layout.width * 0.9,
      id: generateId(),
      name: t('media_editor.layer_text'),
      editorType: 'text',
      ...childProps,
    });

    const subtitle = new IText(t('media_editor.demotivator_subtitle'), {
      fontFamily: 'Arial',
      fontSize: Math.max(18, layout.width * 0.035),
      fill: '#ffffff',
      originX: 'center',
      originY: 'top',
      textAlign: 'center',
      top: layout.subtitleTop,
      left: layout.imageLeft,
      width: layout.width * 0.9,
      id: generateId(),
      name: t('media_editor.layer_text'),
      editorType: 'text',
      ...childProps,
    });

    const folderMarker = new Rect(getFolderMarkerProps(folderId, t('media_editor.btn_demotivator')));

    const previousSuspended = historySuspendedRef.current;
    historySuspendedRef.current = true;
    let applied = false;
    try {
      canvas.discardActiveObject();
      canvas.clear();
      canvas.backgroundColor = '#000000';
      canvas.setDimensions({ width: layout.width, height: layout.height }, { backstoreOnly: true });
      canvas.add(flattenedImage, frame, title, subtitle, folderMarker);
      canvas.setActiveObject(title);
      backgroundImageRef.current = null;
      fitCanvasToContainer(canvas, zoom);
      canvas.requestRenderAll();
      applied = true;
    } catch (error) {
      console.error('Failed to build demotivator folder', error);
    } finally {
      historySuspendedRef.current = previousSuspended;
    }

    if (!applied) return;
    pushHistory(canvas);
    setActiveTool('select');
  }, [
    canvas,
    rasterizeCurrentCanvas,
    t,
    historySuspendedRef,
    backgroundImageRef,
    fitCanvasToContainer,
    zoom,
    pushHistory,
    setActiveTool,
  ]);

  return {
    id: 'meme',
    isActive,
    renderSidebarButton: () => (
      <SidebarButton
        active={isActive}
        onClick={() => setActiveTool('meme')}
        icon={<SvgIcon name="sticker" size={20} />}
        label={t('media_editor.tool_meme')}
      />
    ),
    renderSettingsPanel: () => {
      if (!isActive) return null;
      return (
        <div className="flex flex-col gap-4">
          <PropertyLabel>{t('media_editor.meme_generator')}</PropertyLabel>
          <span className="text-[11px] text-text-muted italic leading-tight mb-2">{t('media_editor.meme_hint')}</span>
          <div className="flex flex-col gap-2">
            <SmallButton onClick={() => void makeDemotivator()}>{t('media_editor.btn_demotivator')}</SmallButton>
            <SmallButton onClick={makeClassicMeme}>{t('media_editor.btn_classic_meme')}</SmallButton>
          </div>
        </div>
      );
    },
  };
};
