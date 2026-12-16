import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import CreateStickerPackModal from './modals/CreateStickerPackModal';
import StickerPackModal from './modals/StickerPackModal';
import PackCard from './PackCard';
import { StickerPacksGridSkeleton } from '@ui/Skeleton';
import type { StickerPackItem } from '@/types/sticker';

export interface MyPacksTabProps {
    packs: StickerPackItem[];
    isLoading?: boolean;
    onRefresh: () => void;
}

type MyPacksFilter = 'all' | 'owned' | 'installed';

export default function MyPacksTab({
    packs,
    isLoading = false,
    onRefresh,
}: MyPacksTabProps) {
    const { t } = useTranslation();
    const [filter, setFilter] = useState<MyPacksFilter>('all');
    const [isCreating, setIsCreating] = useState<boolean>(false);
    const [editingPackId, setEditingPackId] = useState<number | null>(null);
    const [viewingPackId, setViewingPackId] = useState<number | null>(null);

    const editingPack = useMemo(
        () => packs.find((p) => p.id === editingPackId) ?? null,
        [packs, editingPackId]
    );
    const viewingPack = useMemo(
        () => packs.find((p) => p.id === viewingPackId) ?? null,
        [packs, viewingPackId]
    );

    const ownedCount = useMemo(() => packs.filter((p) => p.is_owner).length, [packs]);
    const installedCount = useMemo(() => packs.filter((p) => !p.is_owner).length, [packs]);

    const filteredPacks = useMemo(() => {
        if (filter === 'owned') return packs.filter((p) => p.is_owner);
        if (filter === 'installed') return packs.filter((p) => !p.is_owner);
        return packs;
    }, [packs, filter]);

    const handlePackClick = (pack: StickerPackItem) => {
        if (pack.is_owner) {
            setEditingPackId(pack.id);
        } else {
            setViewingPackId(pack.id);
        }
    };

    const filterPillClass = (active: boolean) =>
        `px-[8px] py-[3px] text-[10px] font-bold border cursor-pointer transition-colors ${
            active
                ? 'bg-theme-brand border-theme-brand text-white'
                : 'bg-bg-page border-border text-text-main hover:border-theme-link hover:text-theme-link'
        }`;

    return (
        <div className="flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-[8px] mb-[12px] pb-[8px] border-b border-border">
                <div className="flex items-center gap-[5px] flex-wrap">
                    <button
                        type="button"
                        className={filterPillClass(filter === 'all')}
                        onClick={() => setFilter('all')}
                    >
                        {t('stickers.filter_all')} ({packs.length})
                    </button>
                    <button
                        type="button"
                        className={filterPillClass(filter === 'owned')}
                        onClick={() => setFilter('owned')}
                    >
                        {t('stickers.filter_owned')} ({ownedCount})
                    </button>
                    <button
                        type="button"
                        className={filterPillClass(filter === 'installed')}
                        onClick={() => setFilter('installed')}
                    >
                        {t('stickers.filter_installed')} ({installedCount})
                    </button>
                </div>

                <button
                    type="button"
                    onClick={() => setIsCreating(true)}
                    className="px-[10px] py-[4px] text-[11px] font-bold bg-[var(--theme-btn-primary-bg)] border border-[var(--theme-btn-primary-border)] text-[var(--theme-btn-primary-text)] hover:bg-[var(--theme-btn-primary-hover-bg)] cursor-pointer"
                >
                    + {t('stickers.create_new_pack')}
                </button>
            </div>

            {isLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[10px]">
                    <StickerPacksGridSkeleton count={6} />
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[10px]">
                    <button
                        type="button"
                        onClick={() => setIsCreating(true)}
                        className="flex flex-col items-center justify-center min-h-[132px] p-[12px] bg-bg-page/60 border border-dashed border-theme-link/60 hover:border-theme-link hover:bg-nav-hover cursor-pointer transition-colors group text-center"
                    >
                        <span className="w-[32px] h-[32px] border border-theme-link/40 bg-bg-box flex items-center justify-center text-[20px] font-bold text-theme-link mb-[6px] group-hover:scale-105 transition-transform">
                            +
                        </span>
                        <span className="text-[11px] font-bold text-theme-link group-hover:underline">
                            {t('stickers.create_new_pack')}
                        </span>
                        <span className="text-[10px] text-text-muted mt-[2px]">
                            {t('stickers.create_pack_desc')}
                        </span>
                    </button>

                    {filteredPacks.map((pack) => (
                        <PackCard
                            key={pack.id}
                            pack={pack}
                            onClick={handlePackClick}
                            actionLabel={
                                pack.is_owner ? t('action.edit') : t('stickers.view_pack')
                            }
                            onActionClick={(targetPack) => handlePackClick(targetPack)}
                        />
                    ))}
                </div>
            )}

            <CreateStickerPackModal
                isOpen={isCreating}
                onClose={() => setIsCreating(false)}
                onRefresh={onRefresh}
            />

            <CreateStickerPackModal
                isOpen={editingPackId !== null}
                existingPack={editingPack}
                onClose={() => setEditingPackId(null)}
                onRefresh={onRefresh}
            />

            <StickerPackModal
                isOpen={viewingPackId !== null}
                pack={viewingPack}
                onClose={() => setViewingPackId(null)}
                onRefresh={onRefresh}
            />
        </div>
    );
}