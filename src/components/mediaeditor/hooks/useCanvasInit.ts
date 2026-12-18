import { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, FabricImage } from 'fabric';
import type { MutableRefObject, RefObject } from 'react';
import type { EditorFabricObject, MediaEditorFile, Translate } from '../../types/editor.types';

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

interface UseCanvasInitOptions {
  isOpen: boolean;
  file: MediaEditorFile | null;
  canvasContainerRef: RefObject<HTMLDivElement | null>;
  canvasHostRef: RefObject<HTMLDivElement | null>;
  canvasRef: MutableRefObject<Canvas | null>;
  backgroundImageRef: MutableRefObject<EditorFabricObject | null>;
  initHistory: (canvas: Canvas | null) => void;
  syncLayers: (canvas: Canvas) => void;
  t: Translate;
  zoom: number;
}

export const useCanvasInit = ({
  isOpen,
  file,
  canvasContainerRef,
  canvasHostRef,
  canvasRef,
  backgroundImageRef,
  initHistory,
  syncLayers,
  t,
  zoom,
}: UseCanvasInitOptions) => {
  const [canvas, setCanvas] = useState<Canvas | null>(null);
  const [isCanvasReady, setIsCanvasReady] = useState(false);
  const zoomRef = useRef(zoom);
  const translateRef = useRef(t);
  translateRef.current = t;

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  const fitCanvasToContainer = useCallback((targetCanvas: Canvas, targetZoom = 1) => {
    const container = canvasContainerRef.current;
    if (!container || !targetCanvas) return;

    const width = Math.max(1, targetCanvas.getWidth());
    const height = Math.max(1, targetCanvas.getHeight());

    // Measure the real content box. The editor reserves space for the bottom
    // action bar / mobile dock using the container's bounds, not by guessing a
    // fixed padding value. This is important for tall canvases (demotivator).
    const computed = window.getComputedStyle(container);
    const px = (value: string) => {
      const parsed = Number.parseFloat(value);
      return Number.isFinite(parsed) ? parsed : 0;
    };
    const horizontalPadding = px(computed.paddingLeft) + px(computed.paddingRight);
    const verticalPadding = px(computed.paddingTop) + px(computed.paddingBottom);
    const availableWidth = Math.max(1, container.clientWidth - horizontalPadding);
    const availableHeight = Math.max(1, container.clientHeight - verticalPadding);
    const fitScale = Math.min(availableWidth / width, availableHeight / height);
    const displayScale = fitScale * clamp(Number(targetZoom) || 1, 0.5, 2);

    targetCanvas.setDimensions({ width, height }, { backstoreOnly: true });
    targetCanvas.setDimensions({
      width: `${Math.max(1, width * displayScale)}px`,
      height: `${Math.max(1, height * displayScale)}px`,
    }, { cssOnly: true });
    targetCanvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
    targetCanvas.calcOffset();
    targetCanvas.requestRenderAll();
  }, [canvasContainerRef]);

  const prepareBackground = useCallback((image: FabricImage): FabricImage => {
    image.set({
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
      name: translateRef.current('media_editor.filter_original'),
    });
    return image;
  }, []);

  useEffect(() => {
    if (!isOpen || !file || !canvasContainerRef.current || !canvasHostRef.current) return undefined;

    const container = canvasContainerRef.current;
    const canvasHost = canvasHostRef.current;
    let cancelled = false;
    let objectUrl: string | null = null;
    let resizeObserver: ResizeObserver | null = null;
    setIsCanvasReady(false);

    // Fabric lives in its own React-owned host; overlays are rendered in a sibling host.
    canvasHost.replaceChildren();
    const canvasElement = document.createElement('canvas');
    canvasElement.tabIndex = 0;
    canvasHost.appendChild(canvasElement);

    const fabricCanvas = new Canvas(canvasElement, {
      selection: true,
      preserveObjectStacking: true,
      renderOnAddRemove: true,
      enableRetinaScaling: false,
      backgroundColor: '#1a1a1c',
      selectionColor: 'rgba(91,155,213,0.1)',
      selectionBorderColor: '#5B9BD5',
      selectionLineWidth: 1,
    });
    canvasRef.current = fabricCanvas;

    const source = (() => {
      if (file instanceof File) {
        objectUrl = URL.createObjectURL(file);
        return objectUrl;
      }
      if (typeof file === 'string') return file;
      return file.url || file.src || '';
    })();

    if (!source) {
      fabricCanvas.dispose();
      canvasHost.replaceChildren();
      canvasRef.current = null;
      return undefined;
    }

    const initialize = async () => {
      try {
        const image = await FabricImage.fromURL(source, { crossOrigin: 'anonymous' });
        if (cancelled || !image) return;

        fabricCanvas.setDimensions({
          width: Math.max(1, image.width || 1),
          height: Math.max(1, image.height || 1),
        }, { backstoreOnly: true });
        prepareBackground(image);
        fabricCanvas.add(image);
        fabricCanvas.sendObjectToBack(image);
        backgroundImageRef.current = image as EditorFabricObject;

        initHistory(fabricCanvas);
        syncLayers(fabricCanvas);
        setCanvas(fabricCanvas);
        setIsCanvasReady(true);
        requestAnimationFrame(() => {
          if (!cancelled) fitCanvasToContainer(fabricCanvas, zoomRef.current);
        });

        resizeObserver = new ResizeObserver(() => {
          if (!cancelled) fitCanvasToContainer(fabricCanvas, zoomRef.current);
        });
        resizeObserver.observe(container);
      } catch (error) {
        console.error('Media editor canvas initialization failed', error);
        if (!cancelled) setIsCanvasReady(false);
      }
    };

    void initialize();

    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      try {
        fabricCanvas.dispose();
      } catch (error) {
        console.warn('Failed to dispose Fabric canvas', error);
      }
      canvasHost.replaceChildren();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (canvasRef.current === fabricCanvas) canvasRef.current = null;
      backgroundImageRef.current = null;
      setCanvas((current) => current === fabricCanvas ? null : current);
      setIsCanvasReady(false);
    };
  }, [
    file,
    isOpen,
    prepareBackground,
    fitCanvasToContainer,
    initHistory,
    syncLayers,
    canvasContainerRef,
    canvasHostRef,
    canvasRef,
    backgroundImageRef,
  ]);

  // Keep zoom changes independent from image/canvas initialization.
  useEffect(() => {
    if (canvas && isCanvasReady) fitCanvasToContainer(canvas, zoom);
  }, [canvas, isCanvasReady, zoom, fitCanvasToContainer]);

  return { canvas, isCanvasReady, fitCanvasToContainer };
};
