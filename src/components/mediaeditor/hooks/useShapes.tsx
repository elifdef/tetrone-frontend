import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Circle,
  Ellipse,
  Line,
  Path,
  PencilBrush,
  Polygon,
  Rect,
  Triangle,
  filters,
  type TPointerEventInfo,
} from 'fabric';
import { generateId } from '../constants';
import { SvgIcon, SidebarButton, SmallButton, PropertyLabel } from '../EditorUI';
import type { EditorCore, EditorFabricObject, Point, ShapeType } from '../types/editor.types';

interface ShapeDrawingState {
  start: Point | null;
  object: EditorFabricObject | null;
  isDrawing: boolean;
  hasMoved: boolean;
}

const regularPolygonPoints = (type: 'diamond' | 'hexagon' | 'star') => {
  if (type === 'diamond') {
    return [{ x: 50, y: 0 }, { x: 100, y: 50 }, { x: 50, y: 100 }, { x: 0, y: 50 }];
  }
  if (type === 'hexagon') {
    return [
      { x: 25, y: 0 }, { x: 75, y: 0 }, { x: 100, y: 50 },
      { x: 75, y: 100 }, { x: 25, y: 100 }, { x: 0, y: 50 },
    ];
  }
  return [
    { x: 50, y: 0 }, { x: 61, y: 35 }, { x: 98, y: 35 },
    { x: 68, y: 57 }, { x: 79, y: 91 }, { x: 50, y: 70 },
    { x: 21, y: 91 }, { x: 32, y: 57 }, { x: 2, y: 35 }, { x: 39, y: 35 },
  ];
};

export const useShapes = (core: EditorCore, t: (key: string) => string) => {
  const {
    state: { canvas, activeTool, activeFolderId, selectedObject },
    actions: { setActiveTool, pushHistory },
  } = core;
  const isActive = activeTool === 'shapes';

  const [shapeType, setShapeType] = useState<ShapeType>('rect');
  const [color, setColor] = useState('#ff3347');
  const [strokeWidth, setStrokeWidth] = useState(8);
  const [blurIntensity, setBlurIntensity] = useState(0.5);

  const drawingRef = useRef<ShapeDrawingState>({
    start: null,
    object: null,
    isDrawing: false,
    hasMoved: false,
  });

  useEffect(() => {
    if (selectedObject?.editorType === 'censor') {
      setBlurIntensity(selectedObject.blurIntensity ?? 0.5);
    }
  }, [selectedObject]);

  useEffect(() => {
    if (!canvas) return;
    const isPencil = isActive && shapeType === 'pencil';
    canvas.isDrawingMode = isPencil;

    if (isPencil) {
      if (!canvas.freeDrawingBrush) canvas.freeDrawingBrush = new PencilBrush(canvas);
      canvas.freeDrawingBrush.color = color;
      canvas.freeDrawingBrush.width = Math.max(1, Number(strokeWidth));
      canvas.freeDrawingBrush.limitedToCanvasSize = true;
    }
    return () => {
      if (canvas) canvas.isDrawingMode = false;
    };
  }, [canvas, isActive, shapeType, color, strokeWidth]);

  useEffect(() => {
    if (!canvas) return;
    const handlePathCreated = (event: { path: import('fabric').FabricObject }) => {
      if (!isActive || shapeType !== 'pencil') return;
      event.path.set({
        id: generateId(),
        editorType: 'shape',
        name: t('media_editor.shape_pencil'),
        folderId: activeFolderId,
      });
      pushHistory(canvas);
    };
    canvas.on('path:created', handlePathCreated);
    return () => canvas.off('path:created', handlePathCreated);
  }, [canvas, isActive, shapeType, activeFolderId, t, pushHistory]);

  useEffect(() => {
    if (!canvas || !isActive || shapeType === 'pencil') return;

    const makeBaseProps = (start: Point) => ({
      left: start.x,
      top: start.y,
      originX: 'left' as const,
      originY: 'top' as const,
      fill: 'rgba(0,0,0,0)',
      stroke: color,
      strokeWidth: Math.max(1, Number(strokeWidth)),
      strokeUniform: true,
      editorType: 'shape' as const,
      id: generateId(),
      name: t(`media_editor.shape_${shapeType}`) || shapeType,
      folderId: activeFolderId,
    });

    const handleMouseDown = (event: TPointerEventInfo) => {
      const target = event.target as EditorFabricObject | undefined;
      if (target && target.editorType !== 'background' && target.editorType !== 'crop_overlay') return;

      canvas.discardActiveObject();
      const start = { x: event.scenePoint.x, y: event.scenePoint.y };
      const props = makeBaseProps(start);
      let object: EditorFabricObject | null = null;

      switch (shapeType) {
        case 'line':
          object = new Line([start.x, start.y, start.x, start.y], props) as EditorFabricObject;
          break;
        case 'rect':
          object = new Rect({ ...props, width: 0, height: 0 }) as EditorFabricObject;
          break;
        case 'circle':
          object = new Circle({ ...props, radius: 0 }) as EditorFabricObject;
          break;
        case 'triangle':
          object = new Triangle({ ...props, width: 0, height: 0 }) as EditorFabricObject;
          break;
        case 'ellipse':
          object = new Ellipse({ ...props, rx: 0, ry: 0 }) as EditorFabricObject;
          break;
        case 'diamond':
        case 'hexagon':
        case 'star':
          object = new Polygon(regularPolygonPoints(shapeType), {
            ...props,
            scaleX: 0.001,
            scaleY: 0.001,
          }) as EditorFabricObject;
          break;
        case 'highlight':
          object = new Rect({
            ...props,
            fill: color,
            opacity: 0.35,
            strokeWidth: 0,
            width: 0,
            height: 0,
          }) as EditorFabricObject;
          break;
        case 'censor':
          object = new Rect({
            ...props,
            fill: 'rgba(150,150,150,0.4)',
            stroke: '#ffffff',
            strokeDashArray: [5, 5],
            strokeWidth: 2,
            width: 0,
            height: 0,
            lockRotation: true,
            editorType: 'censor',
            blurIntensity,
          }) as EditorFabricObject;
          break;
        case 'arrow':
          object = new Path(`M ${start.x} ${start.y} L ${start.x} ${start.y}`, {
            ...props,
            strokeLineCap: 'round',
            strokeLineJoin: 'round',
          }) as EditorFabricObject;
          break;
        default:
          return;
      }

      drawingRef.current = {
        start,
        object,
        isDrawing: true,
        hasMoved: false,
      };
      canvas.add(object);
    };

    const handleMouseMove = (event: TPointerEventInfo) => {
      const state = drawingRef.current;
      if (!state.isDrawing || !state.object || !state.start) return;
      const object = state.object;
      const start = state.start;
      const pointer = { x: event.scenePoint.x, y: event.scenePoint.y };
      const dx = pointer.x - start.x;
      const dy = pointer.y - start.y;
      let width = Math.abs(dx);
      let height = Math.abs(dy);
      const shiftPressed = 'shiftKey' in event.e && Boolean(event.e.shiftKey);

      if (width > 3 || height > 3) state.hasMoved = true;
      if (shiftPressed && !['arrow', 'line'].includes(shapeType)) {
        width = Math.max(width, height);
        height = width;
      }

      if (shapeType === 'line') {
        object.set({ x1: start.x, y1: start.y, x2: pointer.x, y2: pointer.y });
      } else if (shapeType === 'arrow') {
        const angle = Math.atan2(dy, dx);
        const headLength = 15 + Number(strokeWidth);
        const x3 = pointer.x - headLength * Math.cos(angle - Math.PI / 6);
        const y3 = pointer.y - headLength * Math.sin(angle - Math.PI / 6);
        const x4 = pointer.x - headLength * Math.cos(angle + Math.PI / 6);
        const y4 = pointer.y - headLength * Math.sin(angle + Math.PI / 6);
        const path = [
          `M ${start.x} ${start.y} L ${pointer.x} ${pointer.y}`,
          `M ${pointer.x} ${pointer.y} L ${x3} ${y3}`,
          `M ${pointer.x} ${pointer.y} L ${x4} ${y4}`,
        ].join(' ');
        const previousIndex = canvas.getObjects().indexOf(object);
        const replacement = new Path(path, {
          fill: 'rgba(0,0,0,0)',
          stroke: color,
          strokeWidth: Math.max(1, Number(strokeWidth)),
          strokeLineCap: 'round',
          strokeLineJoin: 'round',
          editorType: 'shape',
          id: object.id,
          name: object.name,
          folderId: object.folderId,
        }) as EditorFabricObject;
        canvas.remove(object);
        canvas.insertAt(Math.max(0, previousIndex), replacement);
        state.object = replacement;
      } else if (shapeType === 'ellipse') {
        object.set({
          left: Math.min(pointer.x, start.x),
          top: Math.min(pointer.y, start.y),
          rx: width / 2,
          ry: height / 2,
        });
      } else if (['diamond', 'hexagon', 'star'].includes(shapeType)) {
        object.set({
          left: Math.min(pointer.x, start.x),
          top: Math.min(pointer.y, start.y),
          scaleX: Math.max(0.001, width / 100),
          scaleY: Math.max(0.001, height / 100),
        });
      } else {
        object.set({ left: Math.min(pointer.x, start.x), top: Math.min(pointer.y, start.y) });
        if (['rect', 'highlight', 'censor', 'triangle'].includes(shapeType)) {
          object.set({ width, height });
        } else if (shapeType === 'circle') {
          object.set({ radius: Math.max(width, height) / 2 });
        }
      }

      object.setCoords();
      canvas.requestRenderAll();
    };

    const handleMouseUp = () => {
      const state = drawingRef.current;
      if (!state.isDrawing) return;
      const object = state.object;
      if (object) {
        if (!state.hasMoved) {
          canvas.remove(object);
        } else {
          object.setCoords();
          if (shapeType === 'censor') {
            canvas.fire('object:modified', { target: object });
          } else {
            canvas.setActiveObject(object);
            pushHistory(canvas);
          }
        }
      }
      drawingRef.current = { start: null, object: null, isDrawing: false, hasMoved: false };
    };

    canvas.on('mouse:down', handleMouseDown);
    canvas.on('mouse:move', handleMouseMove);
    canvas.on('mouse:up', handleMouseUp);

    return () => {
      canvas.off('mouse:down', handleMouseDown);
      canvas.off('mouse:move', handleMouseMove);
      canvas.off('mouse:up', handleMouseUp);
      drawingRef.current = { start: null, object: null, isDrawing: false, hasMoved: false };
    };
  }, [
    canvas,
    isActive,
    shapeType,
    color,
    strokeWidth,
    blurIntensity,
    activeFolderId,
    t,
    pushHistory,
  ]);

  const handleBlurChange = useCallback((value: number) => {
    const nextValue = Math.min(1, Math.max(0.1, value));
    setBlurIntensity(nextValue);
    if (!canvas || selectedObject?.editorType !== 'censor') return;

    selectedObject.set('blurIntensity', nextValue);
    const blur = selectedObject.filters?.find((filter) => filter instanceof filters.Blur);
    if (blur instanceof filters.Blur) blur.blur = nextValue;
    else selectedObject.filters = [new filters.Blur({ blur: nextValue })];
    selectedObject.applyFilters();
    canvas.requestRenderAll();
  }, [canvas, selectedObject]);

  const commitBlurChange = useCallback(() => {
    if (canvas && selectedObject?.editorType === 'censor') pushHistory(canvas);
  }, [canvas, selectedObject, pushHistory]);

  return {
    id: 'shapes',
    isActive,
    renderSidebarButton: () => (
      <SidebarButton
        active={isActive}
        onClick={() => setActiveTool('shapes')}
        icon={<SvgIcon name="shapes" size={20} />}
        label={t('media_editor.tool_shapes')}
      />
    ),
    renderSettingsPanel: () => {
      if (!isActive) return null;
      return (
        <div className="flex flex-col gap-4">
          <PropertyLabel>{t('media_editor.drawing_tool')}</PropertyLabel>
          <div className="grid grid-cols-2 gap-2">
            <SmallButton active={shapeType === 'pencil'} onClick={() => setShapeType('pencil')}><SvgIcon name="edit" size={14} /> {t('media_editor.tool_pencil')}</SmallButton>
            <SmallButton active={shapeType === 'line'} onClick={() => setShapeType('line')}><SvgIcon name="minus" size={14} /> {t('media_editor.tool_line')}</SmallButton>
            <SmallButton active={shapeType === 'arrow'} onClick={() => setShapeType('arrow')}><SvgIcon name="arrow-right" size={14} /> {t('media_editor.tool_arrow')}</SmallButton>
            <SmallButton active={shapeType === 'rect'} onClick={() => setShapeType('rect')}><SvgIcon name="square" size={14} /> {t('media_editor.shape_rect')}</SmallButton>
            <SmallButton active={shapeType === 'circle'} onClick={() => setShapeType('circle')}><SvgIcon name="circle" size={14} /> {t('media_editor.shape_circle')}</SmallButton>
            <SmallButton active={shapeType === 'triangle'} onClick={() => setShapeType('triangle')}><SvgIcon name="triangle" size={14} /> {t('media_editor.shape_triangle')}</SmallButton>
            <SmallButton active={shapeType === 'ellipse'} onClick={() => setShapeType('ellipse')}><SvgIcon name="ellipse" size={14} /> {t('media_editor.shape_ellipse')}</SmallButton>
            <SmallButton active={shapeType === 'diamond'} onClick={() => setShapeType('diamond')}><SvgIcon name="diamond" size={14} /> {t('media_editor.shape_diamond')}</SmallButton>
            <SmallButton active={shapeType === 'hexagon'} onClick={() => setShapeType('hexagon')}><SvgIcon name="hexagon" size={14} /> {t('media_editor.shape_hexagon')}</SmallButton>
            <SmallButton active={shapeType === 'star'} onClick={() => setShapeType('star')}><SvgIcon name="star" size={14} /> {t('media_editor.shape_star')}</SmallButton>
            <SmallButton active={shapeType === 'highlight'} onClick={() => setShapeType('highlight')}><SvgIcon name="sun" size={14} /> {t('media_editor.shape_highlight')}</SmallButton>
            <SmallButton active={shapeType === 'censor'} onClick={() => setShapeType('censor')}><SvgIcon name="grid" size={14} /> {t('media_editor.shape_censor')}</SmallButton>
          </div>

          {shapeType === 'censor' ? (
            <div className="flex flex-col gap-1 mt-2">
              <PropertyLabel>{t('media_editor.intensity')}</PropertyLabel>
              <input
                type="range"
                min="0.1"
                max="1"
                step="0.05"
                value={blurIntensity}
                onChange={(event) => handleBlurChange(Number(event.target.value))}
                onPointerUp={commitBlurChange}
                onPointerCancel={commitBlurChange}
                onKeyUp={commitBlurChange}
                onBlur={commitBlurChange}
                className="w-full"
              />
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-1 mt-2">
                <PropertyLabel>{t('media_editor.color')}</PropertyLabel>
                <input
                  type="color"
                  value={color}
                  onChange={(event) => setColor(event.target.value)}
                  className="w-full h-[36px] p-0 bg-transparent border border-border cursor-pointer rounded"
                />
              </div>
              <div className="flex flex-col gap-1 mt-2">
                <PropertyLabel>{t('media_editor.stroke_width')}</PropertyLabel>
                <input
                  type="range"
                  min="1"
                  max={shapeType === 'pencil' ? 60 : 20}
                  value={strokeWidth}
                  onChange={(event) => setStrokeWidth(Number(event.target.value))}
                  className="w-full"
                />
              </div>
            </>
          )}
        </div>
      );
    },
  };
};
