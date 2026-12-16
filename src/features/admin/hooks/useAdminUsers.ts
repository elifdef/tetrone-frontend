import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useModal } from '@/app/providers/modal-context';
import { notifyError, notifySuccess } from '@common/Notify';
import AdminService from '../services/admin.service';
import type { AdminUserRecord, AdminUserStats } from '../types/admin';

export function useAdminUsers() {
    const { t } = useTranslation();
    const { openPrompt } = useModal();

    const [users, setUsers] = useState<AdminUserRecord[]>([]);
    const [stats, setStats] = useState<AdminUserStats | null>(null);
    const [searchInput, setSearchInput] = useState('');
    const [appliedSearch, setAppliedSearch] = useState('');
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [roleModalUser, setRoleModalUser] = useState<AdminUserRecord | null>(null);

    const refreshStats = useCallback((query: string) => {
        AdminService.getUserStats(query)
            .onSuccess((res) => setStats(res.stats))
            .onError(() => setStats(null));
    }, []);

    const fetchUsers = useCallback(
        (query: string, pageNum: number, append: boolean) => {
            if (append) setIsLoadingMore(true);
            else setIsLoading(true);

            if (!append) {
                refreshStats(query);
            }

            AdminService.getUsers(query, pageNum)
                .onSuccess((res) => {
                    const items = res.data || [];
                    const meta = res.meta;
                    setUsers((prev) => {
                        if (!append) return items;
                        const existing = new Set(prev.map((u) => u.id));
                        return [...prev, ...items.filter((u) => !existing.has(u.id))];
                    });
                    setHasMore(meta ? meta.current_page < meta.last_page : false);
                })
                .onError((err) => {
                    notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`));
                })
                .onFinally(() => {
                    if (append) setIsLoadingMore(false);
                    else setIsLoading(false);
                });
        },
        [refreshStats, t]
    );

    useEffect(() => {
        setPage(1);
        fetchUsers(appliedSearch, 1, false);
    }, [appliedSearch, fetchUsers]);

    const submitSearch = useCallback(() => {
        setAppliedSearch(searchInput.trim());
    }, [searchInput]);

    const loadMore = useCallback(() => {
        if (isLoadingMore || !hasMore) return;
        const nextPage = page + 1;
        setPage(nextPage);
        fetchUsers(appliedSearch, nextPage, true);
    }, [appliedSearch, fetchUsers, hasMore, isLoadingMore, page]);

    const handleWarn = useCallback(
        async (username: string) => {
            const reason = await openPrompt(
                t('admin.actions.reason_prompt'),
                t('admin.common.issue_warning'),
                t('admin.common.prompt_placeholder'),
                false,
                t('admin.common.issue_warning'),
                t('action.cancel')
            );
            if (reason === null) return;

            const trimmed = reason.trim();
            if (!trimmed) return;

            AdminService.issueWarning(username, trimmed)
                .onSuccess((res) => {
                    notifySuccess(t(`code.${res.code}`));
                    fetchUsers(appliedSearch, 1, false);
                })
                .onError((err) => notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`)));
        },
        [appliedSearch, fetchUsers, openPrompt, t]
    );

    const handleMute = useCallback(
        async (username: string, currentStatus: boolean) => {
            const title = currentStatus ? t('admin.common.unmute') : t('admin.common.read_only');
            const reason = await openPrompt(
                t('admin.actions.reason_prompt'),
                title,
                t('admin.common.prompt_placeholder'),
                false,
                title,
                t('action.cancel')
            );
            if (reason === null) return;

            AdminService.toggleMute(username, reason.trim())
                .onSuccess((res) => {
                    setUsers((prev) =>
                        prev.map((u) =>
                            u.username === username ? { ...u, is_muted: !currentStatus } : u
                        )
                    );
                    notifySuccess(t(`code.${res.code}`));
                    refreshStats(appliedSearch);
                })
                .onError((err) => notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`)));
        },
        [appliedSearch, openPrompt, refreshStats, t]
    );

    const handleBan = useCallback(
        async (username: string, currentStatus: boolean) => {
            const title = currentStatus ? t('admin.common.unban') : t('admin.common.ban');
            const reason = await openPrompt(
                t('admin.actions.reason_prompt'),
                title,
                t('admin.common.prompt_placeholder'),
                false,
                title,
                t('action.cancel')
            );
            if (reason === null) return;

            AdminService.toggleBan(username, reason.trim())
                .onSuccess(() => {
                    setUsers((prev) =>
                        prev.map((u) =>
                            u.username === username ? { ...u, is_banned: !currentStatus } : u
                        )
                    );
                    notifySuccess(t('common.success'));
                    refreshStats(appliedSearch);
                })
                .onError((err) => notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`)));
        },
        [appliedSearch, openPrompt, refreshStats, t]
    );

    const handleShadowBan = useCallback(
        async (username: string, currentStatus: boolean) => {
            const title = currentStatus
                ? t('admin.common.unshadow_ban', 'Зняти тіньовий бан')
                : t('admin.common.shadow_ban', 'Тіньовий бан');
            const reason = await openPrompt(
                t('admin.actions.reason_prompt'),
                title,
                t('admin.common.prompt_placeholder'),
                false,
                title,
                t('action.cancel')
            );
            if (reason === null) return;

            AdminService.toggleShadowBan(username, reason.trim())
                .onSuccess((res) => {
                    setUsers((prev) =>
                        prev.map((u) =>
                            u.username === username
                                ? { ...u, is_shadow_banned: !currentStatus }
                                : u
                        )
                    );
                    notifySuccess(t(`code.${res.code}`));
                    refreshStats(appliedSearch);
                })
                .onError((err) => notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`)));
        },
        [appliedSearch, openPrompt, refreshStats, t]
    );

    return {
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
        reload: () => fetchUsers(appliedSearch, 1, false),
    };
}