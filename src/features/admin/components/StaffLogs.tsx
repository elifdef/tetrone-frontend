import { useTranslation } from 'react-i18next';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { userRole } from '@/config';
import { useDateFormatter } from '@hooks/useDateFormatter';
import Avatar from '@ui/Avatar';
import Button from '@ui/Button';
import InfoBox from '@ui/InfoBox';
import InfiniteScrollList from '@common/InfiniteScrollList';
import { DefaultListSkeleton } from '@ui/Skeleton';
import { useStaffLogs } from '../hooks/useStaffLogs';
import { STAFF_CHART_COLORS, formatAdminLogMeta } from '../utils/adminFormatters';
import AdminRoleBadge from './shared/AdminRoleBadge';

const DAYS_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;
const DAY_KEYS: Record<number, string> = {
    1: 'mon',
    2: 'tue',
    3: 'wed',
    4: 'thu',
    5: 'fri',
    6: 'sat',
    0: 'sun',
};
const HOURS = Array.from({ length: 24 }, (_, i) => i);

export default function StaffLogs() {
    const { t } = useTranslation();
    const formatDate = useDateFormatter();
    const {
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
    } = useStaffLogs();

    return (
        <div className="flex flex-col gap-[15px] font-tahoma text-[11px]">
            {!usernameParam && (
                <>
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-[15px]">
                        <div className="bg-bg-box border border-border flex flex-col">
                            <div className="bg-header-bg p-[6px_10px] font-bold text-[11px] border-b border-border text-text-main">
                                {t('admin.staff_logs.staff_list_title')}
                            </div>
                            <div className="p-[10px] flex flex-col gap-[6px] max-h-[300px] overflow-y-auto custom-scrollbar">
                                {staffList.length === 0 && <DefaultListSkeleton count={4} />}
                                {staffList.map((user) => (
                                    <div
                                        key={user.username}
                                        onClick={() => setUsernameFilter(user.username)}
                                        className="flex items-center justify-between p-[6px] border border-border cursor-pointer hover:border-theme-link transition-colors bg-bg-page hover:bg-[rgba(69,104,142,0.05)]"
                                    >
                                        <div className="flex items-center gap-[10px]">
                                            <Avatar
                                                user={user}
                                                className="w-[28px] h-[28px] object-cover rounded-none border border-border shrink-0"
                                            />
                                            <div className="flex flex-col">
                                                <span className="text-theme-link font-bold text-[11px]">
                                                    {user.first_name || user.username}
                                                </span>
                                                <span className="text-[9px] text-text-muted mt-[1px]">
                                                    @{user.username}
                                                </span>
                                            </div>
                                        </div>
                                        <AdminRoleBadge role={user.role} className="text-[8px]" />
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="bg-bg-box border border-border flex flex-col">
                            <div className="bg-header-bg p-[6px_10px] font-bold text-[11px] border-b border-border text-text-main">
                                {t('admin.staff_logs.top_performers')}
                            </div>
                            <div className="p-[10px] flex flex-col gap-[8px]">
                                {analytics?.profiles?.slice(0, 5).map((prof) => (
                                    <div
                                        key={prof.admin.id}
                                        onClick={() => setUsernameFilter(prof.admin.username)}
                                        className="flex items-center justify-between border-b border-dashed border-border pb-[8px] cursor-pointer hover:bg-[rgba(69,104,142,0.05)] transition-colors last:border-0 last:pb-0"
                                    >
                                        <div className="flex items-center gap-[8px]">
                                            <Avatar
                                                user={prof.admin}
                                                className="w-[28px] h-[28px] object-cover rounded-none border border-border block"
                                            />
                                            <div className="flex flex-col">
                                                <span className="text-theme-link font-bold text-[11px]">
                                                    {prof.admin.first_name || prof.admin.username}
                                                </span>
                                                <div className="text-text-muted mt-[2px] flex items-center gap-[4px] text-[9px]">
                                                    <span className="group relative cursor-help border-b border-dashed border-text-muted">
                                                        {t('admin.staff_logs.bi_severity')}
                                                        <div className="absolute left-0 bottom-full mb-[5px] hidden group-hover:block w-[240px] z-[50] normal-case font-normal text-left shadow-md">
                                                            <InfoBox
                                                                title={t('admin.staff_logs.bi_severity')}
                                                                text={t('admin.staff_logs.bi_severity_desc')}
                                                            />
                                                        </div>
                                                    </span>
                                                    :{' '}
                                                    <span
                                                        className={
                                                            prof.severity_index > 2
                                                                ? 'text-theme-error font-bold'
                                                                : 'text-theme-success font-bold'
                                                        }
                                                    >
                                                        {prof.severity_index}
                                                    </span>
                                                    <span className="mx-[2px]">|</span>
                                                    <span className="group relative cursor-help border-b border-dashed border-text-muted">
                                                        {t('admin.staff_logs.bi_mttr')}
                                                        <div className="absolute left-0 bottom-full mb-[5px] hidden group-hover:block w-[240px] z-[50] normal-case font-normal text-left shadow-md">
                                                            <InfoBox
                                                                title={t('admin.staff_logs.bi_mttr')}
                                                                text={t('admin.staff_logs.bi_mttr_desc')}
                                                            />
                                                        </div>
                                                    </span>
                                                    :{' '}
                                                    <span className="font-bold">
                                                        {prof.mttr_minutes}{' '}
                                                        {t('admin.staff_logs.bi_minutes')}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="text-right shrink-0">
                                            <div className="font-bold text-[#d39e00] text-[12px]">
                                                {prof.total_actions}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="bg-bg-box border border-border flex flex-col">
                            <div className="bg-header-bg p-[6px_10px] font-bold text-[11px] border-b border-border text-text-main">
                                {t('admin.staff_logs.actions_today')}
                            </div>
                            <div className="p-[10px] flex flex-wrap gap-[6px]">
                                {Object.entries(summary?.actions || {}).map(([action, count]) => (
                                    <div
                                        key={action}
                                        className="bg-bg-page border border-border p-[6px_8px] flex flex-col items-center flex-1 min-w-[70px]"
                                    >
                                        <span className="text-[14px] font-bold text-theme-link leading-none">
                                            {count}
                                        </span>
                                        <span className="text-[9px] text-text-muted text-center mt-[4px]">
                                            {t(`admin.actions.${action}`)}
                                        </span>
                                    </div>
                                ))}
                                {(!summary?.actions || Object.keys(summary.actions).length === 0) &&
                                    !loadingInitial && (
                                        <div className="text-text-muted italic w-full p-[10px] text-center">
                                            {t('admin.staff_logs.empty_logs')}
                                        </div>
                                    )}
                            </div>
                        </div>
                    </div>

                    {analytics?.heatmap && (
                        <div className="bg-bg-box border border-border flex flex-col">
                            <div className="bg-header-bg p-[6px_10px] font-bold text-[11px] border-b border-border text-text-main flex items-center gap-[6px]">
                                {t('admin.staff_logs.bi_heatmap')}
                                <div className="group relative cursor-help text-theme-link font-normal">
                                    [?]
                                    <div className="absolute left-0 bottom-full mb-[5px] hidden group-hover:block w-[260px] z-[50] normal-case font-normal text-left shadow-md">
                                        <InfoBox
                                            title={t('admin.staff_logs.bi_heatmap')}
                                            text={t('admin.staff_logs.bi_heatmap_desc')}
                                            className="!p-[8px]"
                                        />
                                    </div>
                                </div>
                            </div>
                            <div className="p-[10px] overflow-x-auto">
                                <table className="w-full border-collapse text-[9px] text-center table-fixed">
                                    <thead>
                                        <tr>
                                            <td className="w-[30px]" />
                                            <td
                                                colSpan={24}
                                                className="text-text-muted font-bold pb-[5px] border-b border-border text-center"
                                            >
                                                {t('admin.staff_logs.hours_axis')}
                                            </td>
                                        </tr>
                                        <tr>
                                            <td />
                                            {HOURS.map((h) => (
                                                <td
                                                    key={h}
                                                    className="text-text-muted pt-[5px] pb-[2px]"
                                                >
                                                    {h}
                                                </td>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {DAYS_ORDER.map((d) => (
                                            <tr key={d}>
                                                <td className="text-text-muted pr-[6px] text-right font-bold truncate">
                                                    {t(`date.days.${DAY_KEYS[d]}`)}
                                                </td>
                                                {HOURS.map((h) => {
                                                    const count =
                                                        analytics.heatmap?.[`${d}_${h}`] ?? 0;
                                                    const opacity =
                                                        count > 0
                                                            ? Math.max(0.15, count / maxHeat)
                                                            : 0;
                                                    return (
                                                        <td key={h} className="p-[1px]">
                                                            <div
                                                                className="w-full h-[14px] border border-border cursor-help transition-all hover:border-theme-link"
                                                                style={{
                                                                    backgroundColor:
                                                                        count > 0
                                                                            ? `rgba(211, 158, 0, ${opacity})`
                                                                            : 'transparent',
                                                                }}
                                                                title={`${count} ${t(
                                                                    'admin.staff_logs.actions_count'
                                                                )}`}
                                                            />
                                                        </td>
                                                    );
                                                })}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </>
            )}

            {usernameParam && (
                <div className="bg-bg-box border border-border flex flex-col">
                    <div className="bg-header-bg p-[6px_10px] font-bold text-[11px] border-b border-border text-text-main flex justify-between items-center">
                        <span>
                            {t('admin.staff_logs.title')} — @{usernameParam}
                        </span>
                        <Button
                            variant="secondary"
                            onClick={() => setUsernameFilter(null)}
                            className="py-[2px] px-[8px] text-[10px] !rounded-none"
                        >
                            {t('admin.staff_logs.back_to_global')}
                        </Button>
                    </div>

                    {activeAdminProfile?.anomaly_detected && (
                        <div className="bg-[rgba(255,51,71,0.1)] border-b border-theme-error p-[8px] text-theme-error text-[10px]">
                            <strong>{t('admin.staff_logs.bi_anomaly')}:</strong>{' '}
                            {t('admin.staff_logs.bi_anomaly_desc')}
                        </div>
                    )}

                    <div className="p-[10px] flex flex-col md:flex-row gap-[10px] items-center">
                        <div className="flex items-center gap-[10px] bg-bg-page border border-border p-[10px] min-w-[200px] w-full md:w-auto h-[65px]">
                            {activeAdminProfile ? (
                                <Avatar
                                    user={activeAdminProfile.admin}
                                    className="w-[40px] h-[40px] object-cover rounded-none border border-border block shrink-0"
                                />
                            ) : (
                                <div className="w-[40px] h-[40px] bg-border shrink-0" />
                            )}
                            <div className="flex flex-col min-w-0">
                                <span className="text-[12px] font-bold text-theme-link truncate">
                                    {activeAdminProfile?.admin?.first_name || usernameParam}
                                </span>
                                <span className="text-[10px] text-text-muted mb-[2px] truncate">
                                    @{usernameParam}
                                </span>
                                {activeAdminProfile && (
                                    <AdminRoleBadge
                                        role={activeAdminProfile.admin.role}
                                        className="rounded-none text-center w-fit"
                                    />
                                )}
                            </div>
                        </div>

                        <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-[8px] w-full h-[65px]">
                            <div className="bg-bg-page border border-border p-[8px] text-center flex flex-col justify-center">
                                <div className="text-[16px] text-theme-link font-bold mb-[2px]">
                                    {activeAdminProfile?.total_actions || 0}
                                </div>
                                <div className="text-[9px] text-text-muted uppercase">
                                    {t('admin.staff_logs.actions_total_label', 'Дій виконано')}
                                </div>
                            </div>

                            <div className="bg-bg-page border border-border p-[8px] text-center flex flex-col justify-center">
                                <div
                                    className={`text-[16px] font-bold mb-[2px] ${
                                        (activeAdminProfile?.severity_index ?? 0) > 2
                                            ? 'text-theme-error'
                                            : 'text-theme-success'
                                    }`}
                                >
                                    {activeAdminProfile?.severity_index || 0}
                                </div>
                                <div className="group relative cursor-help border-b border-dashed border-text-muted w-fit mx-auto text-[9px] text-text-muted uppercase">
                                    {t('admin.staff_logs.bi_severity')}
                                    <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-[5px] hidden group-hover:block w-[240px] z-[50] normal-case font-normal text-left shadow-md">
                                        <InfoBox
                                            title={t('admin.staff_logs.bi_severity')}
                                            text={t('admin.staff_logs.bi_severity_desc')}
                                            className="!p-[8px]"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="bg-bg-page border border-border p-[8px] text-center flex flex-col justify-center">
                                <div className="text-[16px] text-[#d39e00] font-bold mb-[2px]">
                                    {activeAdminProfile?.mttr_minutes || 0}{' '}
                                    <span className="text-[10px] font-normal">
                                        {t('admin.staff_logs.bi_minutes')}
                                    </span>
                                </div>
                                <div className="group relative cursor-help border-b border-dashed border-text-muted w-fit mx-auto text-[9px] text-text-muted uppercase">
                                    {t('admin.staff_logs.bi_mttr')}
                                    <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-[5px] hidden group-hover:block w-[240px] z-[50] normal-case font-normal text-left shadow-md">
                                        <InfoBox
                                            title={t('admin.staff_logs.bi_mttr')}
                                            text={t('admin.staff_logs.bi_mttr_desc')}
                                            className="!p-[8px]"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="bg-bg-page border border-border p-[8px] text-center flex flex-col justify-center">
                                <div className="text-[16px] text-theme-error font-bold mb-[2px]">
                                    {activeAdminProfile?.reverts_count || 0}
                                </div>
                                <div className="group relative cursor-help border-b border-dashed border-text-muted w-fit mx-auto text-[9px] text-text-muted uppercase">
                                    {t('admin.staff_logs.bi_reverts')}
                                    <div className="absolute right-0 bottom-full mb-[5px] hidden group-hover:block w-[240px] z-[50] normal-case font-normal text-left shadow-md">
                                        <InfoBox
                                            title={t('admin.staff_logs.bi_reverts')}
                                            text={t('admin.staff_logs.bi_reverts_desc')}
                                            className="!p-[8px]"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {chartData.length > 0 && (
                <div className="bg-bg-box border border-border flex flex-col">
                    <div className="bg-header-bg p-[6px_10px] font-bold text-[11px] border-b border-border text-text-main">
                        {t('admin.staff_logs.chart_activity')}
                    </div>
                    <div className="p-[10px] pt-[15px] h-[200px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                                data={chartData}
                                margin={{ top: 0, right: 0, left: -20, bottom: 0 }}
                            >
                                <CartesianGrid
                                    strokeDasharray="3 3"
                                    stroke="var(--theme-border)"
                                    vertical={false}
                                />
                                <XAxis
                                    dataKey="date"
                                    stroke="var(--theme-text-muted)"
                                    fontSize={10}
                                    tickLine={false}
                                    axisLine={false}
                                />
                                <YAxis
                                    stroke="var(--theme-text-muted)"
                                    fontSize={10}
                                    tickLine={false}
                                    axisLine={false}
                                    allowDecimals={false}
                                />
                                <Tooltip
                                    contentStyle={{
                                        backgroundColor: 'var(--theme-bg-box)',
                                        borderColor: 'var(--theme-border)',
                                        color: 'var(--theme-text-main)',
                                        fontSize: '11px',
                                        fontFamily: 'var(--font-tahoma)',
                                        borderRadius: '0px',
                                    }}
                                    itemStyle={{ fontSize: '11px', fontWeight: 'bold' }}
                                    formatter={(value, name) => {
                                        const actionKey = String(name ?? '');
                                        return [
                                            value ?? 0,
                                            t(
                                                `admin.actions.${actionKey}`,
                                                actionKey.replace(/_/g, ' ')
                                            ),
                                        ];
                                    }}
                                />
                                {uniqueActions.map((action, i) => (
                                    <Bar
                                        key={action}
                                        dataKey={action}
                                        stackId="a"
                                        fill={STAFF_CHART_COLORS[i % STAFF_CHART_COLORS.length]}
                                    />
                                ))}
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            )}

            <div className="bg-bg-box border border-border flex flex-col">
                <div className="bg-header-bg p-[6px_10px] font-bold text-[11px] border-b border-border text-text-main">
                    {usernameParam
                        ? `${t('admin.staff_logs.audit_trail')} — @${usernameParam}`
                        : t('admin.staff_logs.audit_trail')}
                </div>

                <InfiniteScrollList
                    itemsCount={logs.length}
                    isLoadingInitial={loadingInitial}
                    isLoadingMore={loadingMore}
                    hasMore={hasMore}
                    onLoadMore={loadMoreLogs}
                    loadingSkeleton={<DefaultListSkeleton count={5} />}
                    loadMoreSkeleton={<DefaultListSkeleton count={2} />}
                    className="w-full"
                    emptyState={
                        <div className="p-[20px] text-center text-text-muted italic">
                            {t('admin.staff_logs.empty_logs')}
                        </div>
                    }
                >
                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-[11px] bg-bg-box m-0">
                            <thead>
                                <tr>
                                    <th className="bg-header-bg text-text-muted font-bold text-left p-[8px_10px] border-b border-border w-[120px]">
                                        {t('common.date')}
                                    </th>
                                    <th className="bg-header-bg text-text-muted font-bold text-left p-[8px_10px] border-b border-border w-[160px]">
                                        {t('admin.staff_logs.staff_member')}
                                    </th>
                                    <th className="bg-header-bg text-text-muted font-bold text-left p-[8px_10px] border-b border-border w-[140px]">
                                        {t('admin.staff_logs.action')}
                                    </th>
                                    <th className="bg-header-bg text-text-muted font-bold text-left p-[8px_10px] border-b border-border w-[110px]">
                                        {t('admin.staff_logs.target_id')}
                                    </th>
                                    <th className="bg-header-bg text-text-muted font-bold text-left p-[8px_10px] border-b border-border">
                                        {t('admin.reports.reason')}
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {logs.map((log) => (
                                    <tr
                                        key={log.id}
                                        className="hover:bg-bg-page transition-colors"
                                    >
                                        <td className="p-[10px] border-b border-bg-page text-text-muted align-top whitespace-nowrap">
                                            {formatDate(log.created_at)}
                                        </td>
                                        <td className="p-[10px] border-b border-bg-page align-top">
                                            <div className="flex items-center gap-[6px] flex-wrap">
                                                <span
                                                    onClick={() =>
                                                        log.admin?.username &&
                                                        setUsernameFilter(log.admin.username)
                                                    }
                                                    className="text-theme-link font-bold hover:underline cursor-pointer bg-transparent no-underline w-fit"
                                                >
                                                    @{log.admin?.username || 'System'}
                                                </span>
                                                {Number(log.admin?.role ?? 0) > userRole.User && (
                                                    <AdminRoleBadge
                                                        role={log.admin?.role}
                                                        className="text-[8px] w-fit"
                                                    />
                                                )}
                                            </div>
                                        </td>
                                        <td className="p-[10px] border-b border-bg-page text-text-main align-top font-bold">
                                            {t(
                                                `admin.actions.${log.action}`,
                                                log.action.replace(/_/g, ' ')
                                            )}
                                        </td>
                                        <td className="p-[10px] border-b border-bg-page text-text-main align-top">
                                            {log.entity_id ? (
                                                <span className="bg-bg-page border border-border px-[4px] py-[2px] font-mono text-[10px]">
                                                    {log.entity_id}
                                                </span>
                                            ) : (
                                                '-'
                                            )}
                                        </td>
                                        <td className="p-[10px] border-b border-bg-page text-text-main align-top italic">
                                            {formatAdminLogMeta(log.meta, t)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </InfiniteScrollList>
            </div>
        </div>
    );
}