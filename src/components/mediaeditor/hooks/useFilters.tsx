import { useMemo, useRef, useState } from 'react';
import { FabricImage, filters } from 'fabric';
import { SvgIcon, SidebarButton, SmallButton, PropertyLabel } from '../EditorUI';
import { FILTERS } from '../constants';
import type { EditorCore, EditorFabricObject } from '../types/editor.types';

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
const isFabricImage = (object: EditorFabricObject | null): object is FabricImage & EditorFabricObject =>
  object instanceof FabricImage;

export const useFilters = (core: EditorCore, t: (key: string) => string) => {
  const {
    state: { canvas, activeTool, selectedObject },
    actions: { setActiveTool, pushHistory, getBackground },
  } = core;
  const isActive = activeTool === 'filter';
  const [filterType, setFilterType] = useState('none');
  const [filterAmount, setFilterAmount] = useState(0);
  const filterSliderChangedRef = useRef(false);

  const hasSelection = Boolean(selectedObject && !selectedObject.isBackground);
  const activeIsImage = hasSelection && isFabricImage(selectedObject);
  const activeFilterObject = useMemo(() => {
    if (activeIsImage) return selectedObject;
    return getBackground(canvas);
  }, [activeIsImage, selectedObject, getBackground, canvas]);
  const activeFilterIsImage = isFabricImage(activeFilterObject);
  const filterConfig = FILTERS.find((item) => item.key === filterType) ?? FILTERS[0];

  const applyFilter = (type: string, amount: number, commitHistory = true) => {
    if (!canvas || !isFabricImage(activeFilterObject)) return;
    const value = Number(amount);
    let nextFilters: FabricImage['filters'] = [];

    switch (type) {
      case 'grayscale': nextFilters = [new filters.Grayscale()]; break;
      case 'invert': nextFilters = [new filters.Invert()]; break;
      case 'brightness': nextFilters = [new filters.Brightness({ brightness: clamp(value, -1, 1) })]; break;
      case 'contrast': nextFilters = [new filters.Contrast({ contrast: clamp(value, -1, 1) })]; break;
      case 'saturation': nextFilters = [new filters.Saturation({ saturation: clamp(value, -1, 1) })]; break;
      case 'blur': nextFilters = [new filters.Blur({ blur: clamp(value, 0, 1) })]; break;
      case 'noise': nextFilters = [new filters.Noise({ noise: clamp(value, 0, 700) })]; break;
      case 'sharpen': nextFilters = [new filters.Convolute({ matrix: [0, -1, 0, -1, 5, -1, 0, -1, 0] })]; break;
      default: nextFilters = []; break;
    }

    activeFilterObject.filters = nextFilters;
    activeFilterObject.set({ editorFilterType: type, editorFilterAmount: value });
    activeFilterObject.applyFilters();
    canvas.requestRenderAll();
    setFilterType(type);
    setFilterAmount(value);

    if (commitHistory) {
      pushHistory(canvas);
      filterSliderChangedRef.current = false;
    } else {
      filterSliderChangedRef.current = true;
    }
  };

  const commitFilterSlider = () => {
    if (!canvas || !filterSliderChangedRef.current) return;
    filterSliderChangedRef.current = false;
    pushHistory(canvas);
  };

  return {
    id: 'filter',
    isActive,
    renderSidebarButton: () => (
      <SidebarButton
        active={isActive}
        onClick={() => setActiveTool('filter')}
        icon={<SvgIcon name="filter" size={20} />}
        label={t('media_editor.tool_filter')}
      />
    ),
    renderSettingsPanel: () => {
      if (!isActive) return null;
      return (
        <div className="flex flex-col gap-4">
          <PropertyLabel>{activeIsImage ? t('media_editor.filter_selected') : t('media_editor.filter_original')}</PropertyLabel>
          {!activeFilterIsImage && (
            <span className="text-[11px] text-theme-error leading-tight">{t('media_editor.filter_no_image')}</span>
          )}
          <div className="flex flex-col gap-2">
            {FILTERS.map((filter) => (
              <SmallButton
                key={filter.key}
                active={filterType === filter.key}
                disabled={!activeFilterIsImage}
                onClick={() => applyFilter(filter.key, filter.defaultValue)}
              >
                {t(`media_editor.filter_${filter.key}`)}
              </SmallButton>
            ))}
          </div>
          {filterType !== 'none' && activeFilterIsImage && filterConfig.max > filterConfig.min && (
            <div className="flex flex-col gap-1 mt-2">
              <PropertyLabel>{t('media_editor.intensity')}</PropertyLabel>
              <input
                type="range"
                min={filterConfig.min}
                max={filterConfig.max}
                step={filterConfig.step}
                value={filterAmount}
                onPointerDown={() => { filterSliderChangedRef.current = false; }}
                onChange={(event) => applyFilter(filterType, Number(event.target.value), false)}
                onPointerUp={commitFilterSlider}
                onPointerCancel={commitFilterSlider}
                onKeyUp={commitFilterSlider}
                onBlur={commitFilterSlider}
                className="w-full"
              />
            </div>
          )}
        </div>
      );
    },
  };
};
