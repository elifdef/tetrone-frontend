import { useTranslation } from 'react-i18next';
import InfiniteScrollList from '@common/InfiniteScrollList';
import PackCard from './PackCard';
import { StickerPacksGridSkeleton } from '@ui/Skeleton';
import type { StickerPackItem } from '@/types/sticker';

export interface CatalogTabProps {
    packs: StickerPackItem[];
    isLoading: boolean;
    isFetchingNextPage?: boolean;
    hasMore: boolean;
    onLoadMore: () => void;
    onSelectPack: (pack: StickerPackItem) => void;
}

export default function CatalogTab({
    packs,
    isLoading,
    isFetchingNextPage = false,
    hasMore,
    onLoadMore,
    onSelectPack,
}: CatalogTabProps) {
    const { t } = useTranslation();

    if (!isLoading && packs.length === 0) {
        return (
            <div className="py-[40px] px-[15px] text-center border border-dashed border-border bg-bg-page">
                <div className="text-[12px] font-bold text-text-main mb-[4px]">
                    {t('empty.packs')}
                </div>
                <div className="text-[11px] text-text-muted">
                    {t('stickers.catalog_empty_hint')}
                </div>
            </div>
        );
    }

    return (
        <InfiniteScrollList
            itemsCount={packs.length}
            isLoadingInitial={isLoading && packs.length === 0}
            isLoadingMore={isFetchingNextPage}
            hasMore={hasMore}
            onLoadMore={onLoadMore}
            loadingSkeleton={<StickerPacksGridSkeleton count={6} />}
            loadMoreSkeleton={<StickerPacksGridSkeleton count={3} />}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[10px]"
        >
            {packs.map((pack) => (
                <PackCard key={pack.id} pack={pack} onClick={onSelectPack} />
            ))}
        </InfiniteScrollList>
    );
}