import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import StickerService from '@features/stickers/service/sticker.service';
import { usePageTitle } from '@hooks/usePageTitle';
import StickerPackModal from '@features/stickers/components/modals/StickerPackModal';
import StickerSearchBar, { type CatalogSortOption } from '@features/stickers/components/StickerSearchBar';
import CatalogTab from '@features/stickers/components/CatalogTab';
import MyPacksTab from '@features/stickers/components/MyPacksTab';
import Tabs, { type TabItem } from '@ui/Tabs';
import type { StickerPackItem } from '@/types/sticker';

type StickerShopTab = 'catalog' | 'my';

export default function StickerShopPage() {
    const { t } = useTranslation();
    usePageTitle(t('stickers.shop_title'));

    const [searchParams, setSearchParams] = useSearchParams();
    const rawTab = searchParams.get('tab');
    const currentTab: StickerShopTab = rawTab === 'my' ? 'my' : 'catalog';
    const [selectedPack, setSelectedPack] = useState<StickerPackItem | null>(null);

    const currentSearchQuery = searchParams.get('filter[search]') ?? '';
    const currentSort =
        (searchParams.get('sort') as CatalogSortOption | null) ?? '-installed_by_users_count';

    const {
        data: catalogData,
        isLoading: isLoadingCatalog,
        isFetchingNextPage,
        fetchNextPage,
        hasNextPage,
        refetch: refetchCatalog,
    } = useInfiniteQuery({
        queryKey: ['sticker-catalog', currentSearchQuery, currentSort],
        queryFn: async ({ pageParam = 1 }) => {
            const params = new URLSearchParams();
            params.set('page', String(pageParam));
            params.set('sort', currentSort);
            if (currentSearchQuery) {
                params.set('filter[search]', currentSearchQuery);
            }
            return StickerService.getCatalog(params.toString());
        },
        getNextPageParam: (lastPage) => {
            const meta = lastPage?.meta;
            return meta && meta.current_page < meta.last_page
                ? meta.current_page + 1
                : undefined;
        },
        initialPageParam: 1,
        enabled: currentTab === 'catalog',
    });

    const catalogPacks = catalogData?.pages.flatMap((page) => page.packs ?? []) ?? [];
    const totalCatalogPacks = catalogData?.pages[0]?.meta?.total;

    const {
        data: myPacksData,
        isLoading: isLoadingMy,
        refetch: refetchMyPacks,
    } = useQuery({
        queryKey: ['my-sticker-packs'],
        queryFn: async () => StickerService.getMyPacks(),
        enabled: currentTab === 'my',
    });

    const myPacks = myPacksData?.packs ?? [];

    const handleTabChange = (tabId: StickerShopTab) => {
        const next = new URLSearchParams(searchParams);
        next.set('tab', tabId);
        next.delete('page');
        setSearchParams(next);
    };

    const handleSearch = (newQuery: string) => {
        const next = new URLSearchParams(searchParams);
        if (newQuery) {
            next.set('filter[search]', newQuery);
        } else {
            next.delete('filter[search]');
        }
        next.delete('page');
        setSearchParams(next);
    };

    const handleSortChange = (newSort: CatalogSortOption) => {
        const next = new URLSearchParams(searchParams);
        next.set('sort', newSort);
        next.delete('page');
        setSearchParams(next);
    };

    const handleRefreshAll = () => {
        void refetchMyPacks();
        void refetchCatalog();
    };

    const tabList: TabItem<StickerShopTab>[] = [
        { id: 'catalog', label: t('stickers.tab_catalog') },
        { id: 'my', label: t('stickers.tab_my') },
    ];

    return (
        <div className="w-full max-w-[820px] mx-auto box-border p-[20px] bg-bg-page border border-border text-[11px] text-text-main max-md:p-[10px]">
            <div className="bg-theme-header-bg text-theme-link text-[11px] font-bold p-[8px_10px] -mt-[20px] -mx-[20px] mb-[15px] border-b border-border flex justify-between items-center max-md:-mt-[10px] max-md:-mx-[10px]">
                <span>{t('stickers.shop_title')}</span>
                {currentTab === 'catalog' && typeof totalCatalogPacks === 'number' && (
                    <span className="text-[10px] font-normal text-text-muted">
                        {t('stickers.total_packs', { count: totalCatalogPacks })}
                    </span>
                )}
            </div>

            <Tabs
                tabs={tabList}
                activeTab={currentTab}
                onChange={handleTabChange}
            />

            <div className="bg-bg-box p-[15px] border border-border shadow-[inset_1px_1px_2px_rgba(0,0,0,0.05)] min-h-[400px] max-md:p-[10px]">
                {currentTab === 'catalog' && (
                    <>
                        <StickerSearchBar
                            initialValue={currentSearchQuery}
                            sortValue={currentSort}
                            onSearch={handleSearch}
                            onSortChange={handleSortChange}
                        />
                        <CatalogTab
                            packs={catalogPacks}
                            isLoading={isLoadingCatalog}
                            isFetchingNextPage={isFetchingNextPage}
                            hasMore={Boolean(hasNextPage)}
                            onLoadMore={() => {
                                void fetchNextPage();
                            }}
                            onSelectPack={setSelectedPack}
                        />
                    </>
                )}

                {currentTab === 'my' && (
                    <MyPacksTab
                        packs={myPacks}
                        isLoading={isLoadingMy}
                        onRefresh={handleRefreshAll}
                    />
                )}
            </div>

            <StickerPackModal
                isOpen={selectedPack !== null}
                pack={selectedPack}
                onClose={() => setSelectedPack(null)}
                onRefresh={handleRefreshAll}
            />
        </div>
    );
}