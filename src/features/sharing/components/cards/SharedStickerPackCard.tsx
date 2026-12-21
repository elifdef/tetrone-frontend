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

const StickerBadgeIcon = () => (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
        <path d="M15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h9l7-7V5a2 2 0 0 0-2-2z" />
        <polyline points="14 21 14 14 21 14" />
    </svg>
);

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
    const firstSticker = previewStickers[0] ?? null;

    const packLink = pack.short_name
        ? `/stickers-shop?tab=catalog&filter%5Bsearch%5D=${encodeURIComponent(pack.short_name)}`
        : '/stickers-shop';

    return (
        <div
            className={`bg-bg-box border border-border overflow-hidden max-w-[380px] ${className}`}
        >
            <div className="flex items-center justify-between gap-[8px] px-[10px] py-[5px] bg-bg-page border-b border-dashed border-border">
                <span className="inline-flex items-center gap-[5px] text-[10px] font-bold text-theme-link uppercase tracking-wider">
                    <StickerBadgeIcon />
                    <span>{t('chat.badges.shared_sticker_pack')}</span>
                </span>
                <span className="px-[5px] py-[1px] text-[9px] font-bold bg-bg-box border border-border text-text-muted shrink-0">
                    {t('chat.shared_tab.stickers_count', { count: pack.stickers_count })}
                </span>
            </div>

            <div className="p-[10px]">
                <div className="flex items-center gap-[10px]">
                    <div className="w-[48px] h-[48px] p-[3px] bg-bg-page border border-border shrink-0 flex items-center justify-center overflow-hidden">
                        {safeCover ? (
                            <img
                                src={safeCover}
                                alt={pack.title}
                                className="w-full h-full object-cover block"
                            />
                        ) : firstSticker ? (
                            <StickerMedia
                                url={firstSticker.url}
                                posterUrl={firstSticker.poster_url}
                                isAnimated={firstSticker.is_animated}
                                isProcessing={firstSticker.is_processing}
                                alt={pack.title}
                                className="w-full h-full object-contain"
                            />
                        ) : (
                            <span className="text-[14px] font-bold text-theme-link uppercase">
                                {(pack.title || pack.short_name || '').slice(0, 2)}
                            </span>
                        )}
                    </div>

                    <div className="min-w-0 flex-1 flex flex-col gap-[2px]">
                        {interactive ? (
                            <Link
                                to={packLink}
                                className="text-[12px] font-bold text-theme-link hover:underline no-underline truncate block"
                            >
                                {pack.title || pack.short_name}
                            </Link>
                        ) : (
                            <span className="text-[12px] font-bold text-theme-link truncate block">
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
                    <div className="grid grid-cols-5 gap-[4px] mt-[8px] pt-[8px] border-t border-dashed border-border">
                        {previewStickers.map((sticker) => (
                            <div
                                key={sticker.id}
                                title={`:${sticker.shortcode}:`}
                                className="aspect-square bg-bg-page border border-border/70 p-[3px] flex items-center justify-center"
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

            <div className="flex items-center justify-between gap-[8px] px-[10px] py-[5px] bg-bg-page border-t border-border text-[10px]">
                <span className="text-text-muted truncate">:{pack.short_name}:</span>
                {interactive && (
                    <Link
                        to={packLink}
                        className="font-bold text-theme-link hover:underline no-underline shrink-0"
                    >
                        {t('stickers.view_pack')}
                    </Link>
                )}
            </div>
        </div>
    );
}