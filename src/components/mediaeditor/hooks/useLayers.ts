import { useCallback, useRef, useState } from 'react';
import { Rect, type Canvas } from 'fabric';
import { generateId } from '../../constants';
import type { EditorFabricObject, EditorLayer, Translate } from '../../types/editor.types';
import type { MutableRefObject } from 'react';
import { getFolderVisibility, getNextFolderVisibility } from '../../utils/folderVisibility';

export interface LayerActions {
  setActiveFolderId: (id: string | null) => void;
  toggleVisibility: (layer: EditorLayer) => void;
  duplicate: (layer: EditorLayer) => Promise<void>;
  remove: (layer: EditorLayer) => void;
  selectLayer: (layer: EditorLayer) => void;
  rename: (layer: EditorLayer, newName: string) => void;
  createEmptyGroup: () => void;
  moveLayer: (sourceId: string, targetId: string, position: 'before' | 'after' | 'inside') => void;
}

export const useLayers = (t: Translate) => {
  const [layers, setLayers] = useState<EditorLayer[]>([]);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const translateRef = useRef(t);
  translateRef.current = t;

  const syncLayers = useCallback((canvas: Canvas | null) => {
    if (!canvas) return;
    const allObjects = canvas.getObjects().filter(
      (object) => object.editorType !== 'crop' && object.editorType !== 'crop_overlay',
    ) as EditorFabricObject[];

    // IDs must live on the Fabric object, not be generated during every React render.
    allObjects.forEach((object) => {
      if (!object.id) object.set('id', generateId());
    });

    const folderLayers = new Map<string, EditorLayer>();
    allObjects.filter((object) => object.editorType === 'folder').forEach((folder) => {
      const id = folder.id as string;
      folderLayers.set(id, {
        id,
        type: 'folder',
        name: folder.name || translateRef.current('media_editor.layer_group'),
        visible: getFolderVisibility(folder.folderVisible),
        isGroup: true,
        isBg: false,
        obj: folder,
        children: [],
      });
    });

    const root: EditorLayer[] = [];
    // Fabric stores bottom-to-top. The layer panel displays top-to-bottom.
    [...allObjects].reverse().forEach((object) => {
      if (object.editorType === 'folder') {
        const folder = folderLayers.get(object.id as string);
        if (folder) root.push(folder);
        return;
      }

      const isBackground = Boolean(object.isBackground || object.editorType === 'background' || object.isLocked);
      const layer: EditorLayer = {
        id: object.id as string,
        type: object.editorType || object.type,
        name: object.name || (isBackground
          ? translateRef.current('media_editor.filter_original')
          : translateRef.current('media_editor.layer_shape')),
        visible: object.visible,
        isGroup: false,
        isBg: isBackground,
        obj: object,
        folderId: object.folderId ?? null,
      };

      const folder = object.folderId ? folderLayers.get(object.folderId) : undefined;
      if (folder) folder.children?.push(layer);
      else root.push(layer);
    });

    setLayers(root);
  }, []);

  const getLayerActions = useCallback((
    canvas: Canvas | null,
    pushHistory: (canvas?: Canvas | null) => void,
    historySuspendedRef: MutableRefObject<boolean>,
  ): LayerActions => ({
    setActiveFolderId: (id) => setActiveFolderId(id),

    toggleVisibility: (layer) => {
      if (!canvas) return;
      const nextVisible = layer.isGroup
        ? getNextFolderVisibility(layer.visible)
        : !layer.obj.visible;
      if (layer.isGroup) {
        // Keep the marker itself hidden and serialize logical folder visibility.
        layer.obj.set('folderVisible', nextVisible);
        canvas.getObjects().forEach((object) => {
          if (object.folderId === layer.id) object.set('visible', nextVisible);
        });
      } else {
        layer.obj.set('visible', nextVisible);
      }
      canvas.requestRenderAll();
      syncLayers(canvas);
      pushHistory(canvas);
    },

    duplicate: async (layer) => {
      if (!canvas || layer.isBg || layer.isGroup) return;
      const clone = await layer.obj.clone([
        'id', 'editorType', 'name', 'folderId', 'lockRotation',
        'blurIntensity', 'editorFilterType', 'editorFilterAmount',
        'richTextContent',
      ]);
      clone.set({
        id: generateId(),
        left: (layer.obj.left || 0) + 30,
        top: (layer.obj.top || 0) + 30,
      });
      canvas.add(clone);
      canvas.setActiveObject(clone);
      canvas.requestRenderAll();
      syncLayers(canvas);
      pushHistory(canvas);
    },

    remove: (layer) => {
      if (!canvas || layer.isBg) return;
      const previous = historySuspendedRef.current;
      historySuspendedRef.current = true;
      try {
        if (layer.isGroup) {
          canvas.getObjects()
            .filter((object) => object.folderId === layer.id)
            .forEach((object) => canvas.remove(object));
          if (activeFolderId === layer.id) setActiveFolderId(null);
        }
        canvas.remove(layer.obj);
        canvas.discardActiveObject();
      } finally {
        historySuspendedRef.current = previous;
      }
      canvas.requestRenderAll();
      syncLayers(canvas);
      pushHistory(canvas);
    },

    selectLayer: (layer) => {
      if (!canvas) return;
      setActiveFolderId(null);
      if (layer.isBg || layer.isGroup) canvas.discardActiveObject();
      else canvas.setActiveObject(layer.obj);
      canvas.requestRenderAll();
    },

    rename: (layer, newName) => {
      if (!canvas || !newName.trim()) return;
      layer.obj.set('name', newName.trim());
      syncLayers(canvas);
      pushHistory(canvas);
    },

    createEmptyGroup: () => {
      if (!canvas) return;
      const folderId = generateId();
      const folderMarker = new Rect({
        left: -10000,
        top: -10000,
        width: 1,
        height: 1,
        visible: false,
        selectable: false,
        evented: false,
        excludeFromExport: false,
        id: folderId,
        name: translateRef.current('media_editor.layer_group'),
        editorType: 'folder',
        folderVisible: true,
      });
      const previous = historySuspendedRef.current;
      historySuspendedRef.current = true;
      try {
        canvas.add(folderMarker);
        setActiveFolderId(folderId);
      } finally {
        historySuspendedRef.current = previous;
      }
      syncLayers(canvas);
      pushHistory(canvas);
    },

    moveLayer: (sourceId, targetId, position) => {
      if (!canvas || sourceId === targetId) return;
      const objects = canvas.getObjects();
      const source = objects.find((object) => object.id === sourceId) as EditorFabricObject | undefined;
      const target = objects.find((object) => object.id === targetId) as EditorFabricObject | undefined;
      if (!source || !target || source.isBackground || source.editorType === 'background' || source.isLocked) return;

      // Folder nesting is intentionally flat; disallow moving a folder inside another folder.
      if (source.editorType === 'folder' && position === 'inside') return;
      if (target.editorType === 'folder' && source.editorType === 'folder') return;

      const previous = historySuspendedRef.current;
      historySuspendedRef.current = true;
      try {
        if (position === 'inside' && target.editorType === 'folder') {
          source.set('folderId', target.id ?? null);
        } else {
          source.set('folderId', target.folderId ?? null);
          const sourceIndex = objects.indexOf(source);
          const targetIndex = objects.indexOf(target);
          // The layer panel is top-to-bottom, while Fabric stores bottom-to-top.
          // `before` therefore means a higher Fabric index than the target.
          let destinationIndex: number;
          if (position === 'before') {
            destinationIndex = sourceIndex < targetIndex ? targetIndex : targetIndex + 1;
          } else {
            destinationIndex = sourceIndex < targetIndex ? targetIndex - 1 : targetIndex;
          }
          if (sourceIndex !== destinationIndex) {
            canvas.moveObjectTo(source, Math.max(0, destinationIndex));
          }
        }
      } finally {
        historySuspendedRef.current = previous;
      }
      canvas.requestRenderAll();
      syncLayers(canvas);
      pushHistory(canvas);
    },
  }), [activeFolderId, syncLayers]);

  return { layers, syncLayers, getLayerActions, activeFolderId, setActiveFolderId };
};
