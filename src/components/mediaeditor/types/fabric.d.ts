import 'fabric';
import type { EditorObjectType } from './editor.types';

declare module 'fabric' {
  interface FabricObject {
    id?: string;
    name?: string;
    editorType?: EditorObjectType;
    isBackground?: boolean;
    isLocked?: boolean;
    folderId?: string | null;
    folderVisible?: boolean;
    lockRotation?: boolean;
    blurIntensity?: number;
    editorFilterType?: string;
    editorFilterAmount?: number;
    richTextContent?: unknown;
    isCollageCell?: boolean;
    collageId?: string;
    /** Runtime-only helper; deliberately excluded from serialization. */
    previewRect?: FabricObject | null;
  }

  interface ObjectEvents {
    'richtext:changed': { target?: FabricObject };
  }

  interface SerializedObjectProps {
    id?: string;
    name?: string;
    editorType?: EditorObjectType;
    isBackground?: boolean;
    isLocked?: boolean;
    folderId?: string | null;
    folderVisible?: boolean;
    lockRotation?: boolean;
    blurIntensity?: number;
    editorFilterType?: string;
    editorFilterAmount?: number;
    richTextContent?: unknown;
    isCollageCell?: boolean;
    collageId?: string;
  }
}
