import { useMemo } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useDateFormatter } from '@hooks/useDateFormatter';
import Button from '@ui/Button';
import CustomSelect from '@ui/CustomSelect';
import UserDisplayName from '@ui/UserDisplayName';
import { AdminCardsSkeleton } from '@ui/Skeleton';
import { useAdminAppeals } from '../hooks/useAdminAppeals';
import {
    getModerationBadgeClasses,
    getModerationLeftBorder,
} from '../utils/adminFormatters';
import AdminStatCards from './shared/AdminStatCards';

export default function AdminAppeals() {
    const { t } = useTranslation();
    const formatDate = useDateFormatter();
    const {
        filters,
        searchInput,
        setSearchInput,
        appeals,
        stats,
        loading,
        updateFilter,
        handleAction,
    } = useAdminAppeals();

    const statItems = useMemo(
        () => [
            { label: t('admin.common.total'), value: stats.total, valueClassName: 'text-theme-link' },
            { label: t('admin.common.pending'), value: stats.pending, valueClassName: 'text-[#d39e00]' },
            { label: t('admin.common.approved'), value: stats.resolved, valueClassName: 'text-theme-success' },
            { label: t('admin.common.rejected'), value: stats.rejected, valueClassName: 'text-theme-error' },
        ],
        [stats, t]
    );

    const statusOptions = useMemo(
        () => [
            { value: 'all', label: t('admin.common.total') },
            { value: 'pending', label: t('admin.common.pending') },
            { value: 'resolved', label: t('admin.common.approved') },
            { value: 'closed', label: t('admin.common.rejected') },
        ],
        [t]
    );

    const dateOptions = useMemo(
        () => [
            { value: 'all', label: t('admin.reports.filters.date_all') },
            { value: 'today', label: t('admin.reports.filters.date_today') },
            { value: 'yesterday', label: t('admin.reports.filters.date_yesterday') },
            { value: 'week', label: t('admin.reports.filters.date_week') },
            { value: 'month', label: t('admin.reports.filters.date_month') },
        ],
        [t]
    );

    const getStatusLabel = (status: string) => {
        switch (status) {
            case 'open':
            case 'in_progress':
                return t('admin.common.pending');
            case 'resolved':
                return t('admin.common.approved');
            case 'closed':
                return t('admin.common.rejected');
            default:
                return status;
        }
    };

    return (
        <div>
            <AdminStatCards items={statItems} />

            <div className="flex flex-wrap items-center gap-[10px] mb-[20px] bg-bg-box p-[15px] border border-border">
                <input
                    type="text"
                    className="flex-1 basis-[200px] border border-input-border bg-input-bg px-[8px] h-[28px] box-border text-[11px] text-text-main focus:outline-none focus:border-border transition-colors shadow-[inset_1px_1px_2px_rgba(0,0,0,0.1)]"
                    placeholder={t('admin.common.search_placeholder')}
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                />

                <CustomSelect
                    options={statusOptions}
                    value={filters.status}
                    onChange={(v) => updateFilter('status', v)}
                    className="flex-1 basis-[120px]"
                />

                <CustomSelect
                    options={dateOptions}
                    value={filters.date}
                    onChange={(v) => updateFilter('date', v)}
                    className="flex-1 basis-[120px]"
                />
            </div>

            {loading ? (
                <AdminCardsSkeleton count={4} />
            ) : appeals.length === 0 ? (
                <div className="p-[20px] text-center text-text-muted italic bg-bg-box border border-border">
                    {t('admin.appeals.empty')}
                </div>
            ) : (
                <div className="flex flex-col gap-[10px]">
                    {appeals.map((appeal) => {
                        const firstMessage =
                            appeal.messages?.find(
                                (m) => m.user?.username === appeal.user?.username
                            )?.message || t('admin.appeals.no_message');
                        const isPending =
                            appeal.status === 'open' || appeal.status === 'in_progress';

                        return (
                            <div
                                key={appeal.id}
                                className="bg-bg-box border border-border p-[10px] flex justify-between text-[11px]"
                            >
                                <div className="flex-1 flex flex-col">
                                    <div className="mb-[4px]">
                                        <span className="text-text-muted mr-[5px]">
                                            {t('common.id')}:
                                        </span>
                                        <span className="font-mono text-[10px] text-text-muted">
                                            {appeal.id}
                                        </span>
                                    </div>
                                    <div className="mb-[4px]">
                                        <span className="text-text-muted mr-[5px]">
                                            {t('common.date')}:
                                        </span>
                                        <span>{formatDate(appeal.created_at)}</span>
                                    </div>
                                    <div className="mb-[4px]">
                                        <span className="text-text-muted mr-[5px]">
                                            {t('admin.appeals.from')}:
                                        </span>
                                        <Link
                                            to={`/${appeal.user?.username}`}
                                            className="text-theme-link hover:underline bg-transparent no-underline"
                                            target="_blank"
                                        >
                                            <UserDisplayName
                                                user={appeal.user}
                                                showUsername={true}
                                            />
                                        </Link>
                                    </div>

                                    <div className="mt-[8px] mb-[4px]">
                                        <div className="text-text-muted mb-[4px]">
                                            {t('admin.appeals.message')}:
                                        </div>
                                        <div className="italic bg-bg-page border-l-[2px] border-theme-link p-[5px_8px] text-text-muted whitespace-pre-wrap">
                                            "{firstMessage}"
                                        </div>
                                    </div>

                                    {isPending ? (
                                        <div className="mt-[8px] mb-[4px]">
                                            <span className="text-text-muted mr-[5px]">
                                                {t('common.status')}:
                                            </span>
                                            <span className={getModerationBadgeClasses(appeal.status)}>
                                                {getStatusLabel(appeal.status)}
                                            </span>
                                        </div>
                                    ) : (
                                        <div
                                            className={`mt-[15px] p-[10px_12px] bg-bg-page border border-border flex flex-col gap-[8px] ${getModerationLeftBorder(
                                                appeal.status
                                            )}`}
                                        >
                                            <div>
                                                <span className="text-text-muted mr-[5px]">
                                                    {t('common.status')}:
                                                </span>
                                                <span
                                                    className={getModerationBadgeClasses(
                                                        appeal.status
                                                    )}
                                                >
                                                    {getStatusLabel(appeal.status)}
                                                </span>
                                            </div>

                                            {appeal.admin_response && (
                                                <div>
                                                    <span className="text-text-muted mr-[5px]">
                                                        {t('admin.common.admin_response')}:
                                                    </span>
                                                    <span className="italic text-text-muted">
                                                        {appeal.admin_response}
                                                    </span>
                                                </div>
                                            )}

                                            <div>
                                                <span className="text-text-muted mr-[5px]">
                                                    {t('admin.reports.closed_at')}:
                                                </span>
                                                <span className="font-bold">
                                                    {formatDate(
                                                        appeal.updated_at || appeal.closed_at
                                                    )}
                                                </span>
                                            </div>

                                            {appeal.closed_by && (
                                                <div>
                                                    <span className="text-text-muted mr-[5px]">
                                                        {t('admin.reports.reviewed_by')}:
                                                    </span>
                                                    <Link
                                                        to={`/${appeal.closed_by.username}`}
                                                        className="text-theme-link hover:underline bg-transparent no-underline"
                                                        target="_blank"
                                                    >
                                                        <UserDisplayName
                                                            user={appeal.closed_by}
                                                            showUsername={false}
                                                        />
                                                    </Link>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>

                                <div className="flex flex-col gap-[6px] min-w-[140px] items-stretch ml-[15px]">
                                    {isPending && (
                                        <>
                                            <Button
                                                variant="success"
                                                onClick={() => handleAction(appeal.id, 'resolve')}
                                            >
                                                {t('admin.appeals.btn_approve')}
                                            </Button>
                                            <Button
                                                variant="danger"
                                                onClick={() => handleAction(appeal.id, 'reject')}
                                            >
                                                {t('admin.appeals.btn_reject')}
                                            </Button>
                                        </>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}