import { FabricObject } from 'fabric';

/**
 * Register editor metadata once, before any canvas is serialized.
 * Keep runtime-only references (previewRect, DOM nodes, promises) out of this list.
 */
export const EDITOR_CUSTOM_PROPERTIES = [
  'id',
  'name',
  'editorType',
  'isBackground',
  'isLocked',
  'folderId',
  'folderVisible',
  'lockRotation',
  'blurIntensity',
  'editorFilterType',
  'editorFilterAmount',
  'richTextContent',
  'isCollageCell',
  'collageId',
] as const;

FabricObject.customProperties = [...EDITOR_CUSTOM_PROPERTIES];
