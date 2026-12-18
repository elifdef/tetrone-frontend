import { useCallback, useEffect, useRef, useState } from 'react';
import { FabricImage, Rect } from 'fabric';
import { generateId, CROP_RATIOS, OBJECT_PROPS } from '../constants';
import { SvgIcon, SidebarButton, SmallButton, PropertyLabel } from '../EditorUI';
import type { CropRatio, EditorCore, EditorFabricObject } from '../types/editor.types';

const isFabricImage = (value: EditorFabricObject | null | undefined): value is FabricImage & EditorFabricObject =>
  value instanceof FabricImage;

export const useTransform = (core: EditorCore, t: (key: string) => string) => {
  const {
    state: { canvas, activeTool, selectedObject, zoom },
    actions: { setActiveTool, pushHistory, getBackground, fitCanvasToContainer },
    refs: { historySuspendedRef, backgroundImageRef },
  } = core;

  const isTransformActive = activeTool === 'transform';
  const isCropActive = activeTool === 'crop';
  const isActive = isTransformActive || isCropActive;
  const cropRectRef = useRef<Rect | null>(null);
  const [cropRatio, setCropRatio] = useState<CropRatio>('free');

  const background = getBackground(canvas);
  const selectedTarget = selectedObject && selectedObject.editorType !== 'crop'
    ? selectedObject
    : null;
  const transformTarget = selectedTarget ?? (isFabricImage(background) ? background : null);
  const canTransform = Boolean(transformTarget);

  const transformSelected = useCallback(async (action: 'rotL' | 'rotR' | 'flipH' | 'flipV' | 'dup') => {
    if (!canvas) return;

    const active = canvas.getActiveObject() as EditorFabricObject | undefined;
    const base = getBackground(canvas);
    const explicitlySelected = active && active.editorType !== 'crop' ? active : null;
    const target = explicitlySelected ?? (isFabricImage(base) ? base : null);
    if (!target) return;

    const isBaseImage = target === base;
    if (action === 'dup') {
      // Duplicating the locked source background creates an overlapping copy
      // which looks like a failed operation, so duplication requires a layer.
      if (isBaseImage) return;
      const clone = await target.clone([...OBJECT_PROPS]);
      clone.set({
        left: (target.left || 0) + 30,
        top: (target.top || 0) + 30,
        id: generateId(),
        isBackground: false,
        selectable: true,
        evented: true,
      });
      canvas.add(clone);
      canvas.setActiveObject(clone);
    } else if (action === 'flipH') {
      target.set('flipX', !target.flipX);
      target.setCoords();
    } else if (action === 'flipV') {
      target.set('flipY', !target.flipY);
      target.setCoords();
    } else {
      const nextAngle = (target.angle || 0) + (action === 'rotL' ? -90 : 90);
      target.rotate(nextAngle);
      target.setCoords();

      // Rotate the original photo around its center and resize the scene to
      // its new bounds, otherwise a 90° rotation is clipped by the old canvas.
      if (isBaseImage && isFabricImage(target)) {
        const bounds = target.getBoundingRect();
        const nextWidth = Math.max(1, Math.ceil(bounds.width));
        const nextHeight = Math.max(1, Math.ceil(bounds.height));
        canvas.setDimensions({ width: nextWidth, height: nextHeight }, { backstoreOnly: true });
        target.set({
          left: nextWidth / 2,
          top: nextHeight / 2,
          originX: 'center',
          originY: 'center',
        });
        target.setCoords();
        backgroundImageRef.current = target;
        fitCanvasToContainer(canvas, zoom);
      }
    }

    canvas.requestRenderAll();
    pushHistory(canvas);
  }, [canvas, getBackground, pushHistory, backgroundImageRef, fitCanvasToContainer, zoom]);

  // The crop tool uses only the selection frame. No dark overlay rectangles are
  // drawn, so no accidental dark edges can be baked into the resulting image.
  useEffect(() => {
    if (!canvas) return undefined;

    if (!isCropActive) {
      // Also remove stale overlays left by older editor versions. This is
      // important when a user cancels a crop started before hot reload.
      const staleCropObjects = canvas.getObjects().filter(
        (object) => object.editorType === 'crop' || object.editorType === 'crop_overlay',
      );
      if (staleCropObjects.length > 0 || cropRectRef.current) {
        const previous = historySuspendedRef.current;
        historySuspendedRef.current = true;
        try {
          staleCropObjects.forEach((object) => canvas.remove(object));
          cropRectRef.current = null;
          const active = canvas.getActiveObject();
          if (active?.editorType === 'crop' || active?.editorType === 'crop_overlay') {
            canvas.discardActiveObject();
          }
        } finally {
          historySuspendedRef.current = previous;
        }
        canvas.requestRenderAll();
      }
      return undefined;
    }

    if (cropRectRef.current) return undefined;
    const image = getBackground(canvas);
    if (!image || !canvas.getWidth() || !canvas.getHeight()) return undefined;
    const sceneWidth = canvas.getWidth();
    const sceneHeight = canvas.getHeight();

    const crop = new Rect({
      left: sceneWidth / 2,
      top: sceneHeight / 2,
      originX: 'center',
      originY: 'center',
      width: sceneWidth * 0.7,
      height: sceneHeight * 0.7,
      fill: 'rgba(255,255,255,0.001)',
      stroke: '#ffffff',
      strokeWidth: 2,
      strokeDashArray: [8, 5],
      transparentCorners: false,
      cornerSize: 14,
      cornerColor: '#ffffff',
      cornerStrokeColor: '#252525',
      borderColor: '#5B9BD5',
      lockRotation: true,
      lockUniScaling: false,
      hasControls: true,
      selectable: true,
      evented: true,
      editorType: 'crop',
      id: generateId(),
      name: 'Crop frame',
      excludeFromExport: true,
    });

    const keepInside = () => {
      const width = Math.min(crop.getScaledWidth(), sceneWidth);
      const height = Math.min(crop.getScaledHeight(), sceneHeight);
      crop.set({
        left: Math.max(width / 2, Math.min(sceneWidth - width / 2, crop.left)),
        top: Math.max(height / 2, Math.min(sceneHeight - height / 2, crop.top)),
      });
      crop.setCoords();
      canvas.requestRenderAll();
    };

    const disposeMoving = crop.on('moving', keepInside);
    const disposeScaling = crop.on('scaling', keepInside);
    const previous = historySuspendedRef.current;
    historySuspendedRef.current = true;
    try {
      canvas.add(crop);
      cropRectRef.current = crop;
      canvas.setActiveObject(crop);
      keepInside();
    } finally {
      historySuspendedRef.current = previous;
    }
    canvas.requestRenderAll();

    return () => {
      disposeMoving();
      disposeScaling();
    };
  }, [canvas, isCropActive, getBackground, historySuspendedRef]);

  useEffect(() => {
    const crop = cropRectRef.current;
    const image = getBackground(canvas);
    if (!canvas || !crop || !image || !isCropActive) return;

    const ratio = CROP_RATIOS[cropRatio];
    const sceneWidth = canvas.getWidth();
    const sceneHeight = canvas.getHeight();
    const previous = historySuspendedRef.current;
    historySuspendedRef.current = true;
    try {
      if (!ratio) {
        crop.set('lockUniScaling', false);
      } else {
        let width = crop.getScaledWidth();
        let height = width / ratio;
        const maxWidth = sceneWidth * 0.95;
        const maxHeight = sceneHeight * 0.95;
        if (height > maxHeight) {
          height = maxHeight;
          width = height * ratio;
        }
        if (width > maxWidth) {
          width = maxWidth;
          height = width / ratio;
        }
        crop.set({
          scaleX: width / Math.max(1, crop.width),
          scaleY: height / Math.max(1, crop.height),
          lockUniScaling: true,
        });
        crop.setCoords();
      }
    } finally {
      historySuspendedRef.current = previous;
    }
    canvas.requestRenderAll();
  }, [canvas, cropRatio, getBackground, historySuspendedRef, isCropActive]);

  const finishCrop = useCallback(async () => {
    if (!canvas || !cropRectRef.current) return;
    const crop = cropRectRef.current;
    const width = crop.getScaledWidth();
    const height = crop.getScaledHeight();
    const left = Math.max(0, crop.left - width / 2);
    const top = Math.max(0, crop.top - height / 2);
    const previousSuspended = historySuspendedRef.current;
    const oldTransform = canvas.viewportTransform;
    let objectUrl: string | null = null;
    let applied = false;
    const temporaryCropObjects = canvas.getObjects().filter(
      (object) => object.editorType === 'crop' || object.editorType === 'crop_overlay',
    );
    const previousVisibility = temporaryCropObjects.map((object) => object.visible);

    historySuspendedRef.current = true;
    try {
      canvas.discardActiveObject();

      // Hide every temporary crop object before rasterizing. The frame must
      // never become part of the cropped source image.
      temporaryCropObjects.forEach((object) => { object.visible = false; });
      canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
      canvas.requestRenderAll();

      const output = canvas.toCanvasElement(1, { left, top, width, height });
      const blob = await new Promise<Blob | null>((resolve) => output.toBlob(resolve, 'image/png', 1));
      if (!blob) throw new Error('Crop export returned an empty Blob');

      objectUrl = URL.createObjectURL(blob);
      const croppedImage = await FabricImage.fromURL(objectUrl, { crossOrigin: 'anonymous' });
      croppedImage.set({
        left: 0,
        top: 0,
        originX: 'left',
        originY: 'top',
        scaleX: 1,
        scaleY: 1,
        selectable: false,
        evented: false,
        hoverCursor: 'default',
        isBackground: true,
        editorType: 'background',
        id: generateId(),
        name: t('media_editor.filter_original'),
      });

      canvas.clear();
      canvas.backgroundColor = '#1a1a1c';
      canvas.setDimensions({ width: croppedImage.width, height: croppedImage.height }, { backstoreOnly: true });
      canvas.add(croppedImage);
      canvas.sendObjectToBack(croppedImage);
      backgroundImageRef.current = croppedImage;
      cropRectRef.current = null;
      applied = true;
      fitCanvasToContainer(canvas, zoom);
      canvas.requestRenderAll();
      setActiveTool('select');
    } catch (error) {
      console.error('Failed to crop image', error);
    } finally {
      if (!applied) {
        temporaryCropObjects.forEach((object, index) => {
          object.visible = previousVisibility[index] ?? true;
        });
      }
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      canvas.setViewportTransform(oldTransform);
      historySuspendedRef.current = previousSuspended;
      if (applied) pushHistory(canvas);
      canvas.requestRenderAll();
    }
  }, [canvas, t, setActiveTool, fitCanvasToContainer, zoom, historySuspendedRef, pushHistory, backgroundImageRef]);

  const cancelCrop = useCallback(() => {
    setActiveTool('select');
  }, [setActiveTool]);

  return {
    id: 'transform',
    isActive,
    renderSidebarButton: () => (
      <>
        <SidebarButton
          active={isTransformActive}
          onClick={() => setActiveTool('transform')}
          icon={<SvgIcon name="transform" size={20} />}
          label={t('media_editor.tool_transform')}
        />
        <SidebarButton
          active={activeTool === 'collage'}
          onClick={() => setActiveTool('collage')}
          icon={<SvgIcon name="layout" size={20} />}
          label={t('media_editor.tool_collage') === 'media_editor.tool_collage' ? 'Колаж' : t('media_editor.tool_collage')}
        />
        <SidebarButton
          active={isCropActive}
          onClick={() => setActiveTool(isCropActive ? 'select' : 'crop')}
          icon={<SvgIcon name="crop" size={20} />}
          label={t('media_editor.tool_crop')}
        />
      </>
    ),
    renderSettingsPanel: () => {
      if (!isActive) return null;

      if (isTransformActive) {
        const isBackgroundTarget = Boolean(transformTarget && transformTarget === background);
        return (
          <div className="flex flex-col gap-4">
            <PropertyLabel>{t('media_editor.rotate')} / {t('media_editor.tool_transform')}</PropertyLabel>
            {isBackgroundTarget && (
              <p className="m-0 text-[11px] text-text-muted leading-relaxed">
                Зараз трансформується основне фото. Для окремого шару спочатку вибери його на полотні.
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <SmallButton disabled={!canTransform} onClick={() => void transformSelected('rotL')}>
                <SvgIcon name="rotate-left" size={14} /> {t('media_editor.rotate_left')}
              </SmallButton>
              <SmallButton disabled={!canTransform} onClick={() => void transformSelected('rotR')}>
                <SvgIcon name="rotate-right" size={14} /> {t('media_editor.rotate_right')}
              </SmallButton>
              <SmallButton disabled={!canTransform} onClick={() => void transformSelected('flipH')}>
                <SvgIcon name="flip-h" size={14} /> {t('media_editor.flip_h')}
              </SmallButton>
              <SmallButton disabled={!canTransform} onClick={() => void transformSelected('flipV')}>
                <SvgIcon name="flip-v" size={14} /> {t('media_editor.flip_v')}
              </SmallButton>
            </div>
            <SmallButton disabled={!selectedTarget || selectedTarget === background} onClick={() => void transformSelected('dup')}>
              <SvgIcon name="copy" size={14} /> {t('media_editor.duplicate')}
            </SmallButton>
          </div>
        );
      }

      return (
        <div className="flex flex-col gap-4">
          <PropertyLabel>{t('media_editor.crop_ratio')}</PropertyLabel>
          <div className="flex flex-col gap-2">
            <SmallButton active={cropRatio === 'free'} onClick={() => setCropRatio('free')}>{t('media_editor.ratio_free')}</SmallButton>
            <SmallButton active={cropRatio === 'square'} onClick={() => setCropRatio('square')}>1:1</SmallButton>
            <SmallButton active={cropRatio === 'landscape'} onClick={() => setCropRatio('landscape')}>16:9</SmallButton>
            <SmallButton active={cropRatio === 'classic'} onClick={() => setCropRatio('classic')}>4:3</SmallButton>
            <SmallButton active={cropRatio === 'portrait'} onClick={() => setCropRatio('portrait')}>9:16</SmallButton>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-4">
            <SmallButton onClick={cancelCrop}>
              <SvgIcon name="close" size={13} /> {t('media_editor.cancel_crop')}
            </SmallButton>
            <SmallButton active onClick={() => void finishCrop()}>
              <SvgIcon name="check" size={13} /> {t('media_editor.apply_crop')}
            </SmallButton>
          </div>
        </div>
      );
    },
  };
};
