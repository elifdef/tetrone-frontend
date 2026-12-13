import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
    useStickerHoldPreview,
    StickerHoldPreviewOverlay,
} from './StickerHoldPreview';
import StickerMedia from './StickerMedia';
import type {
    StickerGridMode,
    StickerRenamePreview,
} from '../hooks/usePackStickersManager';
import type { StickerItem } from '@/types/sticker';

export interface StickerPackGridProps {
    stickers: StickerItem[];
    mode: StickerGridMode;
    selectedSet: Set<string>;
    renamePreviewMap: Map<string, StickerRenamePreview>;
    toolbar?: ReactNode;
    onAddClick: () => void;
    onStickerClick: (sticker: StickerItem) => void;
    onToggleSelect: (id: number | string) => void;
    onEnterSelectMode: () => void;
    onEnterRenameMode: () => void;
}

export default function StickerPackGrid({
    stickers,
    mode,
    selectedSet,
    renamePreviewMap,
    toolbar,
    onAddClick,
    onStickerClick,
    onToggleSelect,
    onEnterSelectMode,
    onEnterRenameMode,
}: StickerPackGridProps) {
    const { t } = useTranslation();
    const { previewSticker, getTriggerProps } = useStickerHoldPreview(stickers);

    const isSelectionActive = mode !== 'view';

    return (
        <div>
            <div className="text-[11px] font-bold text-theme-link mb-[10px] pb-[5px] border-b border-border flex flex-wrap justify-between items-center gap-[6px]">
                <span>
                    {t('stickers.stickers_list')} ({stickers.length})
                </span>

                <div className="flex flex-wrap items-center gap-[6px]">
                    {stickers.length > 0 && mode === 'view' && (
                        <>
                            <button
                                type="button"
                                onClick={onEnterSelectMode}
                                className="px-[7px] py-[2px] text-[10px] font-bold bg-bg-page border border-border hover:border-theme-link text-theme-link cursor-pointer"
                            >
                                {t('action.select')}
                            </button>
                            <button
                                type="button"
                                onClick={onEnterRenameMode}
                                className="px-[7px] py-[2px] text-[10px] font-bold bg-bg-page border border-border hover:border-theme-link text-theme-link cursor-pointer"
                            >
                                {t('stickers.bulk_rename_btn')}
                            </button>
                        </>
                    )}

                    <span className="text-[10px] font-normal text-text-muted ml-[2px]">
                        {isSelectionActive
                            ? t('stickers.click_sticker_to_toggle')
                            : t('stickers.click_sticker_to_edit')}
                    </span>
                </div>
            </div>

            {toolbar}

            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-[6px] max-h-[300px] overflow-y-auto pr-[4px]">
                {mode === 'view' && (
                    <button
                        type="button"
                        onClick={onAddClick}
                        className="cursor-pointer border border-dashed border-theme-link/70 bg-bg-page/60 hover:border-theme-link hover:bg-nav-hover flex flex-col items-center justify-center p-[6px] min-h-[76px] transition-colors"
                    >
                        <span className="text-[20px] text-theme-link leading-none font-bold">+</span>
                        <span className="text-[9px] text-theme-link font-bold mt-[4px] text-center">
                            {t('action.add')}
                        </span>
                    </button>
                )}

                {stickers.map((sticker) => {
                    const strId = String(sticker.id);
                    const isSelected = isSelectionActive && selectedSet.has(strId);
                    const renamePreview =
                        mode === 'rename' ? renamePreviewMap.get(strId) : undefined;
                    const isRenameInvalid =
                        Boolean(renamePreview) &&
                        (!renamePreview!.isValidFormat || renamePreview!.isDuplicate);

                    const displayedShortcode =
                        mode === 'rename' && isSelected && renamePreview
                            ? renamePreview.nextShortcode
                            : sticker.shortcode;

                    let cardStateClass =
                        'bg-bg-page border-border hover:border-theme-link hover:bg-nav-hover';
                    if (isRenameInvalid) {
                        cardStateClass = 'border-theme-error bg-[rgba(255,51,71,0.1)]';
                    } else if (isSelected) {
                        cardStateClass = 'border-theme-link bg-nav-hover';
                    }

                    return (
                        <button
                            key={sticker.id}
                            type="button"
                            {...getTriggerProps(sticker)}
                            onClick={() =>
                                isSelectionActive
                                    ? onToggleSelect(sticker.id)
                                    : onStickerClick(sticker)
                            }
                            title={`:${displayedShortcode}:`}
                            className={`relative group cursor-pointer border p-[4px] min-h-[76px] flex flex-col items-center justify-between transition-colors select-none ${cardStateClass}`}
                        >
                            {isSelectionActive && (
                                <span
                                    className={`absolute top-[3px] right-[3px] w-[14px] h-[14px] flex items-center justify-center text-[9px] font-bold border ${
                                        isSelected
                                            ? isRenameInvalid
                                                ? 'bg-theme-error border-theme-error text-white'
                                                : 'bg-theme-brand border-theme-brand text-white'
                                            : 'bg-bg-box border-border text-transparent'
                                    }`}
                                >
                                    ✓
                                </span>
                            )}

                            <div className="w-[46px] h-[46px] flex items-center justify-center">
                                <StickerMedia
                                    url={sticker.url}
                                    posterUrl={sticker.poster_url}
                                    isAnimated={sticker.is_animated}
                                    isProcessing={sticker.is_processing}
                                    alt={sticker.shortcode}
                                    showGifBadge={true}
                                    className="max-w-full max-h-full object-contain pointer-events-none"
                                />
                            </div>

                            <span
                                className={`w-full text-[9px] truncate text-center mt-[3px] ${
                                    isRenameInvalid
                                        ? 'text-theme-error font-bold'
                                        : mode === 'rename' && isSelected
                                          ? 'text-theme-link font-bold'
                                          : 'text-text-muted group-hover:text-theme-link'
                                }`}
                            >
                                :{displayedShortcode}:
                            </span>
                        </button>
                    );
                })}
            </div>

            <StickerHoldPreviewOverlay sticker={previewSticker} />
        </div>
    );
}