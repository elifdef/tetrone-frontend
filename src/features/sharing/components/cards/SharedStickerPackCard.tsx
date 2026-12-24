import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import StickerMedia from '@features/stickers/components/StickerMedia';
import { isSafeUrl } from '@/features/chat/components/utils/chatMediaExtractor';
import type { StickerPackItem } from '@/types/sticker';

export interface SharedStickerPackCardProps {
    pack: StickerPackItem;
    interactive?: boolean;
    className?: string;
}

export default function SharedStickerPackCard({
    pack,
    interactive = true,
    className = '',
}: SharedStickerPackCardProps) {
    const { t } = useTranslation();

    const safeCover = isSafeUrl(pack.cover_url) ? pack.cover_url : null;
    const previewStickers = (pack.stickers ?? [])
        .filter((s) => Boolean(s.url && isSafeUrl(s.url)))
        .slice(0, 5);

    const packLink = pack.short_name
        ? `/stickers-shop?tab=catalog&filter%5Bsearch%5D=${encodeURIComponent(pack.short_name)}`
        : '/stickers-shop';

    return (
        <div
            className={`bg-bg-box border border-input-border overflow-hidden max-w-[390px] ${className}`}
        >
            <div className="flex items-center justify-between gap-[8px] px-[10px] py-[5px] bg-rt-details-bg border-b border-dashed border-rt-details-border">
                <span className="text-[10px] font-bold text-section-text uppercase tracking-[0.4px] truncate">
                    {t('chat.badges.shared_sticker_pack')}
                </span>
                <span className="px-[5px] py-[1px] text-[9px] font-bold bg-bg-box border border-border text-text-muted shrink-0 leading-tight">
                    {t('chat.shared_tab.stickers_count', { count: pack.stickers_count })}
                </span>
            </div>

            <div className="p-[10px] flex flex-col gap-[8px]">
                <div className="flex items-center gap-[10px]">
                    {safeCover && (
                        <div className="w-[46px] h-[46px] p-[2px] bg-bg-page border border-input-border shrink-0 overflow-hidden">
                            <img
                                src={safeCover}
                                alt={pack.title}
                                className="w-full h-full object-cover block"
                            />
                        </div>
                    )}

                    <div className="min-w-0 flex-1 flex flex-col gap-[2px]">
                        {interactive ? (
                            <Link
                                to={packLink}
                                className="text-[12px] font-bold text-theme-link hover:underline no-underline truncate block leading-[1.25]"
                            >
                                {pack.title || pack.short_name}
                            </Link>
                        ) : (
                            <span className="text-[12px] font-bold text-theme-link truncate block leading-[1.25]">
                                {pack.title || pack.short_name}
                            </span>
                        )}
                        {pack.author && (
                            <span className="text-[10px] text-text-muted truncate">
                                {t('stickers.by_author')} @{pack.author}
                            </span>
                        )}
                    </div>
                </div>

                {previewStickers.length > 0 && (
                    <div className="grid grid-cols-5 gap-[4px] p-[5px] bg-bg-page border border-border/80">
                        {previewStickers.map((sticker) => (
                            <div
                                key={sticker.id}
                                title={`:${sticker.shortcode}:`}
                                className="aspect-square bg-bg-box border border-dashed border-border p-[3px] flex items-center justify-center"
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
                        ))}
                    </div>
                )}
            </div>

            <div className="flex items-center justify-between gap-[8px] px-[10px] py-[5px] bg-rt-table-th-bg border-t border-rt-table-border text-[10px]">
                <span className="px-[4px] py-[1px] bg-rt-inline-code-bg border border-rt-inline-code-border font-mono text-[10px] text-text-muted truncate">
                    :{pack.short_name}:
                </span>
                {interactive && (
                    <Link
                        to={packLink}
                        className="px-[7px] py-[2px] bg-bg-box border border-input-border font-bold text-theme-link hover:bg-nav-hover no-underline shrink-0 leading-tight transition-colors"
                    >
                        {t('stickers.view_pack')}
                    </Link>
                )}
            </div>
        </div>
    );
}