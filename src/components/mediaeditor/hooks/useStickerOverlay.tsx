import { useCallback, useState } from 'react';
import { FabricImage } from 'fabric';
import { generateId } from '../constants';
import { SidebarButton, SvgIcon, PropertyLabel } from '../EditorUI';
import StickerPicker, { type PickerStickerItem, type PickerStickerPack } from '../../editor/StickerPicker';
import type { EditorCore } from '../types/editor.types';
import { getStickerPlacement, getStickerSource } from '../utils/editorUtils';

export const useStickerOverlay = (
  core: EditorCore,
  t: (key: string) => string,
  stickerPacks: unknown[] = [],
) => {
  const {
    state: { canvas, activeTool, activeFolderId },
    actions: { setActiveTool, pushHistory },
  } = core;
  const isActive = activeTool === 'stickers';
  const [searchQuery, setSearchQuery] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const addSticker = useCallback(async (sticker: PickerStickerItem) => {
    if (!canvas || isAdding) return;
    const rawSource = getStickerSource(sticker);
    if (!rawSource) return;
    const source = rawSource;
    if (!source) return;

    setAddError(null);
    setIsAdding(true);
    try {
      const image = await FabricImage.fromURL(source, { crossOrigin: 'anonymous' });
      const placement = getStickerPlacement(
        { width: canvas.getWidth(), height: canvas.getHeight() },
        { width: image.width, height: image.height },
      );
      image.set({
        left: placement.left,
        top: placement.top,
        originX: 'center',
        originY: 'center',
        scaleX: placement.scale,
        scaleY: placement.scale,
        id: generateId(),
        name: sticker.shortcode ? `:${sticker.shortcode}:` : t('editor.toolbar_stickers'),
        editorType: 'image',
        folderId: activeFolderId,
        selectable: true,
        evented: true,
        objectCaching: false,
      });
      canvas.add(image);
      canvas.setActiveObject(image);
      canvas.requestRenderAll();
      pushHistory(canvas);
      setActiveTool('select');
    } catch (error) {
      console.error('Failed to add sticker to canvas', error);
    } finally {
      setIsAdding(false);
    }
  }, [canvas, isAdding, activeFolderId, t, pushHistory, setActiveTool]);

  return {
    id: 'stickers',
    isActive,
    renderSidebarButton: () => (
      <SidebarButton
        active={isActive}
        onClick={() => setActiveTool('stickers')}
        icon={<SvgIcon name="sticker" size={20} />}
        label={t('editor.toolbar_stickers')}
      />
    ),
    renderSettingsPanel: () => {
      if (!isActive) return null;
      return (
        <div className="media-editor-sticker-panel flex flex-col gap-3 min-w-0">
          <PropertyLabel>{t('editor.toolbar_stickers')}</PropertyLabel>
          <p className="text-[11px] text-text-muted m-0">
            Обери стікер, щоб додати його на фотографію як окремий шар.
          </p>
          {isAdding && <span className="text-[11px] text-text-muted">Додавання стікера…</span>}
          {addError && <p role="alert" className="text-[11px] text-theme-error m-0">{addError}</p>}
          <div className="flex-1 min-h-0 min-w-0 w-full overflow-hidden">
            <StickerPicker
              packs={stickerPacks as PickerStickerPack[]}
              fillContainer
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onSelect={(sticker) => void addSticker(sticker)}
            />
          </div>
        </div>
      );
    },
  };
};
