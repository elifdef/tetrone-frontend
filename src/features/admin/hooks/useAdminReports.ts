import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useModal } from '@/app/providers/modal-context';
import { notifyError, notifySuccess } from '@common/Notify';
import AdminService from '../services/admin.service';
import type {
    AdminReportItem,
    AdminReportsFilters,
    ModerationStatusStats,
    ReportActionType,
} from '../types/admin';

const EMPTY_STATS: ModerationStatusStats = {
    total: 0,
    pending: 0,
    resolved: 0,
    rejected: 0,
};

export function useAdminReports() {
    const { t } = useTranslation();
    const { openPrompt } = useModal();
    const [searchParams, setSearchParams] = useSearchParams();

    const [filters, setFilters] = useState<AdminReportsFilters>(() => ({
        status: searchParams.get('status') || 'pending',
        date: searchParams.get('date') || 'all',
        reason: searchParams.get('reason') || 'all',
        type: searchParams.get('type') || 'all',
        search: searchParams.get('search') || '',
    }));
    const [searchInput, setSearchInput] = useState(filters.search);
    const [reports, setReports] = useState<AdminReportItem[]>([]);
    const [stats, setStats] = useState<ModerationStatusStats>(EMPTY_STATS);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const params = new URLSearchParams();
        const currentTab = searchParams.get('tab');
        if (currentTab) params.set('tab', currentTab);

        if (filters.search) params.set('search', filters.search);
        if (filters.status && filters.status !== 'all') params.set('status', filters.status);
        if (filters.date && filters.date !== 'all') params.set('date', filters.date);
        if (filters.type && filters.type !== 'all') params.set('type', filters.type);
        if (filters.reason && filters.reason !== 'all') params.set('reason', filters.reason);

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

    const fetchReports = useCallback(
        (currentFilters: AdminReportsFilters) => {
            setLoading(true);
            AdminService.getReports(currentFilters)
                .onSuccess((res) => {
                    setStats(res.stats || EMPTY_STATS);
                    setReports(res.reports || []);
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
        fetchReports(filters);
    }, [filters, fetchReports]);

    const updateFilter = useCallback(<K extends keyof AdminReportsFilters>(key: K, value: AdminReportsFilters[K]) => {
        setFilters((prev) => ({ ...prev, [key]: value }));
    }, []);

    const handleAction = useCallback(
        async (reportId: number | string, actionType: ReportActionType) => {
            const title =
                actionType === 'revert'
                    ? t('admin.reports.prompt_revert')
                    : actionType === 'resolve'
                      ? t('admin.reports.btn_resolve')
                      : t('admin.reports.btn_reject');

            const responseText = await openPrompt(
                t('admin.common.prompt_placeholder'),
                title,
                t('admin.common.prompt_placeholder'),
                false
            );
            if (responseText === null) return;

            const trimmed = responseText.trim();
            if (!trimmed) {
                notifyError(t('errors.required'));
                return;
            }

            AdminService.handleReport(reportId, actionType, trimmed)
                .onSuccess((res) => {
                    notifySuccess(t(`code.${res.code}`));
                    fetchReports(filters);
                })
                .onError((err) => {
                    notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`));
                });
        },
        [filters, fetchReports, openPrompt, t]
    );

    return {
        filters,
        searchInput,
        setSearchInput,
        reports,
        stats,
        loading,
        updateFilter,
        handleAction,
    };
}