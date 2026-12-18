import { useCallback, useEffect, useRef } from 'react';
import type { ChangeEvent } from 'react';
import { FabricImage, IText, Rect, type TPointerEventInfo } from 'fabric';
import { generateId } from '../constants';
import { SmallButton, PropertyLabel } from '../EditorUI';
import type { EditorCore, EditorFabricObject } from '../types/editor.types';

type CollageLayout = 'split-v' | 'split-h' | 'grid-4';

type CollageCell = EditorFabricObject & { collageId: string };

const MIN_CELL_SIZE = 2;

export const useCollage = (core: EditorCore, t: (key: string) => string) => {
  const {
    state: { canvas, activeTool, zoom },
    actions: { setActiveTool, pushHistory, rasterizeCurrentCanvas, fitCanvasToContainer },
    refs: { backgroundImageRef, historySuspendedRef },
  } = core;

  const isActive = activeTool === 'collage';
  const fileInputRef = useRef<HTMLInputElement>(null);
  const targetCellRef = useRef<CollageCell | null>(null);
  const isApplyingLayoutRef = useRef(false);

  // Cell hit-testing is handled here rather than by Fabric selection. It stays
  // available even while the Select tool is active and doesn't select the slot.
  useEffect(() => {
    if (!canvas) return undefined;

    const handleMouseDown = (event: TPointerEventInfo) => {
      const target = event.target as CollageCell | undefined;
      if (!target?.isCollageCell || !target.collageId) return;
      if (!canvas.getObjects().includes(target)) return;

      targetCellRef.current = target;
      // Must be synchronous inside Fabric's pointer event for the browser to
      // allow opening the native file picker.
      fileInputRef.current?.click();
    };

    const dispose = canvas.on('mouse:down', handleMouseDown);
    return () => dispose();
  }, [canvas]);

  const handleFileChange = useCallback(async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    const cell = targetCellRef.current;
    event.currentTarget.value = '';

    if (!file || !cell || !canvas || !file.type.startsWith('image/')) {
      targetCellRef.current = null;
      return;
    }

    const cellStillExists = canvas.getObjects().includes(cell);
    if (!cellStillExists) {
      targetCellRef.current = null;
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    try {
      const image = await FabricImage.fromURL(objectUrl, { crossOrigin: 'anonymous' });
      const left = Number(cell.left) || 0;
      const top = Number(cell.top) || 0;
      const width = Math.max(MIN_CELL_SIZE, cell.getScaledWidth());
      const height = Math.max(MIN_CELL_SIZE, cell.getScaledHeight());

      // Cover the full cell. The clipPath crops only the excess outside the
      // cell; the image itself keeps its original aspect ratio.
      const scale = Math.max(width / Math.max(1, image.width), height / Math.max(1, image.height));
      const clipPath = new Rect({
        left,
        top,
        width,
        height,
        originX: 'left',
        originY: 'top',
        absolutePositioned: true,
        fill: '#000000',
        strokeWidth: 0,
        selectable: false,
        evented: false,
      });

      image.set({
        left: left + width / 2,
        top: top + height / 2,
        originX: 'center',
        originY: 'center',
        scaleX: scale,
        scaleY: scale,
        clipPath,
        editorType: 'image',
        id: generateId(),
        name: t('media_editor.layer_image'),
        selectable: true,
        evented: true,
      });

      const slotObjects = canvas.getObjects().filter(
        (object) => (object as EditorFabricObject).collageId === cell.collageId,
      );
      const firstSlotIndex = Math.max(0, canvas.getObjects().indexOf(cell));
      slotObjects.forEach((object) => canvas.remove(object));
      canvas.insertAt(firstSlotIndex, image);
      canvas.setActiveObject(image);
      setActiveTool('select');
      canvas.requestRenderAll();
      pushHistory(canvas);
    } catch (error) {
      console.error('Failed to insert image into collage cell', error);
    } finally {
      URL.revokeObjectURL(objectUrl);
      targetCellRef.current = null;
    }
  }, [canvas, pushHistory, setActiveTool, t]);

  const applyLayout = useCallback(async (layout: CollageLayout) => {
    if (!canvas || isApplyingLayoutRef.current) return;
    isApplyingLayoutRef.current = true;

    const previousSuspended = historySuspendedRef.current;
    historySuspendedRef.current = true;
    let flattenedImage: FabricImage | null = null;
    let applied = false;

    try {
      // Rasterize once before changing the object tree. This preserves all
      // filters, drawings, text, stickers and existing image layers.
      flattenedImage = await rasterizeCurrentCanvas();
      if (!flattenedImage) return;

      const width = Math.max(1, Math.round(canvas.getWidth()));
      const height = Math.max(1, Math.round(canvas.getHeight()));
      const gap = Math.max(2, Math.round(Math.min(width, height) * 0.008));

      const addSlot = (
        left: number,
        top: number,
        slotWidth: number,
        slotHeight: number,
        existingImage: FabricImage | null,
      ) => {
        const safeWidth = Math.max(MIN_CELL_SIZE, slotWidth);
        const safeHeight = Math.max(MIN_CELL_SIZE, slotHeight);

        if (existingImage) {
          // Keep the whole previous canvas visible in the first cell. Using
          // independent scales intentionally fills the complete cell without
          // cutting off any part of the original composition.
          existingImage.set({
            left,
            top,
            originX: 'left',
            originY: 'top',
            scaleX: safeWidth / Math.max(1, existingImage.width),
            scaleY: safeHeight / Math.max(1, existingImage.height),
            angle: 0,
            flipX: false,
            flipY: false,
            clipPath: undefined,
            isBackground: true,
            isLocked: true,
            editorType: 'background',
            name: t('media_editor.layer_image'),
            selectable: false,
            evented: false,
          });
          canvas.add(existingImage);
          backgroundImageRef.current = existingImage as EditorFabricObject;
          return;
        }

        const collageId = generateId();
        const slot = new Rect({
          left,
          top,
          width: safeWidth,
          height: safeHeight,
          originX: 'left',
          originY: 'top',
          fill: '#303034',
          stroke: '#45454a',
          strokeWidth: Math.max(1, width * 0.001),
          editorType: 'shape',
          id: generateId(),
          name: t('media_editor.layer_shape'),
          isCollageCell: true,
          collageId,
          hoverCursor: 'pointer',
          selectable: false,
          evented: true,
        }) as CollageCell;

        const hint = new IText(t('media_editor.add_text'), {
          left: left + safeWidth / 2,
          top: top + safeHeight / 2,
          originX: 'center',
          originY: 'center',
          fill: '#b0b0b5',
          fontFamily: 'Tahoma',
          fontSize: Math.max(18, Math.min(width, height) * 0.035),
          textAlign: 'center',
          selectable: false,
          evented: false,
          id: generateId(),
          name: t('media_editor.layer_text'),
          editorType: 'text',
          collageId,
        });

        canvas.add(slot, hint);
      };

      // Clearing and rebuilding is one atomic history transaction.
      canvas.discardActiveObject();
      canvas.clear();
      canvas.backgroundColor = '#1a1a1c';
      canvas.setDimensions({ width, height }, { backstoreOnly: true });

      // Empty gaps are painted by the canvas background color. The flattened
      // photo itself is the real background layer, so filters and transforms
      // continue to target the photo rather than an empty rectangle.
      if (layout === 'split-v') {
        const slotWidth = (width - gap) / 2;
        addSlot(0, 0, slotWidth, height, flattenedImage);
        addSlot(slotWidth + gap, 0, slotWidth, height, null);
      } else if (layout === 'split-h') {
        const slotHeight = (height - gap) / 2;
        addSlot(0, 0, width, slotHeight, flattenedImage);
        addSlot(0, slotHeight + gap, width, slotHeight, null);
      } else {
        const slotWidth = (width - gap) / 2;
        const slotHeight = (height - gap) / 2;
        addSlot(0, 0, slotWidth, slotHeight, flattenedImage);
        addSlot(slotWidth + gap, 0, slotWidth, slotHeight, null);
        addSlot(0, slotHeight + gap, slotWidth, slotHeight, null);
        addSlot(slotWidth + gap, slotHeight + gap, slotWidth, slotHeight, null);
      }

      applied = true;
      canvas.requestRenderAll();
    } catch (error) {
      console.error('Failed to create collage layout', error);
    } finally {
      historySuspendedRef.current = previousSuspended;
      isApplyingLayoutRef.current = false;
    }

    if (flattenedImage && applied) {
      fitCanvasToContainer(canvas, zoom);
      canvas.requestRenderAll();
      pushHistory(canvas);
      setActiveTool('select');
    }
  }, [
    canvas,
    rasterizeCurrentCanvas,
    historySuspendedRef,
    t,
    backgroundImageRef,
    fitCanvasToContainer,
    zoom,
    pushHistory,
    setActiveTool,
  ]);

  return {
    id: 'collage',
    isActive,
    renderSidebarButton: () => (
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />
    ),
    renderSettingsPanel: () => {
      if (!isActive) return null;
      return (
        <div className="flex flex-col gap-4">
          <PropertyLabel>{t('media_editor.tool_collage') === 'media_editor.tool_collage' ? 'Колаж' : t('media_editor.tool_collage')}</PropertyLabel>
          <p className="text-[11px] text-text-muted leading-relaxed m-0">
            Натисни на порожню комірку, щоб додати фотографію. Перше фото містить поточний результат редагування.
          </p>
          <div className="flex flex-col gap-2">
            <SmallButton disabled={!canvas || isApplyingLayoutRef.current} onClick={() => void applyLayout('split-v')}>
              2 вертикально
            </SmallButton>
            <SmallButton disabled={!canvas || isApplyingLayoutRef.current} onClick={() => void applyLayout('split-h')}>
              2 горизонтально
            </SmallButton>
            <SmallButton disabled={!canvas || isApplyingLayoutRef.current} onClick={() => void applyLayout('grid-4')}>
              Сітка 4
            </SmallButton>
          </div>
        </div>
      );
    },
  };
};
