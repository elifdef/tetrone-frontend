import React, { useCallback, useEffect, useState } from 'react';
import { ActiveSelection, Group } from 'fabric';
import { useTranslation } from 'react-i18next';
import Modal from '../modals/Modal';
import Button from '@ui/Button';
import { SvgIcon, SmallButton } from './EditorUI';
import { useMediaEditor } from './hooks/useMediaEditor';
import type { EditorLayer, MediaEditorFile } from './types/editor.types';
import type { LayerActions } from './hooks/core/useLayers';
import { toggleMobileEditorPanel } from './utils/mobilePanel';

type MobilePanel = 'settings' | 'layers' | null;

interface LayerItemProps {
  layer: EditorLayer;
  level?: number;
  actions: LayerActions;
  t: (key: string) => string;
  selectedObjectId?: string;
  activeFolderId: string | null;
}

const LayerItem = ({
  layer,
  level = 0,
  actions,
  t,
  selectedObjectId,
  activeFolderId,
}: LayerItemProps) => {
  const [expanded, setExpanded] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [tempName, setTempName] = useState(layer.name);
  const [dragPosition, setDragPosition] = useState<'top' | 'bottom' | 'inside' | false>(false);

  useEffect(() => setTempName(layer.name), [layer.name]);

  const paddingLeft = 12 + level * 16;
  const isSelected = selectedObjectId === layer.id || (layer.isGroup && activeFolderId === layer.id);

  const saveName = () => {
    actions.rename(layer, tempName);
    setIsEditing(false);
  };

  const handleDragStart = (event: React.DragEvent<HTMLDivElement>) => {
    event.stopPropagation();
    event.dataTransfer.setData('text/plain', layer.id);
    event.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (layer.isBg) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const y = event.clientY - rect.top;
    if (layer.isGroup) {
      if (y < rect.height * 0.25) setDragPosition('top');
      else if (y > rect.height * 0.75) setDragPosition('bottom');
      else setDragPosition('inside');
    } else {
      setDragPosition(y < rect.height / 2 ? 'top' : 'bottom');
    }
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const sourceId = event.dataTransfer.getData('text/plain');
    const position = dragPosition || 'after';
    setDragPosition(false);
    if (!sourceId || sourceId === layer.id) return;
    actions.moveLayer(
      sourceId,
      layer.id,
      position === 'inside' ? 'inside' : position === 'top' ? 'before' : 'after',
    );
  };

  const dropStyle: React.CSSProperties = dragPosition === 'top'
    ? { borderTop: '2px solid #5B9BD5' }
    : dragPosition === 'bottom'
      ? { borderBottom: '2px solid #5B9BD5' }
      : dragPosition === 'inside'
        ? { backgroundColor: 'rgba(91,155,213,0.2)', border: '1px dashed #5B9BD5' }
        : {};

  return (
    <div className="flex flex-col relative">
      <div
        draggable={!layer.isBg}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragLeave={(event) => { event.stopPropagation(); setDragPosition(false); }}
        onDrop={handleDrop}
        className="flex items-center justify-between p-2 border-b border-border/50 text-[11px] hover:bg-input-bg transition-colors cursor-pointer group"
        style={{
          paddingLeft,
          backgroundColor: isSelected && !dragPosition ? 'rgba(91,155,213,0.15)' : 'transparent',
          ...dropStyle,
        }}
        onClick={() => layer.isGroup ? actions.setActiveFolderId(layer.id) : actions.selectLayer(layer)}
      >
        <div className="flex items-center gap-2 overflow-hidden flex-1 pointer-events-none">
          <div className="flex" style={{ width: level * 16 }}>
            {Array.from({ length: level }).map((_, index) => (
              <div key={index} className="w-[16px] h-full flex items-center justify-center text-border">
                {index === level - 1 ? '└' : '│'}
              </div>
            ))}
          </div>

          {layer.children && layer.children.length > 0 ? (
            <button
              type="button"
              onClick={(event) => { event.stopPropagation(); setExpanded((value) => !value); }}
              className="text-text-muted hover:text-text-main flex shrink-0 w-4 justify-center pointer-events-auto"
              aria-label={expanded ? 'Collapse folder' : 'Expand folder'}
            >
              {expanded ? '▼' : '▶'}
            </button>
          ) : (
            <div className="w-4 shrink-0 flex justify-center text-text-muted">
              <div className="w-[6px] h-[6px] rounded-full" style={{ backgroundColor: layer.visible ? '#00cc66' : '#555' }} />
            </div>
          )}

          {layer.isGroup && <SvgIcon name="folder" size={14} className="text-theme-link opacity-80 shrink-0" />}

          {isEditing ? (
            <input
              autoFocus
              value={tempName}
              onChange={(event) => setTempName(event.target.value)}
              onBlur={saveName}
              onKeyDown={(event) => { if (event.key === 'Enter') saveName(); }}
              className="bg-transparent border-b border-theme-link text-text-main w-[100px] outline-none pointer-events-auto"
              onClick={(event) => event.stopPropagation()}
            />
          ) : (
            <span
              className={`truncate max-w-[100px] ${isSelected ? 'text-theme-link font-bold' : 'text-text-main'} pointer-events-auto`}
              title={layer.name}
              onDoubleClick={(event) => { event.stopPropagation(); setIsEditing(true); }}
            >
              {layer.name}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0 opacity-50 group-hover:opacity-100 transition-opacity pointer-events-auto" onClick={(event) => event.stopPropagation()}>
          <button type="button" onClick={() => actions.toggleVisibility(layer)} className="text-text-muted hover:text-text-main p-1 ml-1" aria-label="Toggle visibility">
            <SvgIcon name="eye" size={14} className={layer.visible ? 'opacity-100 text-theme-link' : 'opacity-30'} />
          </button>
          {!layer.isBg && (
            <>
              <button type="button" onClick={() => void actions.duplicate(layer)} className="text-text-muted hover:text-theme-link p-1" title={t('media_editor.duplicate')}>
                <SvgIcon name="copy" size={12} />
              </button>
              <button type="button" onClick={() => actions.remove(layer)} className="text-text-muted hover:text-theme-error p-1" title={t('media_editor.delete_selected')}>
                <SvgIcon name="trash" size={12} />
              </button>
            </>
          )}
        </div>
      </div>
      {expanded && layer.children?.map((child) => (
        <LayerItem
          key={child.id}
          layer={child}
          level={level + 1}
          actions={actions}
          t={t}
          selectedObjectId={selectedObjectId}
          activeFolderId={activeFolderId}
        />
      ))}
    </div>
  );
};

export interface MediaEditorModalProps {
  isOpen: boolean;
  file: MediaEditorFile | null;
  onClose: () => void;
  onSave: (newFile: File) => void;
  stickerPacks?: unknown[];
}

export default function MediaEditorModal({
  isOpen,
  file,
  onClose,
  onSave,
  stickerPacks = [],
}: MediaEditorModalProps) {
  const { t } = useTranslation();
  const translate = useCallback((key: string) => String(t(key)), [t]);
  const [mobilePanel, setMobilePanel] = useState<MobilePanel>(null);
  const { refs, state, actions, modules } = useMediaEditor({
    isOpen,
    file,
    onSave,
    t: translate,
    stickerPacks,
  });

  const {
    canvasContainerRef,
    canvasHostRef,
    overlayHostRef,
  } = refs;
  const {
    selectedObject,
    activeFolderId,
    zoom,
    layers,
    isCanvasReady,
    canUndo,
    canRedo,
  } = state;
  const {
    setZoomSafe,
    undo,
    redo,
    deleteSelected,
    handleSave,
    groupObjects,
    ungroupObjects,
    mergeGroup,
    layerActions,
    addOverlayImage,
  } = actions;

  const hasSelection = Boolean(selectedObject && !selectedObject.isBackground);
  const isMultiSelection = selectedObject instanceof ActiveSelection;
  const isGroup = selectedObject instanceof Group;

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = event.target.files?.[0];
    event.target.value = '';
    if (uploadedFile) void addOverlayImage(uploadedFile);
  };

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('media_editor.title')}
      sizeClass="modal-lg"
      dialogClassName="media-editor-dialog !fixed !inset-0 !m-0 !w-screen !max-w-none !h-[100dvh] !max-h-none !translate-x-0 !translate-y-0 !rounded-none"
      preventOutsideClose
      bodyClassName="media-editor-body !p-0 !m-0 !flex !h-[calc(100dvh-36px)] !max-h-[calc(100dvh-36px)] !min-h-0 !w-full !max-w-none !overflow-hidden !rounded-none"
    >
      <div className="hidden md:flex w-[76px] h-full min-h-0 shrink-0 border-r border-border bg-bg-page flex-col overflow-y-auto overscroll-contain custom-scrollbar z-30">
        {modules.map((module) => module.renderSidebarButton ? (
          <React.Fragment key={module.id}>{module.renderSidebarButton()}</React.Fragment>
        ) : null)}
        <label className="w-full flex flex-col items-center justify-center gap-[6px] py-[12px] border-b border-border outline-none transition-colors cursor-pointer font-tahoma text-[10px] text-text-muted hover:bg-input-bg hover:text-text-main" title={t('media_editor.layer_image')}>
          <SvgIcon name="image" size={20} />
          <span className="text-center px-[2px] leading-tight break-words">+ {t('media_editor.add_image_layer')}</span>
          <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
        </label>
      </div>

      <div className="flex-1 relative bg-[#1a1a1c] flex flex-col overflow-hidden min-w-0 min-h-0">
        <div className="media-editor-quick-actions absolute top-4 right-4 z-20 flex items-center gap-[6px] bg-bg-box shadow-md border border-border p-[6px] rounded-md">
          <SmallButton disabled={!canUndo} onClick={() => void undo()}><SvgIcon name="undo" size={14} /></SmallButton>
          <SmallButton disabled={!canRedo} onClick={() => void redo()}><SvgIcon name="redo" size={14} /></SmallButton>
          <div className="w-[1px] h-[16px] bg-border mx-[2px]" />
          {isMultiSelection && <SmallButton onClick={groupObjects}><SvgIcon name="layout" size={14} /></SmallButton>}
          {isGroup && (
            <>
              <SmallButton onClick={ungroupObjects}><SvgIcon name="crop" size={14} /></SmallButton>
              <SmallButton onClick={() => void mergeGroup()}><SvgIcon name="image" size={14} /></SmallButton>
            </>
          )}
          {(isMultiSelection || isGroup) && <div className="w-[1px] h-[16px] bg-border mx-[2px]" />}
          {hasSelection && <SmallButton danger onClick={deleteSelected}><SvgIcon name="trash" size={14} /></SmallButton>}
          <div className="w-[1px] h-[16px] bg-border mx-[2px]" />
          <SmallButton onClick={() => setZoomSafe(zoom - 0.1)} disabled={zoom <= 0.5}><SvgIcon name="zoom-out" size={14} /></SmallButton>
          <span className="w-[40px] text-center text-[11px] text-text-main font-tahoma">{Math.round(zoom * 100)}%</span>
          <SmallButton onClick={() => setZoomSafe(zoom + 0.1)} disabled={zoom >= 2}><SvgIcon name="zoom-in" size={14} /></SmallButton>
        </div>

        <div
          ref={canvasContainerRef}
          className="media-editor-canvas-area absolute top-0 left-0 right-0 bottom-[52px] max-md:bottom-[112px] flex items-center justify-center p-[20px] max-md:p-[8px] select-none overflow-hidden min-w-0 min-h-0"
          style={mobilePanel ? { bottom: 'calc(min(48dvh, 420px) + 112px)' } : undefined}
          onClick={() => layerActions.setActiveFolderId(null)}
        >
          <div
            ref={canvasHostRef}
            className="absolute inset-0 flex items-center justify-center pointer-events-auto overflow-hidden min-w-0 min-h-0"
          />
          <div
            ref={overlayHostRef}
            className="absolute inset-0 pointer-events-none overflow-visible z-10"
          >
            {modules.map((module) => module.renderOverlays ? (
              <React.Fragment key={`overlay-${module.id}`}>{module.renderOverlays()}</React.Fragment>
            ) : null)}
          </div>
        </div>

        {!isCanvasReady && (
          <div className="absolute inset-0 z-10 flex items-center justify-center text-[12px] font-tahoma text-text-muted pointer-events-none">
            {t('media_editor.loading')}
          </div>
        )}

        <div className="hidden md:flex absolute bottom-0 left-0 right-0 border-t border-border bg-bg-page px-[16px] py-[12px] z-20 items-center justify-between">
          <div />
          <div className="flex items-center gap-[12px]">
            <Button variant="secondary" onClick={onClose}>{t('action.cancel')}</Button>
            <Button onClick={() => void handleSave()} disabled={!isCanvasReady}>{t('action.save')}</Button>
          </div>
        </div>
      </div>

      <div className="hidden md:flex w-[340px] h-full min-h-0 shrink-0 bg-bg-box border-l border-border flex-col z-30 shadow-[-4px_0_15px_rgba(0,0,0,0.1)] overflow-visible">
        <div className={`media-editor-settings flex-1 min-h-0 ${selectedObject?.editorType === 'richtext' ? 'overflow-visible' : 'overflow-y-auto overflow-x-hidden overscroll-contain'} custom-scrollbar p-4 border-b border-border relative`}>
          <div className="flex flex-col gap-5">
            {modules.map((module) => module.renderSettingsPanel ? (
              <React.Fragment key={`settings-${module.id}`}>{module.renderSettingsPanel()}</React.Fragment>
            ) : null)}
          </div>
        </div>
        <div className="h-[46px] border-b border-border flex items-center justify-between px-4 font-bold text-[13px] text-text-main bg-header-bg shrink-0">
          {t('media_editor.layer_front')}
          <SmallButton onClick={layerActions.createEmptyGroup}>
            <SvgIcon name="folder-plus" size={14} /> {t('media_editor.create_folder')}
          </SmallButton>
        </div>
        <div className="h-[36%] min-h-[130px] max-h-[42%] shrink-0 overflow-y-auto overscroll-contain custom-scrollbar flex flex-col">
          {layers.length === 0 ? (
            <div className="text-center text-text-muted text-[11px] py-4">{t('media_editor.filter_no_image')}</div>
          ) : layers.map((layer) => (
            <LayerItem
              key={layer.id}
              layer={layer}
              actions={layerActions}
              t={translate}
              selectedObjectId={selectedObject?.id}
              activeFolderId={activeFolderId}
            />
          ))}
        </div>
      </div>

      {/* Mobile editing dock. The canvas stays full width; settings and layers
          open as a bottom sheet instead of squeezing the image into sidebars. */}
      <div className="md:hidden absolute left-0 right-0 bottom-0 z-[60] flex flex-col bg-bg-page border-t border-border shadow-[0_-8px_24px_rgba(0,0,0,0.3)]">
        {mobilePanel && (
          <div className="media-editor-mobile-sheet overflow-y-auto border-b border-border px-3 pt-3">
            {mobilePanel === 'settings' ? (
              <div className="flex flex-col gap-4 pb-3">
                {modules.map((module) => module.renderSettingsPanel ? (
                  <React.Fragment key={`mobile-settings-${module.id}`}>{module.renderSettingsPanel()}</React.Fragment>
                ) : null)}
              </div>
            ) : (
              <div className="pb-3">
                <div className="flex items-center justify-between mb-2">
                  <strong className="text-[12px]">{t('media_editor.layer_front')}</strong>
                  <SmallButton onClick={layerActions.createEmptyGroup}>
                    <SvgIcon name="folder-plus" size={14} /> {t('media_editor.create_folder')}
                  </SmallButton>
                </div>
                {layers.length === 0 ? (
                  <div className="text-center text-text-muted text-[11px] py-4">{t('media_editor.filter_no_image')}</div>
                ) : layers.map((layer) => (
                  <LayerItem
                    key={`mobile-${layer.id}`}
                    layer={layer}
                    actions={layerActions}
                    t={translate}
                    selectedObjectId={selectedObject?.id}
                    activeFolderId={activeFolderId}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        <div className="media-editor-mobile-tool-rail flex items-stretch gap-0 overflow-x-auto overscroll-x-contain custom-scrollbar border-b border-border">
          {modules.map((module) => module.renderSidebarButton ? (
            <React.Fragment key={`mobile-tool-${module.id}`}>{module.renderSidebarButton()}</React.Fragment>
          ) : null)}
          <label className="shrink-0 min-w-[62px] flex flex-col items-center justify-center gap-1 px-2 py-1 text-[10px] text-text-muted border-r border-border cursor-pointer">
            <SvgIcon name="image" size={18} />
            <span className="text-center leading-tight">{t('media_editor.add_image_layer')}</span>
            <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
          </label>
        </div>

        <div className="flex items-center justify-between gap-2 px-2 py-2 pb-[max(8px,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-1 min-w-0">
            <SmallButton active={mobilePanel === 'settings'} onClick={() => setMobilePanel((panel) => toggleMobileEditorPanel(panel, 'settings'))}>
              Параметри
            </SmallButton>
            <SmallButton active={mobilePanel === 'layers'} onClick={() => setMobilePanel((panel) => toggleMobileEditorPanel(panel, 'layers'))}>
              Шари
            </SmallButton>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button variant="secondary" onClick={onClose}> {t('action.cancel')} </Button>
            <Button onClick={() => void handleSave()} disabled={!isCanvasReady}>{t('action.save')}</Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
