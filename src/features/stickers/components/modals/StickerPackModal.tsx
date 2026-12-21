import { useState, useEffect, useRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { notifyError, notifySuccess } from '@common/Notify';
import StickerService from '@features/stickers/service/sticker.service';
import Button from '@ui/Button';
import Modal from '@components/modals/Modal';
import { useModal } from '@app/providers/modal-context';
import { useAuth } from '@/app/providers/auth-context';
import { useShareEntity } from '@features/sharing/hooks/useShareEntity';
import ShareTriggerButton from '@features/sharing/components/ShareTriggerButton';
import { SharedStickerPackCard } from '@features/sharing/components/cards';
import {
    useStickerHoldPreview,
    StickerHoldPreviewOverlay,
} from '../StickerHoldPreview';
import StickerMedia from '../StickerMedia';
import type { StickerItem, StickerPackItem } from '@/types/sticker';

export interface StickerPackModalProps {
    isOpen: boolean;
    pack: StickerPackItem | null;
    onClose: () => void;
    onRefresh?: () => void;
}

const FAVORITES_STORAGE_KEY = 'tetrone_favorite_emojis';

export default function StickerPackModal({
    isOpen,
    pack,
    onClose,
    onRefresh,
}: StickerPackModalProps) {
    const { t } = useTranslation();
    const { openPrompt } = useModal();
    const { user: authUser } = useAuth();
    const { openShareModal, shareModals } = useShareEntity();
    const [selectedSticker, setSelectedSticker] = useState<StickerItem | null>(null);
    const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
    const [isInstalled, setIsInstalled] = useState<boolean>(false);
    const [stickerFilter, setStickerFilter] = useState<string>('');

    const [favoriteIds, setFavoriteIds] = useState<Array<number | string>>(() => {
        try {
            const saved = localStorage.getItem(FAVORITES_STORAGE_KEY);
            const parsed = saved ? (JSON.parse(saved) as StickerItem[]) : [];
            return Array.isArray(parsed) ? parsed.map((f) => f.id) : [];
        } catch {
            return [];
        }
    });

    const menuRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (pack) {
            setIsInstalled(Boolean(pack.is_installed));
            setSelectedSticker(null);
            setStickerFilter('');
        }
    }, [pack, isOpen]);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (isMenuOpen && menuRef.current && e.target instanceof Node && !menuRef.current.contains(e.target)) {
                setIsMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isMenuOpen]);

    const mutationToggle = useMutation({
        mutationFn: async () => {
            if (!pack) return null;
            if (isInstalled) {
                return StickerService.uninstallPack(pack.short_name);
            }
            return StickerService.installPack(pack.short_name);
        },
        onSuccess: () => {
            const nextState = !isInstalled;
            setIsInstalled(nextState);
            notifySuccess(
                nextState ? t('stickers.pack_installed') : t('stickers.pack_uninstalled')
            );
            onRefresh?.();
        },
        onError: (error: Error) => {
            notifyError(error.message || t('common.error'));
        },
    });

    const handleReportPack = async () => {
        if (!pack) return;
        setIsMenuOpen(false);
        const reason = await openPrompt(
            t('reports.reason_prompt'),
            t('reports.title'),
            t('reports.reason_placeholder')
        );
        if (!reason) return;

        try {
            await StickerService.reportPack(pack.short_name, reason);
            notifySuccess(t('reports.submitted'));
        } catch (err) {
            const message = err instanceof Error ? err.message : t('common.error');
            notifyError(message);
        }
    };

    const toggleFavorite = (sticker: StickerItem) => {
        try {
            const saved = localStorage.getItem(FAVORITES_STORAGE_KEY);
            let favs: StickerItem[] = saved ? (JSON.parse(saved) as StickerItem[]) : [];

            if (favs.some((f) => String(f.id) === String(sticker.id))) {
                favs = favs.filter((f) => String(f.id) !== String(sticker.id));
                notifySuccess(t('stickers.removed_from_favorites'));
            } else {
                favs.unshift(sticker);
                notifySuccess(t('stickers.saved_to_favorites'));
            }

            localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favs));
            setFavoriteIds(favs.map((f) => f.id));
        } catch {
            notifyError(t('common.error'));
        }
    };

    const filteredStickers = useMemo(() => {
        const list = pack?.stickers ?? [];
        const q = stickerFilter.trim().toLowerCase();
        if (!q) return list;

        return list.filter(
            (s) =>
                s.shortcode.toLowerCase().includes(q) ||
                (s.keywords && s.keywords.toLowerCase().includes(q))
        );
    }, [pack?.stickers, stickerFilter]);

    const { previewSticker, getTriggerProps } = useStickerHoldPreview(filteredStickers);

    if (!pack || !isOpen) return null;

    const footerButtons = (
        <div className="flex justify-between items-center w-full">
            <div className="text-[10px] text-text-muted">
                :{pack.short_name}:
            </div>
            <div className="flex flex-wrap justify-end gap-[8px]">
                {authUser && (
                    <ShareTriggerButton
                        variant="button"
                        onClick={() =>
                            openShareModal({
                                type: 'sticker_pack',
                                id: pack.short_name,
                                titlePreview: pack.title,
                                wallPreview: (
                                    <SharedStickerPackCard pack={pack} interactive={false} />
                                ),
                            })
                        }
                    />
                )}
                {!pack.is_owner && (
                    <Button
                        variant={isInstalled ? 'secondary' : 'primary'}
                        onClick={() => mutationToggle.mutate()}
                        disabled={mutationToggle.isPending}
                    >
                        {mutationToggle.isPending
                            ? t('common.loading')
                            : isInstalled
                              ? t('action.uninstall')
                              : t('action.install')}
                    </Button>
                )}
                <Button variant="secondary" onClick={onClose}>
                    {t('action.close')}
                </Button>
            </div>
        </div>
    );

    return (
        <>
            <Modal
                isOpen={isOpen}
                onClose={onClose}
                title={t('stickers.view_pack')}
                footer={footerButtons}
                sizeClass="modal-lg"
                bodyClassName="bg-bg-page"
            >
                <div className="flex flex-col relative">
                    <div className="flex flex-col sm:flex-row gap-[14px] p-[12px] bg-bg-box border border-border mb-[12px] shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                        <div className="border border-border bg-bg-page p-[3px] w-[84px] h-[84px] shrink-0 flex items-center justify-center">
                            {pack.cover_url ? (
                                <img
                                    src={pack.cover_url}
                                    className="w-full h-full object-cover"
                                    alt={pack.title}
                                />
                            ) : pack.stickers && pack.stickers[0] ? (
                                <StickerMedia
                                    url={pack.stickers[0].url}
                                    posterUrl={pack.stickers[0].poster_url}
                                    isAnimated={pack.stickers[0].is_animated}
                                    isProcessing={pack.stickers[0].is_processing}
                                    className="w-full h-full object-contain"
                                    alt={pack.title}
                                />
                            ) : (
                                <span className="text-[22px] font-bold text-theme-link uppercase">
                                    {pack.title.slice(0, 2)}
                                </span>
                            )}
                        </div>

                        <div className="flex-1 min-w-0 flex flex-col">
                            <div className="flex justify-between items-start gap-[8px]">
                                <div className="min-w-0">
                                    <h3 className="m-0 text-[14px] font-bold text-theme-link break-words">
                                        {pack.title}
                                    </h3>
                                    <div className="flex flex-wrap items-center gap-x-[8px] gap-y-[2px] text-[11px] mt-[4px]">
                                        <span>
                                            <span className="text-text-muted">
                                                {t('stickers.by_author')}{' '}
                                            </span>
                                            <Link
                                                to={`/${pack.author}`}
                                                onClick={onClose}
                                                className="text-theme-link hover:underline no-underline font-bold"
                                            >
                                                @{pack.author}
                                            </Link>
                                        </span>
                                        <span className="text-text-muted">·</span>
                                        <span className="text-text-muted">
                                            {pack.stickers_count} {t('stickers.stickers_count')}
                                        </span>
                                    </div>
                                </div>

                                {!pack.is_owner && (
                                    <div className="relative shrink-0" ref={menuRef}>
                                        <button
                                            type="button"
                                            className="text-text-muted hover:text-theme-link hover:underline bg-transparent border-none p-0 cursor-pointer text-[11px]"
                                            onClick={() => setIsMenuOpen((prev) => !prev)}
                                        >
                                            {t('common.actions')} ▼
                                        </button>

                                        {isMenuOpen && (
                                            <div className="absolute right-0 top-full mt-[2px] bg-bg-box border border-border min-w-[150px] shadow-sm z-20">
                                                <button
                                                    type="button"
                                                    className="w-full text-left px-[10px] py-[6px] hover:bg-bg-page hover:text-theme-link bg-transparent border-none cursor-pointer flex items-center text-[11px] text-text-main"
                                                    onClick={handleReportPack}
                                                >
                                                    {t('reports.title')}
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {pack.description && (
                                <p className="mt-[8px] mb-0 p-[8px] bg-bg-page border border-border text-[11px] leading-[1.4] text-text-main whitespace-pre-line break-words">
                                    {pack.description}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="bg-bg-box border border-border p-[12px]">
                        {(pack.stickers?.length ?? 0) > 8 && (
                            <div className="mb-[10px]">
                                <input
                                    type="text"
                                    value={stickerFilter}
                                    onChange={(e) => setStickerFilter(e.target.value)}
                                    placeholder={t('stickers.filter_in_pack_placeholder')}
                                    className="w-full border border-input-border bg-input-bg px-[8px] py-[5px] text-[11px] text-text-main outline-none focus:border-theme-link"
                                />
                            </div>
                        )}

                        {filteredStickers.length > 0 ? (
                            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-[6px] max-h-[340px] overflow-y-auto">
                                {filteredStickers.map((sticker) => {
                                    const isFav = favoriteIds.some(
                                        (id) => String(id) === String(sticker.id)
                                    );
                                    return (
                                        <button
                                            key={sticker.id}
                                            type="button"
                                            {...getTriggerProps(sticker)}
                                            onClick={() => setSelectedSticker(sticker)}
                                            title={`:${sticker.shortcode}:`}
                                            className="relative group cursor-pointer bg-bg-page border border-border/70 hover:border-theme-link hover:bg-nav-hover p-[6px] aspect-square flex flex-col items-center justify-center transition-colors select-none"
                                        >
                                            {isFav && (
                                                <span className="absolute top-[2px] right-[4px] text-[10px] text-[#ff9900] leading-none">
                                                    ★
                                                </span>
                                            )}
                                            <StickerMedia
                                                url={sticker.url}
                                                posterUrl={sticker.poster_url}
                                                isAnimated={sticker.is_animated}
                                                isProcessing={sticker.is_processing}
                                                alt={sticker.shortcode}
                                                showGifBadge={true}
                                                className="w-full h-full object-contain pointer-events-none"
                                            />
                                        </button>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="p-[24px] text-center text-text-muted italic">
                                <p className="m-0">
                                    {stickerFilter.trim()
                                        ? t('common.no_results')
                                        : t('stickers.no_stickers_yet')}
                                </p>
                            </div>
                        )}
                    </div>

                    {selectedSticker && (
                        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-30 p-[12px]">
                            <div className="bg-bg-box border border-border w-full max-w-[270px] shadow-[0_4px_16px_rgba(0,0,0,0.3)]">
                                <div className="bg-modal-header-bg text-modal-header-text px-[10px] py-[6px] flex justify-between items-center border-b border-border">
                                    <h3 className="m-0 text-[12px] font-bold text-white">
                                        {t('stickers.info_title')}
                                    </h3>
                                    <button
                                        type="button"
                                        className="bg-transparent border-none text-white text-[12px] cursor-pointer hover:underline outline-none"
                                        onClick={() => setSelectedSticker(null)}
                                    >
                                        ✖
                                    </button>
                                </div>
                                <div className="p-[15px] flex flex-col items-center bg-bg-page">
                                    <div className="w-[112px] h-[112px] bg-bg-box border border-border p-[8px] flex items-center justify-center mb-[12px]">
                                        <StickerMedia
                                            url={selectedSticker.url}
                                            posterUrl={selectedSticker.poster_url}
                                            isAnimated={selectedSticker.is_animated}
                                            isProcessing={selectedSticker.is_processing}
                                            forcePlay={true}
                                            className="max-w-full max-h-full object-contain"
                                            alt={selectedSticker.shortcode}
                                        />
                                    </div>
                                    <div className="w-full text-[12px] mb-[6px] text-center">
                                        <span className="font-bold text-theme-link">
                                            :{selectedSticker.shortcode}:
                                        </span>
                                    </div>
                                    {selectedSticker.keywords && (
                                        <div className="w-full text-[10px] mb-[12px] text-center text-text-muted">
                                            {selectedSticker.keywords}
                                        </div>
                                    )}
                                    <Button
                                        variant="secondary"
                                        onClick={() => toggleFavorite(selectedSticker)}
                                        className="w-full"
                                    >
                                        {favoriteIds.some(
                                            (id) => String(id) === String(selectedSticker.id)
                                        )
                                            ? t('stickers.remove_from_favorites')
                                            : t('stickers.save_to_favorites')}
                                    </Button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </Modal>

            <StickerHoldPreviewOverlay sticker={previewSticker} />
            {shareModals}
        </>
    );
}