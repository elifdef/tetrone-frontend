// src/features/admin/components/users/UsersManager.tsx
import { useMemo, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/app/providers/auth-context';
import { usePageTitle } from '@hooks/usePageTitle';
import Button from '@ui/Button';
import Input from '@ui/Input';
import InfiniteScrollList from '@common/InfiniteScrollList';
import { AdminCardsSkeleton } from '@ui/Skeleton';
import { useAdminUsers } from '../../hooks/useAdminUsers';
import AdminStatCards from '../shared/AdminStatCards';
import ChangeRoleModal from '../modals/ChangeRoleModal';
import UserModerationCard from './UserModerationCard';
import type { AdminUserBrief } from '../../types/admin';

export interface UsersManagerProps {
    canBan?: boolean;
}

export function UsersManager({ canBan = true }: UsersManagerProps) {
    const { t } = useTranslation();
    const { user: currentAdmin } = useAuth();
    usePageTitle(t('admin.users.title'));

    const {
        users,
        stats,
        searchInput,
        setSearchInput,
        submitSearch,
        isLoading,
        isLoadingMore,
        hasMore,
        loadMore,
        roleModalUser,
        setRoleModalUser,
        handleWarn,
        handleMute,
        handleBan,
        handleShadowBan,
        reload,
    } = useAdminUsers();

    const statItems = useMemo(() => {
        if (!stats) return [];
        return [
            { label: t('admin.common.total'), value: stats.total, valueClassName: 'text-theme-link' },
            { label: t('admin.dashboard.new_users'), value: stats.today, valueClassName: 'text-theme-success' },
            { label: t('admin.common.ban'), value: stats.banned, valueClassName: 'text-theme-error' },
            { label: t('admin.common.read_only'), value: stats.muted, valueClassName: 'text-[#d39e00]' },
        ];
    }, [stats, t]);

    const handleFormSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        submitSearch();
    };

    return (
        <div className="flex flex-col text-[11px] font-tahoma text-text-main">
            {statItems.length > 0 && (
                <AdminStatCards
                    items={statItems}
                    gridClassName="grid grid-cols-2 md:grid-cols-4 gap-[10px] mb-[15px]"
                />
            )}

            <form
                onSubmit={handleFormSubmit}
                className="flex gap-[10px] items-end mb-[15px] bg-bg-box p-[15px] border border-border font-tahoma"
            >
                <div className="flex-1 min-w-[200px]">
                    <Input
                        label={t('admin.common.search_placeholder')}
                        type="text"
                        placeholder={t('admin.common.search_placeholder')}
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                    />
                </div>
                <Button type="submit" className="h-[28px] px-[15px] mb-[1px]">
                    {t('action.find')}
                </Button>
            </form>

            <InfiniteScrollList
                className="flex flex-col"
                itemsCount={users.length}
                isLoadingInitial={isLoading}
                isLoadingMore={isLoadingMore}
                hasMore={hasMore}
                onLoadMore={loadMore}
                onRetry={reload}
                loadingSkeleton={<AdminCardsSkeleton count={4} />}
                loadMoreSkeleton={<AdminCardsSkeleton count={1} />}
                emptyState={
                    <div className="p-[20px] text-center text-text-muted italic bg-bg-box border border-border">
                        {t('empty.search_results')}
                    </div>
                }
            >
                {users.map((user) => (
                    <UserModerationCard
                        key={user.username}
                        user={user}
                        canBan={canBan}
                        onWarn={handleWarn}
                        onMute={handleMute}
                        onBan={handleBan}
                        onShadowBan={handleShadowBan}
                        onChangeRoleClick={setRoleModalUser}
                    />
                ))}
            </InfiniteScrollList>

            <ChangeRoleModal
                isOpen={Boolean(roleModalUser)}
                onClose={() => setRoleModalUser(null)}
                targetUser={roleModalUser}
                currentUser={currentAdmin as AdminUserBrief | null}
                onSuccess={reload}
            />
        </div>
    );
}

export default UsersManager;