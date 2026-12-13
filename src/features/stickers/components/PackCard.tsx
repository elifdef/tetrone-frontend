import type { MouseEvent } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
    useStickerHoldPreview,
    StickerHoldPreviewOverlay,
} from './StickerHoldPreview';
import StickerMedia from './StickerMedia';
import type { StickerPackItem } from '@/types/sticker';

export interface PackCardProps {
    pack: StickerPackItem;
    onClick: (pack: StickerPackItem) => void;
    actionLabel?: string;
    onActionClick?: (pack: StickerPackItem, e: MouseEvent<HTMLButtonElement>) => void;
    isActionPending?: boolean;
}

export default function PackCard({
    pack,
    onClick,
    actionLabel,
    onActionClick,
    isActionPending = false,
}: PackCardProps) {
    const { t } = useTranslation();
    const previewStickers = (pack.stickers ?? []).slice(0, 5);
    const { previewSticker, getTriggerProps } = useStickerHoldPreview(previewStickers);

    return (
        <>
            <div
                role="button"
                tabIndex={0}
                onClick={() => onClick(pack)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onClick(pack);
                    }
                }}
                className="group flex flex-col justify-between bg-bg-box border border-border hover:border-theme-link hover:bg-nav-hover/60 p-[10px] cursor-pointer transition-colors text-left outline-none shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
            >
                <div>
                    <div className="flex items-start gap-[10px]">
                        <div className="w-[56px] h-[56px] shrink-0 border border-border bg-bg-page p-[2px] flex items-center justify-center overflow-hidden">
                            {pack.cover_url ? (
                                <img
                                    src={pack.cover_url}
                                    alt={pack.title}
                                    className="w-full h-full object-cover block"
                                />
                            ) : previewStickers.length > 0 ? (
                                <div className="grid grid-cols-2 gap-[2px] w-full h-full p-[2px]">
                                    {previewStickers.slice(0, 4).map((sticker) => (
                                        <StickerMedia
                                            key={sticker.id}
                                            url={sticker.url}
                                            posterUrl={sticker.poster_url}
                                            isAnimated={sticker.is_animated}
                                            isProcessing={sticker.is_processing}
                                            alt=""
                                            className="w-full h-full object-contain"
                                        />
                                    ))}
                                </div>
                            ) : (
                                <span className="text-[16px] font-bold text-theme-link uppercase">
                                    {pack.title.slice(0, 2)}
                                </span>
                            )}
                        </div>

                        <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-[6px]">
                                <h3 className="m-0 text-[12px] font-bold text-theme-link truncate group-hover:underline">
                                    {pack.title}
                                </h3>

                                {pack.is_owner ? (
                                    <span className="shrink-0 px-[5px] py-[1px] text-[9px] font-bold bg-theme-brand text-white">
                                        {t('common.owner')}
                                    </span>
                                ) : pack.is_installed ? (
                                    <span className="shrink-0 px-[5px] py-[1px] text-[9px] font-bold bg-bg-page border border-border text-text-muted">
                                        ✓
                                    </span>
                                ) : null}
                            </div>

                            <div className="text-[10px] text-text-muted mt-[2px] truncate">
                                {t('stickers.by_author')}{' '}
                                <Link
                                    to={`/${pack.author}`}
                                    onClick={(e) => e.stopPropagation()}
                                    className="text-theme-link hover:underline no-underline"
                                >
                                    @{pack.author}
                                </Link>
                            </div>

                            <div className="text-[10px] text-text-muted mt-[2px]">
                                {pack.stickers_count} {t('stickers.stickers_count')}
                                {!pack.is_published && pack.is_owner && (
                                    <span className="ml-[6px] italic text-theme-warning">
                                        · {t('stickers.private_badge')}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {pack.description ? (
                        <p className="mt-[8px] mb-0 text-[11px] leading-[1.35] text-text-main line-clamp-2 break-words">
                            {pack.description}
                        </p>
                    ) : (
                        <p className="mt-[8px] mb-0 text-[10px] leading-[1.35] text-text-muted italic">
                            {t('stickers.no_description')}
                        </p>
                    )}
                </div>

                <div className="mt-[10px] pt-[8px] border-t border-border flex items-center justify-between gap-[8px]">
                    <div className="flex items-center gap-[4px] min-h-[28px] overflow-hidden">
                        {previewStickers.length > 0 ? (
                            previewStickers.map((sticker) => (
                                <div
                                    key={sticker.id}
                                    {...getTriggerProps(sticker)}
                                    title={`:${sticker.shortcode}:`}
                                    className="w-[26px] h-[26px] bg-bg-page border border-border/60 hover:border-theme-link p-[2px] flex items-center justify-center shrink-0 select-none"
                                >
                                    <StickerMedia
                                        url={sticker.url}
                                        posterUrl={sticker.poster_url}
                                        isAnimated={sticker.is_animated}
                                        isProcessing={sticker.is_processing}
                                        alt={sticker.shortcode}
                                        showGifBadge={true}
                                        className="w-full h-full object-contain pointer-events-none"
                                    />
                                </div>
                            ))
                        ) : (
                            <span className="text-[10px] text-text-muted italic">
                                {t('stickers.empty_preview')}
                            </span>
                        )}
                    </div>

                    {actionLabel && onActionClick && (
                        <button
                            type="button"
                            disabled={isActionPending}
                            onClick={(e) => {
                                e.stopPropagation();
                                onActionClick(pack, e);
                            }}
                            className="shrink-0 px-[8px] py-[3px] text-[10px] font-bold bg-[var(--theme-btn-secondary-bg)] border border-[var(--theme-btn-secondary-border)] text-[var(--theme-btn-secondary-text)] hover:border-theme-link hover:text-theme-link cursor-pointer disabled:opacity-50"
                        >
                            {actionLabel}
                        </button>
                    )}
                </div>
            </div>

            <StickerHoldPreviewOverlay sticker={previewSticker} />
        </>
    );
}