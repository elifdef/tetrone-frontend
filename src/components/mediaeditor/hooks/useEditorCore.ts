import { useCallback, useEffect, useRef, useState } from 'react';
import { FabricImage, FabricObject, type Canvas } from 'fabric';
import '../fabric-setup';
import { useHistory } from './core/useHistory';
import { useLayers } from './core/useLayers';
import { useCanvasActions } from './core/useCanvasActions';
import { useCanvasInit } from './core/useCanvasInit';
import { useCensorEffect } from './useCensorEffect';
import type {
  EditorFabricObject,
  EditorTool,
  MediaEditorFile,
  Translate,
} from '../types/editor.types';

FabricObject.prototype.set({
  transparentCorners: false,
  cornerColor: '#ffffff',
  cornerStrokeColor: '#1a1a1c',
  cornerSize: 16,
  touchCornerSize: 24,
  cornerStyle: 'circle',
  borderColor: '#5B9BD5',
  borderScaleFactor: 2.5,
  padding: 10,
});

interface UseEditorCoreProps {
  isOpen: boolean;
  file: MediaEditorFile | null;
  onSave: (file: File) => void;
  t: Translate;
}

const clampZoom = (value: number) => Math.min(2, Math.max(0.5, Number(value) || 1));

export const useEditorCore = ({ isOpen, file, t }: UseEditorCoreProps) => {
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const overlayHostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<Canvas | null>(null);
  const backgroundImageRef = useRef<EditorFabricObject | null>(null);

  const [activeTool, setActiveTool] = useState<EditorTool>('select');
  const [zoom, setZoom] = useState(1);
  const [selectedObject, setSelectedObject] = useState<EditorFabricObject | null>(null);
  const [isHistoryRestoring, setIsHistoryRestoring] = useState(false);
  const historyRestoreLockRef = useRef(false);

  const {
    historyRef,
    historySuspendedRef,
    pushHistory: pushHistoryBase,
    initHistory,
    canUndo,
    canRedo,
    historyVersion,
    setHistoryIndex,
  } = useHistory();
  const { layers, syncLayers, getLayerActions, activeFolderId } = useLayers(t);

  const pushHistory = useCallback((targetCanvas?: Canvas | null) => {
    pushHistoryBase(targetCanvas, syncLayers);
  }, [pushHistoryBase, syncLayers]);

  const getBackground = useCallback((targetCanvas?: Canvas | null): EditorFabricObject | null => {
    if (!targetCanvas) return null;
    const objects = targetCanvas.getObjects() as EditorFabricObject[];
    return objects.find((object) => object instanceof FabricImage && (object.isBackground || object.editorType === 'background'))
      ?? objects.find((object) => object.isBackground || object.editorType === 'background')
      ?? objects.find((object) => object.editorType !== 'folder' && object.editorType !== 'crop_overlay')
      ?? null;
  }, []);

  const {
    canvas,
    isCanvasReady,
    fitCanvasToContainer,
  } = useCanvasInit({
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
  });

  const layerActions = getLayerActions(canvas, pushHistory, historySuspendedRef);
  const {
    groupObjects,
    ungroupObjects,
    mergeGroup,
    deleteSelected: deleteSelectedBase,
    handleSave,
    addOverlayImage,
    rasterizeCurrentCanvas,
  } = useCanvasActions({
    canvas,
    t,
    historySuspendedRef,
    pushHistory,
    getBackground,
  });

  useCensorEffect(canvas, historySuspendedRef, pushHistory);

  useEffect(() => {
    if (!canvas) return;
    const canEditObjects = ['select', 'text', 'shapes', 'transform'].includes(activeTool);
    canvas.selection = activeTool === 'select' || activeTool === 'transform';

    canvas.getObjects().forEach((object) => {
      if (object.isBackground || object.editorType === 'background' || object.isLocked) return;
      if (object.editorType === 'crop' || object.editorType === 'crop_overlay') return;
      // Empty collage slots must stay clickable even when another tool is active.
      if (object.isCollageCell) {
        object.evented = true;
        object.selectable = false;
        return;
      }
      object.evented = canEditObjects;
      object.selectable = canEditObjects;
    });

    canvas.defaultCursor = activeTool === 'shapes' ? 'crosshair' : 'default';
    canvas.requestRenderAll();
  }, [activeTool, canvas]);

  useEffect(() => {
    if (!canvas) return undefined;
    const onSelectionChange = () => {
      const active = canvas.getActiveObject() as EditorFabricObject | undefined;
      setSelectedObject(
        active && active.editorType !== 'background' && !active.isBackground
          ? active
          : null,
      );
    };
    canvas.on('selection:created', onSelectionChange);
    canvas.on('selection:updated', onSelectionChange);
    canvas.on('selection:cleared', onSelectionChange);
    return () => {
      canvas.off('selection:created', onSelectionChange);
      canvas.off('selection:updated', onSelectionChange);
      canvas.off('selection:cleared', onSelectionChange);
    };
  }, [canvas]);

  const restoreHistory = useCallback(async (index: number) => {
    if (!canvas || historyRestoreLockRef.current) return;
    const snapshot = historyRef.current.stack[index];
    if (!snapshot) return;

    historyRestoreLockRef.current = true;
    setIsHistoryRestoring(true);
    const previous = historySuspendedRef.current;
    historySuspendedRef.current = true;
    try {
      await canvas.loadFromJSON(snapshot.json);
      canvas.setDimensions({
        width: snapshot.width,
        height: snapshot.height,
      }, { backstoreOnly: true });
      canvas.backgroundColor = snapshot.backgroundColor;
      backgroundImageRef.current = getBackground(canvas);
      canvas.discardActiveObject();
      setSelectedObject(null);
      setHistoryIndex(index);
      syncLayers(canvas);
      fitCanvasToContainer(canvas, zoom);
      canvas.requestRenderAll();
    } catch (error) {
      console.error('Failed to restore editor history', error);
    } finally {
      historySuspendedRef.current = previous;
      historyRestoreLockRef.current = false;
      setIsHistoryRestoring(false);
    }
  }, [
    canvas,
    historyRef,
    historySuspendedRef,
    getBackground,
    fitCanvasToContainer,
    zoom,
    syncLayers,
    setHistoryIndex,
  ]);

  const undo = useCallback(async () => {
    if (!canvas || historyRestoreLockRef.current || historySuspendedRef.current) return;
    pushHistory(canvas);
    const currentIndex = historyRef.current.index;
    if (currentIndex <= 0) return;
    await restoreHistory(currentIndex - 1);
  }, [canvas, pushHistory, restoreHistory, historyRef, historySuspendedRef]);

  const redo = useCallback(async () => {
    if (historyRestoreLockRef.current || historySuspendedRef.current) return;
    const nextIndex = historyRef.current.index + 1;
    if (nextIndex >= historyRef.current.stack.length) return;
    await restoreHistory(nextIndex);
  }, [restoreHistory, historyRef, historySuspendedRef]);

  const deleteSelected = useCallback(() => {
    deleteSelectedBase(setSelectedObject);
  }, [deleteSelectedBase]);

  const setZoomSafe = useCallback((nextZoom: number) => {
    setZoom(clampZoom(nextZoom));
  }, []);

  return {
    refs: {
      canvasContainerRef,
      canvasHostRef,
      overlayHostRef,
      canvasRef,
      backgroundImageRef,
      historySuspendedRef,
    },
    state: {
      canvas,
      activeTool,
      zoom,
      layers,
      isCanvasReady,
      selectedObject,
      activeFolderId,
      canUndo: canUndo && !isHistoryRestoring,
      canRedo: canRedo && !isHistoryRestoring,
      historyVersion,
    },
    actions: {
      setActiveTool,
      setZoomSafe,
      undo,
      redo,
      pushHistory,
      fitCanvasToContainer,
      deleteSelected,
      layerActions,
      getBackground,
      groupObjects,
      ungroupObjects,
      mergeGroup,
      handleSave,
      addOverlayImage,
      rasterizeCurrentCanvas,
    },
  };
};
