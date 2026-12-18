import { useState, useEffect, useRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import StickerService from '../../features/stickers/service/sticker.service';
import { clearStickerSuggestionCache } from './suggestions/StickerSuggestion';
import {
    useStickerHoldPreview,
    StickerHoldPreviewOverlay,
} from '../../features/stickers/components/StickerHoldPreview';
import StickerMedia from '../../features/stickers/components/StickerMedia';
import { StickerPickerSkeleton } from '../ui/Skeleton';

export interface PickerStickerItem {
    id: number | string;
    shortcode: string;
    url?: string;
    src?: string;
    poster_url?: string | null;
    is_animated?: boolean;
    is_processing?: boolean;
    keywords?: string;
    pack_short_name?: string;
    packName?: string;
    pack_name?: string;
    pack?: { short_name?: string };
}

export interface PickerStickerPack {
    id: number | string;
    title: string;
    short_name: string;
    cover_url?: string | null;
    stickers?: PickerStickerItem[];
}

export interface StickerPickerProps {
    packs?: PickerStickerPack[];
    favorites?: PickerStickerItem[];
    isLoading?: boolean;
    searchQuery?: string;
    onSearchChange?: (val: string) => void;
    onSelect: (sticker: PickerStickerItem, pack?: Partial<PickerStickerPack>) => void;
    compact?: boolean;
    /** Fill the available settings-panel area instead of using a floating mini size. */
    fillContainer?: boolean;
}

let globalPacksCache: PickerStickerPack[] | null = null;
let fetchPacksPromise: Promise<PickerStickerPack[]> | null = null;

function hasProcessingStickers(packsList: PickerStickerPack[]): boolean {
    return packsList.some((pack) =>
        pack.stickers?.some((sticker) => Boolean(sticker.is_processing))
    );
}

export const clearStickerPacksCache = (): void => {
    globalPacksCache = null;
    fetchPacksPromise = null;
    clearStickerSuggestionCache();
};

export default function StickerPicker({
    packs: externalPacks,
    favorites: externalFavorites,
    isLoading: externalLoading,
    searchQuery: externalSearchQuery,
    onSearchChange: externalOnSearchChange,
    onSelect,
    compact = false,
    fillContainer = false,
}: StickerPickerProps) {
    const { t } = useTranslation();
    const [internalPacks, setInternalPacks] = useState<PickerStickerPack[]>(globalPacksCache || []);
    const [internalLoading, setInternalLoading] = useState(false);
    const [internalSearchQuery, setInternalSearchQuery] = useState('');
    const [activeTab, setActiveTab] = useState('');
    const scrollContainerRef = useRef<HTMLDivElement | null>(null);

    const packs = externalPacks && externalPacks.length > 0 ? externalPacks : internalPacks;

    const [localFavorites, setLocalFavorites] = useState<PickerStickerItem[]>([]);
    useEffect(() => {
        if (externalFavorites && externalFavorites.length > 0) {
            setLocalFavorites(externalFavorites);
        } else {
            try {
                const saved = localStorage.getItem('tetrone_favorite_emojis');
                setLocalFavorites(saved ? (JSON.parse(saved) as PickerStickerItem[]) : []);
            } catch {
                setLocalFavorites([]);
            }
        }
    }, [externalFavorites]);

    const favorites = localFavorites;
    const isLoading = externalLoading !== undefined ? externalLoading : internalLoading;
    const searchQuery = externalSearchQuery !== undefined ? externalSearchQuery : internalSearchQuery;

    const allHoldableStickers = useMemo(() => {
        const list: PickerStickerItem[] = [...favorites];
        for (const pack of packs) {
            if (pack.stickers) {
                list.push(...pack.stickers);
            }
        }
        return list;
    }, [favorites, packs]);

    const { previewSticker, getTriggerProps } = useStickerHoldPreview(allHoldableStickers);

    const handleSearchChange = (val: string) => {
        if (externalOnSearchChange) {
            externalOnSearchChange(val);
        } else {
            setInternalSearchQuery(val);
        }
    };

    useEffect(() => {
        if (externalPacks && externalPacks.length > 0) return;

        let cancelled = false;
        let retryTimer: number | null = null;

        const loadPacks = (showLoader: boolean) => {
            if (globalPacksCache !== null && !hasProcessingStickers(globalPacksCache)) {
                setInternalPacks(globalPacksCache);
                return;
            }

            if (showLoader) {
                setInternalLoading(true);
            }

            if (!fetchPacksPromise) {
                fetchPacksPromise = new Promise<PickerStickerPack[]>((resolve) => {
                    StickerService.getMyPacks()
                        .onSuccess((res) => {
                            const fetched = (res.packs || res.data || []) as PickerStickerPack[];
                            if (!hasProcessingStickers(fetched)) {
                                globalPacksCache = fetched;
                            } else {
                                globalPacksCache = null;
                            }
                            resolve(fetched);
                        })
                        .onError(() => {
                            globalPacksCache = [];
                            resolve([]);
                        });
                });
            }

            void fetchPacksPromise.then((data) => {
                fetchPacksPromise = null;
                if (cancelled) return;

                setInternalPacks(data);
                setInternalLoading(false);

                if (hasProcessingStickers(data)) {
                    retryTimer = window.setTimeout(() => {
                        if (!cancelled) {
                            loadPacks(false);
                        }
                    }, 2500);
                }
            });
        };

        loadPacks(globalPacksCache === null);

        return () => {
            cancelled = true;
            if (retryTimer !== null) {
                window.clearTimeout(retryTimer);
            }
        };
    }, [externalPacks]);

    useEffect(() => {
        if (!activeTab) {
            if (favorites.length > 0) {
                setActiveTab('favorites');
            } else if (packs.length > 0) {
                setActiveTab(`pack-${packs[0].id}`);
            }
        }
    }, [favorites, packs, activeTab]);

    const isSearching = searchQuery.trim().length > 0;
    const query = searchQuery.trim().toLowerCase();

    const handleScroll = () => {
        if (isSearching || !scrollContainerRef.current) return;

        const container = scrollContainerRef.current;
        const containerTop = container.getBoundingClientRect().top;

        const sections: Array<{ id: string; top: number }> = [];

        if (favorites.length > 0) {
            const el = document.getElementById('sticker-pack-favorites');
            if (el) {
                sections.push({ id: 'favorites', top: el.getBoundingClientRect().top - containerTop });
            }
        }

        packs.forEach((pack) => {
            const el = document.getElementById(`sticker-pack-${pack.id}`);
            if (el) {
                sections.push({ id: `pack-${pack.id}`, top: el.getBoundingClientRect().top - containerTop });
            }
        });

        for (let i = sections.length - 1; i >= 0; i--) {
            if (sections[i].top <= 36) {
                if (sections[i].id !== activeTab) {
                    setActiveTab(sections[i].id);
                }
                break;
            }
        }
    };

    const scrollToSection = (tabId: string) => {
        setActiveTab(tabId);
        const targetId = tabId === 'favorites' ? 'sticker-pack-favorites' : `sticker-${tabId}`;
        const el = document.getElementById(targetId);
        if (el && scrollContainerRef.current) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    };

    const containerClasses = fillContainer
        ? 'w-full h-full min-w-0 min-h-0 bg-bg-box border border-border flex flex-col overflow-hidden font-tahoma text-[11px]'
        : compact
            ? 'w-[252px] h-[268px] bg-bg-box border border-border shadow-[0_6px_18px_rgba(0,0,0,0.32)] flex flex-col overflow-hidden font-tahoma text-[11px]'
            : 'w-[296px] h-[380px] bg-bg-box border border-border shadow-[0_6px_20px_rgba(0,0,0,0.32)] flex flex-col overflow-hidden font-tahoma text-[11px]';

    const btnHeightClass = compact ? 'h-[40px] p-[3px]' : 'h-[50px] p-[4px]';
    const imgSizeClass = compact ? 'max-w-[30px] max-h-[30px]' : 'max-w-[38px] max-h-[38px]';

    const hasAnySearchResults =
        isSearching &&
        packs.some((p) =>
            p.stickers?.some(
                (s) =>
                    s.shortcode.toLowerCase().includes(query) ||
                    (s.keywords && s.keywords.toLowerCase().includes(query))
            )
        );

    return (
        <>
            <div className={containerClasses} onClick={(e) => e.stopPropagation()}>
                <div className="p-[6px] border-b border-border bg-bg-page flex-none">
                    <div className="relative flex items-center">
                        <input
                            type="text"
                            className="w-full pl-[8px] pr-[22px] py-[5px] border border-input-border bg-input-bg text-text-main text-[11px] outline-none focus:border-theme-link shadow-[inset_0_1px_2px_rgba(0,0,0,0.06)] transition-colors"
                            placeholder={t('stickers.search_placeholder')}
                            value={searchQuery}
                            onChange={(e) => handleSearchChange(e.target.value)}
                        />
                        {isSearching && (
                            <button
                                type="button"
                                onClick={() => handleSearchChange('')}
                                aria-label={t('action.clear', 'Clear')}
                                className="absolute right-[5px] bg-transparent border-none text-text-muted hover:text-text-main text-[10px] cursor-pointer p-[2px] leading-none"
                            >
                                ✖
                            </button>
                        )}
                    </div>
                </div>

                <div
                    ref={scrollContainerRef}
                    onScroll={handleScroll}
                    className="flex-1 overflow-y-auto px-[6px] pb-[6px] bg-bg-box custom-scrollbar"
                >
                    {isLoading ? (
                        <StickerPickerSkeleton compact={compact} />
                    ) : (
                        <>
                            {!isSearching && favorites.length > 0 && (
                                <div id="sticker-pack-favorites" className="mb-[8px]">
                                    <div className="sticky top-0 z-10 bg-bg-box/95 backdrop-blur-[1px] pt-[6px] pb-[4px] mb-[4px] border-b border-border flex items-center justify-between">
                                        <span className="text-[10px] text-theme-link font-bold flex items-center gap-[4px]">
                                            <span className="text-[#ff9900]">★</span>
                                            {t('stickers.your_favorites')}
                                        </span>
                                        <span className="text-[9px] text-text-muted">{favorites.length}</span>
                                    </div>
                                    <div className="grid grid-cols-5 gap-[3px]">
                                        {favorites.map((sticker) => (
                                            <button
                                                key={`fav-${sticker.id}`}
                                                type="button"
                                                {...getTriggerProps(sticker)}
                                                className={`group bg-bg-page/40 border border-transparent cursor-pointer hover:border-theme-link hover:bg-nav-hover transition-colors outline-none flex items-center justify-center select-none ${btnHeightClass}`}
                                                onClick={() =>
                                                    onSelect(
                                                        sticker,
                                                        sticker.pack || {
                                                            short_name: sticker.pack_name || sticker.pack_short_name,
                                                        }
                                                    )
                                                }
                                                title={`:${sticker.shortcode}:`}
                                            >
                                                <StickerMedia
                                                    url={sticker.url || sticker.src}
                                                    posterUrl={sticker.poster_url}
                                                    isAnimated={sticker.is_animated}
                                                    isProcessing={sticker.is_processing}
                                                    alt={sticker.shortcode}
                                                    showGifBadge={true}
                                                    className={`${imgSizeClass} w-auto h-auto object-contain pointer-events-none transition-transform duration-150 group-hover:scale-110`}
                                                />
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {packs.map((pack) => {
                                const filteredStickers = isSearching
                                    ? pack.stickers?.filter(
                                          (s) =>
                                              s.shortcode.toLowerCase().includes(query) ||
                                              (s.keywords && s.keywords.toLowerCase().includes(query))
                                      )
                                    : pack.stickers;

                                if (!filteredStickers || filteredStickers.length === 0) return null;

                                return (
                                    <div key={pack.id} id={`sticker-pack-${pack.id}`} className="mb-[8px]">
                                        <div className="sticky top-0 z-10 bg-bg-box/95 backdrop-blur-[1px] pt-[6px] pb-[4px] mb-[4px] border-b border-border flex items-center justify-between gap-[6px]">
                                            <div className="flex items-center gap-[5px] min-w-0">
                                                {pack.cover_url && (
                                                    <img
                                                        src={pack.cover_url}
                                                        alt=""
                                                        className="w-[14px] h-[14px] object-cover border border-border/60 shrink-0"
                                                    />
                                                )}
                                                <span className="text-[10px] text-theme-link font-bold truncate">
                                                    {pack.title}
                                                </span>
                                            </div>
                                            <span className="text-[9px] text-text-muted shrink-0">
                                                {filteredStickers.length}
                                            </span>
                                        </div>
                                        <div className="grid grid-cols-5 gap-[3px]">
                                            {filteredStickers.map((sticker) => (
                                                <button
                                                    key={sticker.id}
                                                    type="button"
                                                    {...getTriggerProps(sticker)}
                                                    className={`group bg-bg-page/40 border border-transparent cursor-pointer hover:border-theme-link hover:bg-nav-hover transition-colors outline-none flex items-center justify-center select-none ${btnHeightClass}`}
                                                    onClick={() => onSelect(sticker, pack)}
                                                    title={`:${sticker.shortcode}:`}
                                                >
                                                    <StickerMedia
                                                        url={sticker.url || sticker.src}
                                                        posterUrl={sticker.poster_url}
                                                        isAnimated={sticker.is_animated}
                                                        isProcessing={sticker.is_processing}
                                                        alt={sticker.shortcode}
                                                        showGifBadge={true}
                                                        className={`${imgSizeClass} w-auto h-auto object-contain pointer-events-none transition-transform duration-150 group-hover:scale-110`}
                                                    />
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}

                            {isSearching && !hasAnySearchResults && (
                                <div className="py-[28px] text-[11px] text-text-muted italic text-center">
                                    {t('common.no_results')}
                                </div>
                            )}
                        </>
                    )}
                </div>

                {!isLoading && !isSearching && (favorites.length > 0 || packs.length > 0) && (
                    <div className="flex-none flex items-center gap-[2px] px-[4px] py-[3px] border-t border-border bg-bg-page overflow-x-auto custom-scrollbar">
                        {favorites.length > 0 && (
                            <button
                                type="button"
                                className={`flex items-center justify-center w-[30px] h-[28px] border transition-colors outline-none flex-shrink-0 cursor-pointer ${
                                    activeTab === 'favorites'
                                        ? 'bg-bg-box border-border border-t-2 border-t-theme-link text-[#ff9900]'
                                        : 'bg-transparent border-transparent hover:bg-nav-hover text-[#ff9900]'
                                }`}
                                onClick={() => scrollToSection('favorites')}
                                title={t('stickers.your_favorites')}
                            >
                                <span className="text-[13px] leading-none">★</span>
                            </button>
                        )}

                        {packs.map((pack) => {
                            const firstSticker = pack.stickers?.[0];
                            const iconUrl =
                                pack.cover_url ||
                                (firstSticker
                                    ? firstSticker.poster_url || firstSticker.url || firstSticker.src
                                    : null);
                            const tabId = `pack-${pack.id}`;
                            const isActive = activeTab === tabId;

                            return (
                                <button
                                    key={`tab-${pack.id}`}
                                    type="button"
                                    className={`flex items-center justify-center w-[30px] h-[28px] border transition-colors outline-none flex-shrink-0 p-[3px] cursor-pointer ${
                                        isActive
                                            ? 'bg-bg-box border-border border-t-2 border-t-theme-link'
                                            : 'bg-transparent border-transparent hover:bg-nav-hover opacity-80 hover:opacity-100'
                                    }`}
                                    onClick={() => scrollToSection(tabId)}
                                    title={pack.title}
                                >
                                    {iconUrl ? (
                                        <StickerMedia
                                            url={iconUrl}
                                            posterUrl={firstSticker?.poster_url}
                                            isAnimated={false}
                                            alt={pack.title}
                                            className="w-[20px] h-[20px] object-contain pointer-events-none"
                                        />
                                    ) : (
                                        <span className="text-[10px] font-bold text-text-muted uppercase">
                                            {pack.title?.substring(0, 2)}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            <StickerHoldPreviewOverlay sticker={previewSticker} />
        </>
    );
}