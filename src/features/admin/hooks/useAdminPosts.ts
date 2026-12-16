import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useModal } from '@/app/providers/modal-context';
import { notifyError, notifySuccess } from '@common/Notify';
import PostService from '@features/post/services/post.service';
import type { PostEntity } from '@features/post/types/post';
import AdminService from '../services/admin.service';
import type { AdminPostStats, PostCheckFilter } from '../types/admin';

export function useAdminPosts() {
    const { t } = useTranslation();
    const { openPrompt } = useModal();
    const [searchParams, setSearchParams] = useSearchParams();

    const initialSearch = searchParams.get('search') || '';

    const [posts, setPosts] = useState<PostEntity[]>([]);
    const [stats, setStats] = useState<AdminPostStats | null>(null);
    const [targetUserInput, setTargetUserInput] = useState(initialSearch);
    const [appliedUser, setAppliedUser] = useState(initialSearch);
    const [isCheckedFilter, setIsCheckedFilter] = useState<PostCheckFilter>(
        initialSearch ? 'all' : 'false'
    );
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [editingPostId, setEditingPostId] = useState<number | string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(true);

    useEffect(() => {
        const params = new URLSearchParams(searchParams);
        if (appliedUser) params.set('search', appliedUser);
        else params.delete('search');

        if (params.toString() !== searchParams.toString()) {
            setSearchParams(params, { replace: true });
        }
    }, [appliedUser, searchParams, setSearchParams]);

    const fetchPostsAndStats = useCallback(
        (
            username: string,
            pageNum: number,
            append: boolean,
            isChecked: PostCheckFilter,
            dFrom: string,
            dTo: string
        ) => {
            if (append) setIsLoadingMore(true);
            else setIsLoading(true);

            if (!append) {
                AdminService.getPostStats(username, dFrom, dTo)
                    .onSuccess((res) => setStats(res.stats))
                    .onError(() => setStats(null));
            }

            AdminService.getUserPosts(username, pageNum, isChecked, dFrom, dTo)
                .onSuccess((res) => {
                    const items = res.posts || [];
                    const meta = res.meta;

                    setPosts((prev) => {
                        if (!append) return items;
                        const existingIds = new Set(prev.map((p) => p.id));
                        return [...prev, ...items.filter((p) => !existingIds.has(p.id))];
                    });
                    setHasMore(meta ? meta.current_page < meta.last_page : false);
                })
                .onError((err) => notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`)))
                .onFinally(() => {
                    if (append) setIsLoadingMore(false);
                    else setIsLoading(false);
                });
        },
        [t]
    );

    useEffect(() => {
        setPage(1);
        fetchPostsAndStats(appliedUser, 1, false, isCheckedFilter, dateFrom, dateTo);
    }, [appliedUser, isCheckedFilter, dateFrom, dateTo, fetchPostsAndStats]);

    const submitSearch = useCallback(() => {
        setAppliedUser(targetUserInput.trim());
    }, [targetUserInput]);

    const loadMore = useCallback(() => {
        if (isLoadingMore || !hasMore) return;
        const nextPage = page + 1;
        setPage(nextPage);
        fetchPostsAndStats(appliedUser, nextPage, true, isCheckedFilter, dateFrom, dateTo);
    }, [appliedUser, dateFrom, dateTo, fetchPostsAndStats, hasMore, isCheckedFilter, isLoadingMore, page]);

    const handleDelete = useCallback(
        async (postId: number | string) => {
            const reason = await openPrompt(
                t('admin.posts.delete_reason'),
                t('action.delete'),
                t('admin.common.prompt_placeholder'),
                false,
                t('action.delete'),
                t('action.cancel')
            );
            if (reason === null) return;

            PostService.delete(postId, { reason: reason.trim() })
                .onSuccess((res) => {
                    setPosts((prev) => prev.filter((post) => post.id !== postId));
                    notifySuccess(t(`code.${res.code || 'POST_DELETED'}`));
                    AdminService.getPostStats(appliedUser, dateFrom, dateTo).onSuccess((statRes) =>
                        setStats(statRes.stats)
                    );
                })
                .onError((err) => notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`)));
        },
        [appliedUser, dateFrom, dateTo, openPrompt, t]
    );

    const handleToggleCheck = useCallback(
        (postId: number | string) => {
            AdminService.togglePostCheck(postId)
                .onSuccess((res) => {
                    const newStatus = res.is_checked;
                    if (
                        (isCheckedFilter === 'true' && !newStatus) ||
                        (isCheckedFilter === 'false' && newStatus)
                    ) {
                        setPosts((prev) => prev.filter((post) => post.id !== postId));
                    } else {
                        setPosts((prev) =>
                            prev.map((post) =>
                                post.id === postId ? { ...post, is_checked: newStatus } : post
                            )
                        );
                    }

                    notifySuccess(t('common.success'));
                    AdminService.getPostStats(appliedUser, dateFrom, dateTo).onSuccess((statRes) =>
                        setStats(statRes.stats)
                    );
                })
                .onError((err) => notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`)));
        },
        [appliedUser, dateFrom, dateTo, isCheckedFilter, t]
    );

    const retry = useCallback(() => {
        fetchPostsAndStats(appliedUser, page, false, isCheckedFilter, dateFrom, dateTo);
    }, [appliedUser, dateFrom, dateTo, fetchPostsAndStats, isCheckedFilter, page]);

    return {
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
    };
}