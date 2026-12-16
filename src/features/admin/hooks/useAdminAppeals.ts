import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useModal } from '@/app/providers/modal-context';
import { notifyError, notifySuccess } from '@common/Notify';
import AdminService from '../services/admin.service';
import type {
    AdminAppealItem,
    AdminAppealsFilters,
    AppealActionType,
    ModerationStatusStats,
} from '../types/admin';

const EMPTY_STATS: ModerationStatusStats = {
    total: 0,
    pending: 0,
    resolved: 0,
    rejected: 0,
};

export function useAdminAppeals() {
    const { t } = useTranslation();
    const { openPrompt } = useModal();
    const [searchParams, setSearchParams] = useSearchParams();

    const [filters, setFilters] = useState<AdminAppealsFilters>(() => ({
        status: searchParams.get('status') || 'pending',
        date: searchParams.get('date') || 'all',
        search: searchParams.get('search') || '',
    }));
    const [searchInput, setSearchInput] = useState(filters.search);
    const [appeals, setAppeals] = useState<AdminAppealItem[]>([]);
    const [stats, setStats] = useState<ModerationStatusStats>(EMPTY_STATS);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const params = new URLSearchParams(searchParams);
        if (filters.search) params.set('search', filters.search);
        else params.delete('search');

        if (filters.status && filters.status !== 'all') params.set('status', filters.status);
        else params.delete('status');

        if (filters.date && filters.date !== 'all') params.set('date', filters.date);
        else params.delete('date');

        if (params.toString() !== searchParams.toString()) {
            setSearchParams(params, { replace: true });
        }
    }, [filters, searchParams, setSearchParams]);

    useEffect(() => {
        const timer = setTimeout(() => {
            setFilters((prev) => (prev.search === searchInput ? prev : { ...prev, search: searchInput }));
        }, 600);
        return () => clearTimeout(timer);
    }, [searchInput]);

    const fetchAppeals = useCallback(
        (currentFilters: AdminAppealsFilters) => {
            setLoading(true);
            AdminService.getAppeals(currentFilters)
                .onSuccess((res) => {
                    setStats(res.stats || EMPTY_STATS);
                    setAppeals(res.appeals || []);
                })
                .onError((err) => {
                    notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`));
                })
                .onFinally(() => {
                    setLoading(false);
                });
        },
        [t]
    );

    useEffect(() => {
        fetchAppeals(filters);
    }, [filters, fetchAppeals]);

    const updateFilter = useCallback(<K extends keyof AdminAppealsFilters>(key: K, value: AdminAppealsFilters[K]) => {
        setFilters((prev) => ({ ...prev, [key]: value }));
    }, []);

    const handleAction = useCallback(
        async (appealId: number | string, actionType: AppealActionType) => {
            const title =
                actionType === 'resolve'
                    ? t('admin.appeals.btn_approve')
                    : t('admin.appeals.btn_reject');

            const responseText = await openPrompt(
                t('admin.common.prompt_placeholder'),
                title,
                t('admin.common.prompt_placeholder'),
                false
            );
            if (responseText === null) return;

            const trimmedResponse = responseText.trim();
            if (!trimmedResponse) {
                notifyError(t('errors.required'));
                return;
            }

            AdminService.handleAppeal(appealId, actionType, trimmedResponse)
                .onSuccess((res) => {
                    notifySuccess(t(`code.${res.code}`));
                    fetchAppeals(filters);
                })
                .onError((err) => {
                    notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`));
                });
        },
        [filters, fetchAppeals, openPrompt, t]
    );

    return {
        filters,
        searchInput,
        setSearchInput,
        appeals,
        stats,
        loading,
        updateFilter,
        handleAction,
    };
}