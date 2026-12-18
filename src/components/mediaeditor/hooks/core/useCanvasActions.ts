import { useCallback } from 'react';
import type { MutableRefObject } from 'react';
import { ActiveSelection, FabricImage, Group, type Canvas } from 'fabric';
import { generateId } from '../../constants';
import type { EditorFabricObject, MediaEditorFile, Translate } from '../../types/editor.types';
import { addRichTextRasterLayers, exportCanvasToBlob } from './canvasExport';

interface UseCanvasActionsOptions {
  canvas: Canvas | null;
  t: Translate;
  historySuspendedRef: MutableRefObject<boolean>;
  pushHistory: (canvas?: Canvas | null) => void;
  getBackground: (canvas?: Canvas | null) => EditorFabricObject | null;
}

const withSuspendedHistory = async <T,>(
  suspendedRef: MutableRefObject<boolean>,
  operation: () => T | Promise<T>,
): Promise<T> => {
  const previous = suspendedRef.current;
  suspendedRef.current = true;
  try {
    return await operation();
  } finally {
    suspendedRef.current = previous;
  }
};

export const useCanvasActions = ({
  canvas,
  t,
  historySuspendedRef,
  pushHistory,
  getBackground,
}: UseCanvasActionsOptions) => {
  const groupObjects = useCallback(() => {
    if (!canvas) return;
    const activeObject = canvas.getActiveObject();
    if (!(activeObject instanceof ActiveSelection)) return;

    const previous = historySuspendedRef.current;
    historySuspendedRef.current = true;
    try {
      activeObject.toGroup();
      const group = canvas.getActiveObject();
      if (group instanceof Group) {
        group.set({
          id: generateId(),
          name: t('media_editor.layer_shape'),
          editorType: 'shape',
        });
      }
    } finally {
      historySuspendedRef.current = previous;
    }
    canvas.requestRenderAll();
    pushHistory(canvas);
  }, [canvas, historySuspendedRef, pushHistory, t]);

  const ungroupObjects = useCallback(() => {
    if (!canvas) return;
    const activeObject = canvas.getActiveObject();
    if (!(activeObject instanceof Group)) return;

    const previous = historySuspendedRef.current;
    historySuspendedRef.current = true;
    try {
      activeObject.toActiveSelection();
    } finally {
      historySuspendedRef.current = previous;
    }
    canvas.requestRenderAll();
    pushHistory(canvas);
  }, [canvas, historySuspendedRef, pushHistory]);

  const mergeGroup = useCallback(async () => {
    if (!canvas) return;
    const activeObject = canvas.getActiveObject();
    if (!(activeObject instanceof Group)) return;

    try {
      await withSuspendedHistory(historySuspendedRef, async () => {
        const flattened = activeObject.toDataURL({ format: 'png', multiplier: 2 });
        const image = await FabricImage.fromURL(flattened, { crossOrigin: 'anonymous' });
        image.set({
          left: activeObject.left,
          top: activeObject.top,
          originX: activeObject.originX,
          originY: activeObject.originY,
          angle: activeObject.angle,
          scaleX: (activeObject.scaleX || 1) / 2,
          scaleY: (activeObject.scaleY || 1) / 2,
          id: generateId(),
          name: t('media_editor.layer_image'),
          editorType: 'image',
        });
        const index = canvas.getObjects().indexOf(activeObject);
        canvas.remove(activeObject);
        canvas.insertAt(Math.max(0, index), image);
        canvas.setActiveObject(image);
      });
      canvas.requestRenderAll();
      pushHistory(canvas);
    } catch (error) {
      console.error('Failed to merge Fabric group', error);
    }
  }, [canvas, historySuspendedRef, pushHistory, t]);

  const deleteSelected = useCallback((setSelectedObject?: (value: EditorFabricObject | null) => void) => {
    if (!canvas) return;
    const background = getBackground(canvas);
    const objects = canvas.getActiveObjects().filter((object) => object !== background);
    if (objects.length === 0) return;

    const previous = historySuspendedRef.current;
    historySuspendedRef.current = true;
    try {
      canvas.discardActiveObject();
      objects.forEach((object) => canvas.remove(object));
    } finally {
      historySuspendedRef.current = previous;
    }

    setSelectedObject?.(null);
    canvas.requestRenderAll();
    pushHistory(canvas);
  }, [canvas, getBackground, historySuspendedRef, pushHistory]);

  const addOverlayImage = useCallback(async (file: File) => {
    if (!canvas || !file.type.startsWith('image/')) return;
    const objectUrl = URL.createObjectURL(file);
    try {
      const image = await FabricImage.fromURL(objectUrl, { crossOrigin: 'anonymous' });
      const maxWidth = canvas.getWidth() * 0.8;
      const maxHeight = canvas.getHeight() * 0.8;
      const scale = Math.min(1, maxWidth / Math.max(1, image.width), maxHeight / Math.max(1, image.height));
      image.set({
        left: canvas.getWidth() / 2,
        top: canvas.getHeight() / 2,
        originX: 'center',
        originY: 'center',
        scaleX: scale,
        scaleY: scale,
        id: generateId(),
        name: t('media_editor.layer_image'),
        editorType: 'image',
      });
      canvas.add(image);
      canvas.setActiveObject(image);
      canvas.requestRenderAll();
      pushHistory(canvas);
    } catch (error) {
      console.error('Failed to add image layer', error);
      throw error;
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }, [canvas, pushHistory, t]);

  const rasterizeCurrentCanvas = useCallback(async (): Promise<FabricImage | null> => {
    if (!canvas) return null;
    const hiddenObjects = canvas.getObjects().filter(
      (object) => object.editorType === 'crop' || object.editorType === 'crop_overlay',
    );
    const previousVisibility = hiddenObjects.map((object) => object.visible);
    let richTextState: Awaited<ReturnType<typeof addRichTextRasterLayers>> | null = null;
    try {
      hiddenObjects.forEach((object) => { object.visible = false; });
      richTextState = await addRichTextRasterLayers(canvas);
      const dataUrl = canvas.toCanvasElement(1).toDataURL('image/png');
      return await FabricImage.fromURL(dataUrl, { crossOrigin: 'anonymous' });
    } catch (error) {
      console.error('Failed to rasterize canvas', error);
      return null;
    } finally {
      richTextState?.cleanup();
      hiddenObjects.forEach((object, index) => { object.visible = previousVisibility[index] ?? true; });
      canvas.requestRenderAll();
    }
  }, [canvas]);

  const handleSave = useCallback(async (
    currentFile: MediaEditorFile,
    saveCallback: (file: File) => void,
  ) => {
    if (!canvas) return;
    let richTextState: Awaited<ReturnType<typeof addRichTextRasterLayers>> | null = null;
    const cropObjects = canvas.getObjects().filter(
      (object) => object.editorType === 'crop' || object.editorType === 'crop_overlay',
    );
    const cropVisibility = cropObjects.map((object) => object.visible);

    try {
      pushHistory(canvas);
      cropObjects.forEach((object) => { object.visible = false; });
      canvas.discardActiveObject();
      richTextState = await addRichTextRasterLayers(canvas);

      const requestedType = currentFile instanceof File && currentFile.type
        ? currentFile.type
        : 'image/png';
      const safeType = ['image/png', 'image/jpeg', 'image/webp'].includes(requestedType)
        ? requestedType
        : 'image/png';
      const blob = await exportCanvasToBlob(canvas, safeType, 0.95);
      const finalType = blob.type || safeType;
      const extension = finalType === 'image/jpeg'
        ? 'jpg'
        : finalType === 'image/webp' ? 'webp' : 'png';
      saveCallback(new File([blob], `edited_image.${extension}`, {
        type: finalType,
        lastModified: Date.now(),
      }));
    } catch (error) {
      console.error('Save failed', error);
    } finally {
      richTextState?.cleanup();
      cropObjects.forEach((object, index) => {
        object.visible = cropVisibility[index] ?? true;
      });
      canvas.requestRenderAll();
    }
  }, [canvas, pushHistory]);

  return {
    groupObjects,
    ungroupObjects,
    mergeGroup,
    deleteSelected,
    handleSave,
    addOverlayImage,
    rasterizeCurrentCanvas,
  };
};
