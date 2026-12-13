import { useState, useEffect, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import Button from '@ui/Button';
import StickerService from '@features/stickers/service/sticker.service';
import StickerMedia from '@features/stickers/components/StickerMedia';
import { notifyError, notifySuccess } from '@common/Notify';
import { clearStickerPacksCache } from './StickerPicker';

export interface StickerTooltipPackInfo {
    short_name?: string;
    title?: string;
    description?: string | null;
    cover_url?: string | null;
    author?: string;
    stickers_count?: number;
    is_published?: boolean;
    is_installed?: boolean;
    is_owner?: boolean;
    is_deleted?: boolean;
    pack?: StickerTooltipPackInfo;
}

export interface StickerTooltipSample {
    id: number | string;
    url: string;
    poster_url?: string | null;
    is_animated?: boolean;
    is_processing?: boolean;
    shortcode: string;
}

export interface StickerTooltipProps {
    info: StickerTooltipPackInfo | null;
    samples?: StickerTooltipSample[];
    isLoading?: boolean;
    position: { x: number; y: number };
    onMouseLeave?: () => void;
    onInstall?: (packData: StickerTooltipPackInfo) => void;
}

const TOOLTIP_WIDTH = 224;

export default function StickerTooltip({
    info,
    samples = [],
    isLoading = false,
    position,
    onMouseLeave,
    onInstall,
}: StickerTooltipProps) {
    const { t } = useTranslation();
    const [isInstalled, setIsInstalled] = useState<boolean>(false);
    const [isInstalling, setIsInstalling] = useState<boolean>(false);

    const packData: StickerTooltipPackInfo = info?.pack || info || {};
    const previewSamples = samples.slice(0, 5);

    useEffect(() => {
        if (info) {
            const targetPack = info.pack || info;
            setIsInstalled(Boolean(targetPack.is_installed || targetPack.is_owner));
        }
    }, [info]);

    const handleInstallClick = async (e: MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        if (!packData?.short_name || isInstalling || isInstalled) return;

        setIsInstalling(true);
        try {
            await StickerService.installPack(packData.short_name);
            setIsInstalled(true);
            clearStickerPacksCache();
            notifySuccess(t('stickers.pack_installed'));
            onInstall?.(packData);
        } catch (err) {
            const message = err instanceof Error ? err.message : t('common.error');
            notifyError(message);
        } finally {
            setIsInstalling(false);
        }
    };

    const safeLeft =
        typeof window !== 'undefined'
            ? Math.max(8, Math.min(position.x, window.innerWidth - TOOLTIP_WIDTH - 12))
            : position.x;

    const firstSample = previewSamples[0];
    const coverSrc =
        packData.cover_url || firstSample?.poster_url || firstSample?.url || null;
    const packCatalogUrl = `/stickers-shop?tab=catalog&filter%5Bsearch%5D=${encodeURIComponent(
        packData.short_name || ''
    )}`;

    return (
        <div
            className="absolute z-[99999] bg-bg-box border border-border shadow-[0_4px_14px_rgba(0,0,0,0.32)] p-[10px] rounded-none font-tahoma text-[11px] text-text-main"
            style={{ top: position.y, left: safeLeft, width: TOOLTIP_WIDTH }}
            onMouseLeave={onMouseLeave}
        >
            {isLoading ? (
                <div className="text-[11px] text-text-muted italic text-center py-[10px]">
                    {t('common.loading')}
                </div>
            ) : info ? (
                <div className="flex flex-col gap-[8px]">
                    <div className="flex items-start gap-[8px]">
                        <div className="w-[40px] h-[40px] shrink-0 border border-border bg-bg-page p-[2px] flex items-center justify-center overflow-hidden">
                            {coverSrc ? (
                                <StickerMedia
                                    url={coverSrc}
                                    posterUrl={firstSample?.poster_url}
                                    isAnimated={false}
                                    alt={packData.title ?? ''}
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <span className="text-[13px] font-bold text-theme-link uppercase">
                                    {(packData.title ?? 'SP').slice(0, 2)}
                                </span>
                            )}
                        </div>

                        <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-[4px]">
                                <Link
                                    to={packCatalogUrl}
                                    className="font-bold text-[11px] text-theme-link hover:underline no-underline truncate leading-tight"
                                    title={packData.title}
                                >
                                    {packData.title}
                                </Link>

                                {packData.is_published === false && (
                                    <span className="shrink-0 bg-theme-warning text-white font-bold px-[4px] py-[1px] text-[9px] leading-none">
                                        {t('stickers.private_badge')}
                                    </span>
                                )}
                            </div>

                            <div className="text-[10px] text-text-muted mt-[2px] truncate">
                                {t('stickers.by_author')}{' '}
                                {packData.author && packData.author !== 'System' ? (
                                    <Link
                                        to={`/${packData.author}`}
                                        className="text-theme-link hover:underline no-underline font-bold"
                                    >
                                        @{packData.author}
                                    </Link>
                                ) : (
                                    <span>{packData.author}</span>
                                )}
                            </div>

                            {typeof packData.stickers_count === 'number' && (
                                <div className="text-[9px] text-text-muted mt-[1px]">
                                    {packData.stickers_count} {t('stickers.stickers_count')}
                                </div>
                            )}
                        </div>
                    </div>

                    {packData.description && (
                        <p className="m-0 text-[10px] leading-[1.35] text-text-main line-clamp-2 break-words bg-bg-page border border-border/70 px-[6px] py-[4px]">
                            {packData.description}
                        </p>
                    )}

                    {previewSamples.length > 0 && (
                        <div className="grid grid-cols-5 gap-[3px] bg-bg-page p-[4px] border border-border">
                            {previewSamples.map((sample) => (
                                <div
                                    key={sample.id}
                                    title={`:${sample.shortcode}:`}
                                    className="aspect-square bg-bg-box border border-border/50 p-[2px] flex items-center justify-center"
                                >
                                    <StickerMedia
                                        url={sample.url}
                                        posterUrl={sample.poster_url}
                                        isAnimated={sample.is_animated}
                                        isProcessing={sample.is_processing}
                                        alt={sample.shortcode}
                                        showGifBadge={true}
                                        className="w-full h-full object-contain"
                                    />
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="flex flex-col gap-[4px] pt-[2px]">
                        {packData.is_deleted ? (
                            <span className="text-text-muted text-[10px] italic text-center py-[2px]">
                                {t('stickers.pack_deleted')}
                            </span>
                        ) : (
                            <>
                                <Link
                                    to={packCatalogUrl}
                                    className="block w-full text-center py-[4px] px-[6px] bg-[var(--theme-btn-secondary-bg)] border border-[var(--theme-btn-secondary-border)] text-[var(--theme-btn-secondary-text)] text-[10px] font-bold no-underline hover:border-theme-link hover:text-theme-link transition-colors"
                                >
                                    {t('stickers.view_pack')}
                                </Link>

                                {!isInstalled ? (
                                    <Button
                                        variant="primary"
                                        className="w-full py-[4px] text-[10px]"
                                        onClick={handleInstallClick}
                                        disabled={isInstalling}
                                    >
                                        {isInstalling ? t('common.loading') : t('action.install')}
                                    </Button>
                                ) : (
                                    <div className="text-[10px] text-theme-success font-bold text-center py-[2px] bg-bg-page border border-border/60">
                                        ✓ {t('stickers.installed')}
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            ) : null}
        </div>
    );
}