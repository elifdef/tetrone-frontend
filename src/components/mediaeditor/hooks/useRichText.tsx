import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { Rect, type Canvas, type TPointerEventInfo } from 'fabric';
import { generateId } from '../constants';
import { SvgIcon, SidebarButton, PropertyLabel, SmallButton } from '../EditorUI';
import SmartEditor from '../../editor/SmartEditor';
import { buildCanvasFontSizeStyle } from '../../editor/canvasFontSize';
import RichTextComponent from '../../common/RichText';
import '../media-editor.css';
import type { EditorCore, EditorFabricObject } from '../types/editor.types';
import { getCanvasTextFontSize, getDraggedPosition } from '../utils/editorUtils';

interface RichTextOverlayProps {
  canvas: Canvas;
  obj: EditorFabricObject;
  isSelected: boolean;
  isEditing: boolean;
  stickerPacks: unknown[];
  t: (key: string) => string;
  onChange: (value: unknown) => void;
  commitHistory: () => void;
  onFinishEditing: () => void;
}

const isRichTextEmpty = (value: unknown): boolean => {
  if (!value || typeof value !== 'object') return true;
  const doc = value as { content?: Array<{ type?: string; content?: unknown[] }> };
  if (!Array.isArray(doc.content) || doc.content.length === 0) return true;
  return doc.content.length === 1
    && doc.content[0].type === 'paragraph'
    && (!doc.content[0].content || doc.content[0].content.length === 0);
};

const getCanvasDisplayScale = (canvas: Canvas) => {
  const element = canvas.getElement();
  return {
    x: element.clientWidth / Math.max(1, canvas.getWidth()),
    y: element.clientHeight / Math.max(1, canvas.getHeight()),
  };
};

const RichTextOverlay = ({
  canvas,
  obj,
  isSelected,
  isEditing,
  stickerPacks,
  t,
  onChange,
  commitHistory,
  onFinishEditing,
}: RichTextOverlayProps) => {
  const overlayRef = useRef<HTMLDivElement>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const [overlayStyle, setOverlayStyle] = useState<CSSProperties>({ display: 'none' });
  const [content, setContent] = useState<unknown>(obj.richTextContent ?? null);
  const empty = isRichTextEmpty(content);
  const fontSize = getCanvasTextFontSize(canvas.getWidth());
  const displayScale = getCanvasDisplayScale(canvas);
  const inverseUiScale = 1 / Math.max(0.1, Math.min(displayScale.x, displayScale.y));

  useEffect(() => {
    const updateContent = () => setContent(obj.richTextContent ?? null);
    const disposeChanged = obj.on('richtext:changed', updateContent);
    const disposeModified = obj.on('modified', updateContent);
    updateContent();
    return () => {
      disposeChanged();
      disposeModified();
    };
  }, [obj]);

  useEffect(() => {
    const updatePosition = () => {
      const canvasElement = canvas.getElement();
      const overlayHost = overlayRef.current?.parentElement;
      if (!canvasElement || !overlayHost) return;

      const matrix = obj.calcTransformMatrix();
      const canvasRect = canvasElement.getBoundingClientRect();
      const hostRect = overlayHost.getBoundingClientRect();
      const scaleX = canvasElement.clientWidth / Math.max(1, canvas.getWidth());
      const scaleY = canvasElement.clientHeight / Math.max(1, canvas.getHeight());
      const offsetX = canvasRect.left - hostRect.left + overlayHost.scrollLeft;
      const offsetY = canvasRect.top - hostRect.top + overlayHost.scrollTop;
      const finalMatrix = [
        matrix[0] * scaleX,
        matrix[1] * scaleY,
        matrix[2] * scaleX,
        matrix[3] * scaleY,
        offsetX + matrix[4] * scaleX,
        offsetY + matrix[5] * scaleY,
      ];

      setOverlayStyle({
        position: 'absolute',
        left: 0,
        top: 0,
        width: `${obj.width}px`,
        height: `${obj.height}px`,
        transform: `matrix(${finalMatrix.join(',')}) translate(-50%, -50%)`,
        transformOrigin: '0 0',
        pointerEvents: isEditing ? 'auto' : 'none',
        zIndex: isSelected ? 100 : 10,
        display: obj.visible ? 'block' : 'none',
      });
    };

    updatePosition();
    const disposeRender = canvas.on('after:render', updatePosition);
    window.addEventListener('resize', updatePosition);
    return () => {
      disposeRender();
      window.removeEventListener('resize', updatePosition);
    };
  }, [canvas, obj, isSelected, isEditing]);

  useEffect(() => () => {
    dragCleanupRef.current?.();
    dragCleanupRef.current = null;
  }, []);

  const handleMoveStart = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragCleanupRef.current?.();

    const startClientX = event.clientX;
    const startClientY = event.clientY;
    const startLeft = Number(obj.left ?? 0);
    const startTop = Number(obj.top ?? 0);
    const scale = getCanvasDisplayScale(canvas);

    const handleMove = (moveEvent: PointerEvent) => {
      obj.set(getDraggedPosition(
        { left: startLeft, top: startTop },
        { x: moveEvent.clientX - startClientX, y: moveEvent.clientY - startClientY },
        scale,
      ));
      obj.setCoords();
      canvas.requestRenderAll();
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      dragCleanupRef.current = null;
      commitHistory();
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp, { once: true });
    window.addEventListener('pointercancel', handleUp, { once: true });
    dragCleanupRef.current = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  };

  return (
    <div ref={overlayRef} id={`richtext-overlay-${obj.id}`} style={overlayStyle}>
      <div
        id={`richtext-content-${obj.id}`}
        className="media-editor-richtext-preview"
        style={{
          width: `${obj.width}px`,
          height: `${obj.height}px`,
          fontFamily: 'Impact, Haettenschweiler, "Arial Narrow Bold", sans-serif',
          fontSize: `${fontSize}px`,
          fontWeight: 700,
          lineHeight: 1.05,
          color: '#ffffff',
          textAlign: 'center',
          WebkitTextStroke: `${Math.max(1, canvas.getWidth() * 0.005)}px #000000`,
          paintOrder: 'stroke fill',
          ...buildCanvasFontSizeStyle(fontSize),
        }}
      >
        {!isEditing && !empty ? (
          <RichTextComponent text={content as never} limit={10000} />
        ) : !isEditing && isSelected ? (
          <div className="media-editor-richtext-placeholder">{t('media_editor.text_placeholder')}</div>
        ) : null}
      </div>

      {isEditing && (
        <div className="media-editor-richtext-live-editor">
          <button
            type="button"
            className="media-editor-richtext-drag-handle"
            style={{ transform: `scale(${inverseUiScale})` }}
            onPointerDown={handleMoveStart}
            title="Перетягнути текстове поле"
            aria-label="Перетягнути текстове поле"
          >
            Перемістити
          </button>
          <SmartEditor
            key={obj.id}
            value={content as never}
            onChange={onChange}
            onBlur={commitHistory}
            stickerPacks={stickerPacks as never}
            placeholder={t('media_editor.text_placeholder')}
            canvasMode
            canvasFontSize={fontSize}
            canvasUiScale={inverseUiScale}
            canvasTextStroke={`${Math.max(1, canvas.getWidth() * 0.005)}px #000000`}
            canvasTextColor="#ffffff"
            canvasFontFamily={'Impact, Haettenschweiler, "Arial Narrow Bold", sans-serif'}
          />
          <button
            type="button"
            className="media-editor-richtext-done"
            style={{ transform: `scale(${inverseUiScale})` }}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              onFinishEditing();
            }}
            title="Завершити редагування тексту"
            aria-label="Завершити редагування тексту"
          >
            ✓
          </button>
        </div>
      )}
    </div>
  );
};

export const useRichText = (
  core: EditorCore,
  t: (key: string) => string,
  stickerPacks: unknown[] = [],
) => {
  const {
    state: { canvas, activeTool, selectedObject, activeFolderId },
    actions: { setActiveTool, pushHistory },
  } = core;
  const isActive = activeTool === 'text';
  const [editingObjectId, setEditingObjectId] = useState<string | null>(null);
  const latestCanvasRef = useRef<Canvas | null>(canvas);

  useEffect(() => { latestCanvasRef.current = canvas; }, [canvas]);

  const commitHistory = useCallback(() => {
    const currentCanvas = latestCanvasRef.current;
    if (currentCanvas) pushHistory(currentCanvas);
  }, [pushHistory]);

  useEffect(() => () => {
    const currentCanvas = latestCanvasRef.current;
    if (currentCanvas) pushHistory(currentCanvas);
  }, [pushHistory]);

  useEffect(() => {
    if (!canvas) return undefined;
    const handleScaling = (event: { target?: import('fabric').FabricObject; transform?: { corner?: string } }) => {
      const object = event.target as EditorFabricObject | undefined;
      if (!object || object.editorType !== 'richtext') return;
      const corner = event.transform?.corner;
      if (corner === 'ml' || corner === 'mr') {
        const baseScale = object.scaleY || 1;
        object.set({ width: Math.max(100, (object.width * (object.scaleX || 1)) / baseScale), scaleX: baseScale });
      } else if (corner === 'mt' || corner === 'mb') {
        const baseScale = object.scaleX || 1;
        object.set({ height: Math.max(60, (object.height * (object.scaleY || 1)) / baseScale), scaleY: baseScale });
      }
    };
    const dispose = canvas.on('object:scaling', handleScaling);
    return () => dispose();
  }, [canvas]);

  useEffect(() => {
    if (!canvas || !isActive) return undefined;
    const handleMouseDown = (event: TPointerEventInfo) => {
      const target = event.target as EditorFabricObject | undefined;
      if (target && !target.isBackground && target.editorType !== 'background') return;

      canvas.discardActiveObject();
      const pointer = event.scenePoint;
      const width = canvas.getWidth();
      const height = canvas.getHeight();
      const boxWidth = Math.min(width * 0.92, Math.max(120, width * 0.9));
      const boxHeight = Math.min(height * 0.34, Math.max(72, height * 0.22));
      const left = Math.max(0, Math.min(pointer.x, width - boxWidth));
      const top = Math.max(0, Math.min(pointer.y, height - boxHeight));
      const id = generateId();

      const placeholder = new Rect({
        left,
        top,
        width: boxWidth,
        height: boxHeight,
        scaleX: 1,
        scaleY: 1,
        originX: 'left',
        originY: 'top',
        fill: 'rgba(255,255,255,0.001)',
        stroke: 'rgba(0,0,0,0)',
        strokeWidth: 0,
        editorType: 'richtext',
        id,
        name: t('media_editor.richtext_layer'),
        folderId: activeFolderId,
        richTextContent: { type: 'doc', content: [{ type: 'paragraph', attrs: { textAlign: 'center' }, content: [] }] },
        objectCaching: false,
      });

      canvas.add(placeholder);
      canvas.setActiveObject(placeholder);
      setEditingObjectId(id);
      setActiveTool('select');
      pushHistory(canvas);
    };

    const dispose = canvas.on('mouse:down', handleMouseDown);
    return () => dispose();
  }, [canvas, isActive, activeFolderId, t, setActiveTool, pushHistory]);

  const finishEditing = useCallback(() => {
    commitHistory();
    setEditingObjectId(null);
    canvas?.requestRenderAll();
  }, [commitHistory, canvas]);

  const updateRichText = useCallback((object: EditorFabricObject, value: unknown) => {
    object.set('richTextContent', value);
    object.fire('richtext:changed', { target: object });
    canvas?.requestRenderAll();
  }, [canvas]);

  const renderOverlays = useCallback(() => {
    if (!canvas) return null;
    return (canvas.getObjects() as EditorFabricObject[])
      .filter((object) => object.editorType === 'richtext')
      .map((object) => {
        const isSelected = selectedObject?.id === object.id;
        const isEditing = isSelected && editingObjectId === object.id;
        return (
          <RichTextOverlay
            key={object.id}
            canvas={canvas}
            obj={object}
            isSelected={isSelected}
            isEditing={isEditing}
            stickerPacks={stickerPacks}
            t={t}
            onChange={(value) => updateRichText(object, value)}
            commitHistory={commitHistory}
            onFinishEditing={finishEditing}
          />
        );
      });
  }, [canvas, selectedObject, editingObjectId, stickerPacks, t, updateRichText, commitHistory, finishEditing]);

  const renderSettingsPanel = () => {
    if (!isActive && selectedObject?.editorType !== 'richtext') return null;
    const selectedRichText = selectedObject?.editorType === 'richtext' ? selectedObject : null;
    const isEditingSelected = Boolean(selectedRichText && editingObjectId === selectedRichText.id);

    return (
      <div className="flex flex-col gap-4">
        <PropertyLabel>
          {selectedRichText ? t('media_editor.text_editing') : t('media_editor.text_creation')}
        </PropertyLabel>
        {selectedRichText ? (
          <>
            <p className="text-[11px] text-text-muted leading-relaxed m-0">
              Пиши безпосередньо в полі на фото. Для переміщення використовуй верхню ручку, а для зміни розміру — маркери рамки.
            </p>
            <SmallButton
              active={isEditingSelected}
              onClick={() => {
                if (isEditingSelected) finishEditing();
                else setEditingObjectId(selectedRichText.id ?? null);
              }}
            >
              {isEditingSelected ? 'Завершити редагування' : 'Редагувати текст на фото'}
            </SmallButton>
            <span className="text-[11px] text-text-muted italic">{t('media_editor.text_resize_hint')}</span>
          </>
        ) : (
          <span className="text-[11px] text-text-muted italic">{t('media_editor.text_create_hint')}</span>
        )}
      </div>
    );
  };

  return {
    id: 'text',
    isActive,
    renderOverlays,
    renderSidebarButton: () => (
      <SidebarButton
        active={isActive}
        onClick={() => setActiveTool('text')}
        icon={<SvgIcon name="text" size={20} />}
        label={t('media_editor.tool_text')}
      />
    ),
    renderSettingsPanel,
  };
};
