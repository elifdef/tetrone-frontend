import { useEffect } from 'react';
import type { MutableRefObject } from 'react';
import { FabricImage, Rect, filters, type Canvas, type FabricObject } from 'fabric';
import type { EditorFabricObject } from '../types/editor.types';

export const useCensorEffect = (
  canvas: Canvas | null,
  historySuspendedRef: MutableRefObject<boolean>,
  pushHistory: (canvas?: Canvas | null) => void,
) => {
  useEffect(() => {
    if (!canvas) return undefined;

    const inFlight = new WeakSet<FabricObject>();

    const updatePreview = (object: EditorFabricObject) => {
      const preview = object.previewRect;
      if (!preview) {
        object.set('opacity', 0);
        const rect = new Rect({
          left: object.left,
          top: object.top,
          width: object.width,
          height: object.height,
          scaleX: object.scaleX,
          scaleY: object.scaleY,
          angle: object.angle,
          originX: object.originX,
          originY: object.originY,
          fill: 'rgba(150,150,150,0.5)',
          stroke: '#ffffff',
          strokeDashArray: [5, 5],
          strokeWidth: 1,
          selectable: false,
          evented: false,
          excludeFromExport: true,
        });
        object.previewRect = rect;
        canvas.add(rect);
      } else {
        preview.set({
          left: object.left,
          top: object.top,
          width: object.width,
          height: object.height,
          scaleX: object.scaleX,
          scaleY: object.scaleY,
          angle: object.angle,
        });
      }
      canvas.requestRenderAll();
    };

    const updateCensor = async (object: EditorFabricObject) => {
      if (inFlight.has(object) || !canvas.getObjects().includes(object)) return;
      inFlight.add(object);
      const previousOpacity = object.opacity;
      const previousVisible = object.visible;
      const previous = historySuspendedRef.current;
      let didCommit = false;
      historySuspendedRef.current = true;

      try {
        if (object.previewRect) {
          canvas.remove(object.previewRect);
          object.previewRect = null;
        }

        const bounds = object.getBoundingRect();
        if (bounds.width <= 0 || bounds.height <= 0) return;

        object.set({ visible: false, opacity: 0 });
        canvas.requestRenderAll();

        const croppedCanvas = canvas.toCanvasElement(1, {
          left: bounds.left,
          top: bounds.top,
          width: bounds.width,
          height: bounds.height,
        });
        const dataUrl = croppedCanvas.toDataURL('image/png');
        const sourceImage = await FabricImage.fromURL(dataUrl, { crossOrigin: 'anonymous' });

        const intensity = Math.min(1, Math.max(0, object.blurIntensity ?? 0.5));
        const replacement = new FabricImage(sourceImage.getElement(), {
          left: bounds.left,
          top: bounds.top,
          originX: 'left',
          originY: 'top',
          scaleX: bounds.width / Math.max(1, sourceImage.width),
          scaleY: bounds.height / Math.max(1, sourceImage.height),
          editorType: 'censor',
          id: object.id,
          name: object.name,
          lockRotation: true,
          folderId: object.folderId ?? null,
          blurIntensity: intensity,
        });
        replacement.filters = [new filters.Blur({ blur: intensity })];
        replacement.applyFilters();

        const index = canvas.getObjects().indexOf(object);
        canvas.remove(object);
        canvas.insertAt(Math.max(0, index), replacement);
        canvas.setActiveObject(replacement);
        canvas.requestRenderAll();
        didCommit = true;
      } catch (error) {
        console.error('Failed to apply censor blur', error);
        if (canvas.getObjects().includes(object)) {
          object.set({ visible: previousVisible, opacity: previousOpacity ?? 1 });
          if (object.previewRect) {
            canvas.remove(object.previewRect);
            object.previewRect = null;
          }
        }
      } finally {
        historySuspendedRef.current = previous;
        inFlight.delete(object);
        canvas.requestRenderAll();
      }
      if (didCommit) pushHistory(canvas);
    };

    const onMoving = (event: { target?: FabricObject }) => {
      const object = event.target as EditorFabricObject | undefined;
      if (!object || object.editorType !== 'censor' || object.type === 'image') return;
      updatePreview(object);
    };

    const onModified = (event: { target?: FabricObject }) => {
      const object = event.target as EditorFabricObject | undefined;
      if (!object || historySuspendedRef.current) return;
      if (object.editorType === 'censor' && object.type !== 'image') {
        void updateCensor(object);
      } else {
        pushHistory(canvas);
      }
    };

    canvas.on('object:moving', onMoving);
    canvas.on('object:scaling', onMoving);
    canvas.on('object:modified', onModified);

    return () => {
      canvas.off('object:moving', onMoving);
      canvas.off('object:scaling', onMoving);
      canvas.off('object:modified', onModified);
    };
  }, [canvas, pushHistory, historySuspendedRef]);
};
