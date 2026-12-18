import type { Canvas, FabricObject } from 'fabric';
import type { MutableRefObject, RefObject } from 'react';

export type Translate = (key: string) => string;

export type EditorObjectType =
  | 'background'
  | 'shape'
  | 'image'
  | 'text'
  | 'richtext'
  | 'censor'
  | 'folder'
  | 'crop'
  | 'crop_overlay';

export type EditorTool =
  | 'select'
  | 'shapes'
  | 'text'
  | 'filter'
  | 'transform'
  | 'crop'
  | 'collage'
  | 'meme'
  | 'stickers';

export type ShapeType =
  | 'rect'
  | 'circle'
  | 'triangle'
  | 'ellipse'
  | 'diamond'
  | 'hexagon'
  | 'star'
  | 'line'
  | 'arrow'
  | 'pencil'
  | 'highlight'
  | 'censor';

export type CropRatio = 'free' | 'square' | 'landscape' | 'classic' | 'portrait';

export interface MediaEditorFileSource {
  url?: string;
  src?: string;
}

export type MediaEditorFile = File | string | MediaEditorFileSource;

export type EditorFabricObject = FabricObject & {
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
  previewRect?: FabricObject | null;
};

export interface EditorLayer {
  id: string;
  type: string;
  name: string;
  visible: boolean;
  isGroup: boolean;
  isBg: boolean;
  obj: EditorFabricObject;
  folderId?: string | null;
  children?: EditorLayer[];
}

export interface EditorCoreState {
  canvas: Canvas | null;
  activeTool: EditorTool;
  zoom: number;
  layers: EditorLayer[];
  isCanvasReady: boolean;
  selectedObject: EditorFabricObject | null;
  activeFolderId: string | null;
  canUndo: boolean;
  canRedo: boolean;
  historyVersion: number;
}

export interface EditorCoreRefs {
  canvasContainerRef: RefObject<HTMLDivElement | null>;
  canvasHostRef: RefObject<HTMLDivElement | null>;
  overlayHostRef: RefObject<HTMLDivElement | null>;
  canvasRef: MutableRefObject<Canvas | null>;
  backgroundImageRef: MutableRefObject<EditorFabricObject | null>;
  historySuspendedRef: MutableRefObject<boolean>;
}

export interface EditorCoreActions {
  setActiveTool: (tool: EditorTool) => void;
  setZoomSafe: (zoom: number) => void;
  undo: () => Promise<void>;
  redo: () => Promise<void>;
  pushHistory: (canvas?: Canvas | null) => void;
  fitCanvasToContainer: (canvas: Canvas, zoom?: number) => void;
  deleteSelected: () => void;
  groupObjects: () => void;
  ungroupObjects: () => void;
  mergeGroup: () => Promise<void>;
  handleSave: (file: MediaEditorFile, callback: (file: File) => void) => Promise<void>;
  addOverlayImage: (file: File) => Promise<void>;
  rasterizeCurrentCanvas: () => Promise<import('fabric').FabricImage | null>;
  getBackground: (canvas?: Canvas | null) => EditorFabricObject | null;
  layerActions: import('../hooks/core/useLayers').LayerActions;
}

export interface EditorCore {
  refs: EditorCoreRefs;
  state: EditorCoreState;
  actions: EditorCoreActions;
}

export interface MediaEditorProps {
  isOpen: boolean;
  file: MediaEditorFile | null;
  onSave: (file: File) => void;
  t: Translate;
  stickerPacks?: unknown[];
}

export interface CanvasSnapshot {
  json: Record<string, unknown>;
  width: number;
  height: number;
  backgroundColor: string;
  signature: string;
}

export interface HistoryState {
  stack: CanvasSnapshot[];
  index: number;
  lastSignature: string;
}

export interface Point {
  x: number;
  y: number;
}
