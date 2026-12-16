import { useMemo, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { userRole } from '@/config';
import Button from '@ui/Button';
import Input from '@ui/Input';
import CustomSelect from '@ui/CustomSelect';
import DateInput from '@ui/DateInput';
import InfiniteScrollList from '@common/InfiniteScrollList';
import PostItem from '@features/post/components/PostItem';
import EditPostModal from '@features/post/components/modals/EditPostModal';
import { VerifiedIcon, CloseIcon, EditIcon, DeleteIcon } from '@ui/Icons';
import { useAdminPosts } from '../hooks/useAdminPosts';
import AdminStatCards from './shared/AdminStatCards';
import type { AdminUserBrief, PostCheckFilter } from '../types/admin';

export interface PostsManagerProps {
    currentUser: AdminUserBrief | null;
}

export function PostsManager({ currentUser }: PostsManagerProps) {
    const { t } = useTranslation();
    const {
        posts,
        stats,
        targetUserInput,
        setTargetUserInput,
        isCheckedFilter,
        setIsCheckedFilter,
        dateFrom,
        setDateFrom,
        dateTo,
        setDateTo,
        editingPostId,
        setEditingPostId,
        isLoading,
        isLoadingMore,
        hasMore,
        submitSearch,
        loadMore,
        handleDelete,
        handleToggleCheck,
        retry,
    } = useAdminPosts();

    const isAdmin = Number(currentUser?.role ?? 0) >= userRole.Admin;

    const statItems = useMemo(() => {
        if (!stats) return [];
        return [
            { label: t('admin.posts.total_posts'), value: stats.total, valueClassName: 'text-theme-link' },
            { label: t('admin.posts.today_posts'), value: stats.today, valueClassName: 'text-theme-success' },
            { label: t('admin.posts.unchecked'), value: stats.unchecked, valueClassName: 'text-theme-error' },
            { label: t('common.reposts'), value: stats.reposts, valueClassName: 'text-[#d39e00]' },
        ];
    }, [stats, t]);

    const checkOptions = useMemo(
        () => [
            { value: 'false' as const, label: t('admin.posts.filter_unchecked') },
            { value: 'all' as const, label: t('admin.posts.filter_all') },
            { value: 'true' as const, label: t('admin.posts.filter_checked') },
        ],
        [t]
    );

    const handleSearchSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        submitSearch();
    };

    const editingPost = posts.find((p) => p.id === editingPostId) ?? null;

    return (
        <div className="flex flex-col font-tahoma text-[11px] text-text-main">
            {statItems.length > 0 && (
                <AdminStatCards
                    items={statItems}
                    gridClassName="grid grid-cols-2 md:grid-cols-4 gap-[10px] mb-[15px]"
                />
            )}

            <form
                onSubmit={handleSearchSubmit}
                className="flex gap-[10px] items-end mb-[15px] bg-bg-box p-[15px] border border-border flex-wrap"
            >
                <div className="flex-1 min-w-[150px]">
                    <Input
                        label={t('admin.posts.filter_label')}
                        type="text"
                        placeholder={t('admin.posts.filter_placeholder')}
                        value={targetUserInput}
                        onChange={(e) => setTargetUserInput(e.target.value)}
                    />
                </div>
                <div className="w-[120px]">
                    <DateInput
                        label={t('common.date_from')}
                        value={dateFrom}
                        onChange={(e) => setDateFrom(e.target.value)}
                    />
                </div>
                <div className="w-[120px]">
                    <DateInput
                        label={t('common.date_to')}
                        value={dateTo}
                        onChange={(e) => setDateTo(e.target.value)}
                    />
                </div>
                <div className="w-[140px]">
                    <label className="block text-text-muted text-[10px] uppercase font-bold mb-[2px]">
                        {t('admin.posts.checked_status')}
                    </label>
                    <CustomSelect<PostCheckFilter>
                        options={checkOptions}
                        value={isCheckedFilter}
                        onChange={setIsCheckedFilter}
                    />
                </div>
                <Button type="submit" className="h-[28px] px-[15px] mb-[1px]">
                    {t('action.find')}
                </Button>
            </form>

            <InfiniteScrollList
                className="flex flex-col gap-[15px]"
                itemsCount={posts.length}
                isLoadingInitial={isLoading}
                isLoadingMore={isLoadingMore}
                hasMore={hasMore}
                onLoadMore={loadMore}
                error={false}
                onRetry={retry}
                emptyState={
                    <div className="p-[20px] text-center text-text-muted italic bg-bg-box border border-border flex flex-col gap-[5px]">
                        <h3 className="m-0 font-bold text-text-main">{t('empty.posts')}</h3>
                        <p className="m-0">{t('admin.posts.not_found_desc')}</p>
                    </div>
                }
            >
                {posts.map((post) => (
                    <div key={post.id} className="bg-bg-box border border-border p-[12px] flex flex-col">
                        <div className="flex justify-between items-center bg-bg-page border border-border p-[6px_10px] mb-[10px]">
                            <div className="flex items-center gap-[10px]">
                                <span className="font-bold text-text-muted">ID: {post.id}</span>
                                {post.is_checked ? (
                                    <span className="text-theme-success font-bold flex items-center gap-[4px]">
                                        <VerifiedIcon
                                            width={12}
                                            height={12}
                                            className="fill-current"
                                        />{' '}
                                        {t('admin.posts.checked')}
                                    </span>
                                ) : (
                                    <span className="text-[#d39e00] font-bold">
                                        {t('admin.posts.unchecked')}
                                    </span>
                                )}
                            </div>
                            <div className="flex gap-[6px]">
                                {isAdmin && (
                                    <button
                                        type="button"
                                        className={`cursor-pointer px-[8px] py-[2px] text-[10px] font-bold rounded-[2px] transition-colors border outline-none ${
                                            post.is_checked
                                                ? 'border-border text-text-muted hover:border-theme-error hover:text-theme-error bg-transparent'
                                                : 'border-theme-success text-theme-success bg-[rgba(75,179,75,0.1)] hover:bg-theme-success hover:text-white'
                                        }`}
                                        onClick={() => handleToggleCheck(post.id)}
                                        title={
                                            post.is_checked
                                                ? t('admin.posts.mark_unchecked')
                                                : t('admin.posts.mark_checked')
                                        }
                                    >
                                        {post.is_checked ? (
                                            <CloseIcon width={14} height={14} />
                                        ) : (
                                            <VerifiedIcon
                                                width={14}
                                                height={14}
                                                className="fill-current"
                                            />
                                        )}
                                    </button>
                                )}
                                {isAdmin && (
                                    <button
                                        type="button"
                                        className="cursor-pointer p-[6px] rounded-[2px] transition-colors flex items-center justify-center border border-border text-text-muted hover:border-theme-link hover:text-theme-link bg-transparent outline-none"
                                        onClick={() => setEditingPostId(post.id)}
                                        title={t('action.edit')}
                                    >
                                        <EditIcon width={14} height={14} />
                                    </button>
                                )}
                                <button
                                    type="button"
                                    className="cursor-pointer p-[6px] rounded-[2px] transition-colors flex items-center justify-center border border-border text-text-muted hover:border-theme-error hover:text-theme-error bg-transparent outline-none"
                                    onClick={() => handleDelete(post.id)}
                                    title={t('action.delete')}
                                >
                                    <DeleteIcon width={14} height={14} />
                                </button>
                            </div>
                        </div>

                        <div className="opacity-95 admin-readonly-post">
                            <PostItem
                                post={post}
                                readonly={true}
                                currentUsername={currentUser?.username}
                                isAdmin={isAdmin}
                                onEdit={() => setEditingPostId(post.id)}
                                onDelete={handleDelete}
                            />
                        </div>
                    </div>
                ))}
            </InfiniteScrollList>

            {editingPost && (
                <EditPostModal
                    isOpen={Boolean(editingPostId)}
                    post={editingPost}
                    onClose={() => setEditingPostId(null)}
                    onSaveSuccess={() => {
                        setEditingPostId(null);
                        retry();
                    }}
                />
            )}
        </div>
    );
}

export default PostsManager;