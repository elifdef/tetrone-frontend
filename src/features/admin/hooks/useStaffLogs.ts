import { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import PublicService from '@services/public.service';
import { notifyError } from '@common/Notify';
import AdminService from '../services/admin.service';
import type {
    AdminLogEntry,
    AdminUserBrief,
    StaffActionChartPoint,
    StaffBiAnalytics,
    StaffLogsSummary,
} from '../types/admin';

export function useStaffLogs() {
    const { t } = useTranslation();
    const [searchParams, setSearchParams] = useSearchParams();

    const usernameParam = searchParams.get('username');

    const [summary, setSummary] = useState<StaffLogsSummary | null>(null);
    const [chartsRaw, setChartsRaw] = useState<StaffActionChartPoint[]>([]);
    const [analytics, setAnalytics] = useState<StaffBiAnalytics | null>(null);
    const [staffList, setStaffList] = useState<AdminUserBrief[]>([]);

    const [logs, setLogs] = useState<AdminLogEntry[]>([]);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(false);
    const [loadingInitial, setLoadingInitial] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);

    const setUsernameFilter = useCallback(
        (username: string | null) => {
            const newParams = new URLSearchParams(searchParams);
            if (!username) newParams.delete('username');
            else newParams.set('username', username);
            setSearchParams(newParams, { replace: true });
        },
        [searchParams, setSearchParams]
    );

    useEffect(() => {
        PublicService.getStaff()
            .then((res) => {
                const payload = res as { staff?: AdminUserBrief[] };
                setStaffList(payload.staff || []);
            })
            .catch(() => {});

        AdminService.getStaffLogsSummary().onSuccess((res) => setSummary(res.summary));
        AdminService.getStaffLogsCharts().onSuccess((res) => setAnalytics(res.analytics || null));
    }, []);

    useEffect(() => {
        setLoadingInitial(true);
        setPage(1);
        setLogs([]);

        const fetchLogsReq = usernameParam
            ? AdminService.getAdminLogs(usernameParam, 1)
            : AdminService.getStaffLogs(1);

        fetchLogsReq
            .onSuccess((res) => {
                setLogs(res.logs || []);
                setHasMore(res.meta ? res.meta.current_page < res.meta.last_page : false);

                if (usernameParam && 'charts' in res && res.charts) {
                    setChartsRaw(res.charts);
                } else if (!usernameParam) {
                    AdminService.getStaffLogsCharts().onSuccess((cRes) =>
                        setChartsRaw(cRes.charts || [])
                    );
                }
            })
            .onFinally(() => setLoadingInitial(false));
    }, [usernameParam]);

    const loadMoreLogs = useCallback(() => {
        if (!hasMore || loadingMore) return;
        setLoadingMore(true);

        const nextPage = page + 1;
        const req = usernameParam
            ? AdminService.getAdminLogs(usernameParam, nextPage)
            : AdminService.getStaffLogs(nextPage);

        req.onSuccess((res) => {
            setLogs((prev) => [...prev, ...(res.logs || [])]);
            setPage(nextPage);
            setHasMore(res.meta ? res.meta.current_page < res.meta.last_page : false);
        })
            .onError(() => notifyError(t('code.ERR_NETWORK')))
            .onFinally(() => setLoadingMore(false));
    }, [hasMore, loadingMore, page, usernameParam, t]);

    const { chartData, uniqueActions } = useMemo(() => {
        if (!chartsRaw || chartsRaw.length === 0) {
            return { chartData: [] as Array<Record<string, string | number>>, uniqueActions: [] as string[] };
        }
        const grouped: Record<string, Record<string, string | number>> = {};
        const actionsSet = new Set<string>();

        chartsRaw.forEach((item) => {
            if (!grouped[item.date]) grouped[item.date] = { date: item.date.slice(5) };
            grouped[item.date][item.action] = item.count;
            actionsSet.add(item.action);
        });

        return { chartData: Object.values(grouped), uniqueActions: Array.from(actionsSet) };
    }, [chartsRaw]);

    const maxHeat = useMemo(
        () => (analytics?.heatmap ? Math.max(1, ...Object.values(analytics.heatmap)) : 1),
        [analytics]
    );

    const activeAdminProfile = useMemo(() => {
        if (!usernameParam || !analytics?.profiles) return null;
        return analytics.profiles.find((p) => p.admin.username === usernameParam) ?? null;
    }, [usernameParam, analytics]);

    return {
        usernameParam,
        setUsernameFilter,
        summary,
        analytics,
        staffList,
        logs,
        hasMore,
        loadingInitial,
        loadingMore,
        loadMoreLogs,
        chartData,
        uniqueActions,
        maxHeat,
        activeAdminProfile,
    };
}