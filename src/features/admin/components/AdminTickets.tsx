// src/features/admin/components/tickets/AdminTickets.tsx
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useDateFormatter } from '@hooks/useDateFormatter';
import CustomSelect from '@ui/CustomSelect';
import { TableRowsSkeleton } from '@ui/Skeleton';
import { useAdminTickets } from '../hooks/useAdminTickets';
import { getModerationBadgeClasses } from '../utils/adminFormatters';
import AdminTicketDetail from './AdminTicketDetail';

export default function AdminTickets() {
    const { t } = useTranslation();
    const formatDate = useDateFormatter();
    const {
        filters,
        searchInput,
        setSearchInput,
        setStatusFilter,
        tickets,
        loading,
        selectedTicket,
        clearSelectedTicket,
        selectTicket,
    } = useAdminTickets();

    const statusOptions = useMemo(
        () => [
            { value: 'all', label: t('admin.common.all') },
            { value: 'open', label: t('support.status_open') },
            { value: 'in_progress', label: t('support.status_in_progress') },
            { value: 'waiting_for_user', label: t('support.status_waiting_for_user') },
            { value: 'resolved', label: t('support.status_resolved') },
            { value: 'closed', label: t('support.status_closed') },
        ],
        [t]
    );

    if (selectedTicket) {
        return (
            <AdminTicketDetail
                ticket={selectedTicket}
                onBack={clearSelectedTicket}
                onTicketUpdated={selectTicket}
            />
        );
    }

    return (
        <div className="flex flex-col gap-[15px] font-tahoma text-[11px]">
            <div className="flex flex-wrap items-center gap-[10px] bg-bg-box p-[15px] border border-border">
                <input
                    type="text"
                    className="flex-1 min-w-[200px] border border-input-border bg-input-bg px-[8px] h-[28px] box-border text-[11px] text-text-main focus:outline-none focus:border-border transition-colors shadow-[inset_1px_1px_2px_rgba(0,0,0,0.1)]"
                    placeholder={t('admin.common.search_placeholder')}
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                />
                <CustomSelect
                    options={statusOptions}
                    value={filters.status}
                    onChange={setStatusFilter}
                    className="w-[200px] max-md:w-full"
                />
            </div>

            <div className="bg-bg-box border border-border overflow-x-auto">
                {!loading && tickets.length === 0 ? (
                    <div className="p-[20px] text-center text-text-muted italic">
                        {t('admin.support.no_tickets_found')}
                    </div>
                ) : (
                    <table className="w-full border-collapse text-[11px] bg-bg-box">
                        <thead>
                            <tr>
                                <th className="bg-header-bg text-text-muted font-bold text-left p-[8px_10px] border-b border-border w-[90px]">
                                    {t('common.id')}
                                </th>
                                <th className="bg-header-bg text-text-muted font-bold text-left p-[8px_10px] border-b border-border">
                                    {t('support.field_subject')}
                                </th>
                                <th className="bg-header-bg text-text-muted font-bold text-left p-[8px_10px] border-b border-border w-[150px]">
                                    {t('support.field_category')}
                                </th>
                                <th className="bg-header-bg text-text-muted font-bold text-left p-[8px_10px] border-b border-border w-[120px]">
                                    {t('common.status')}
                                </th>
                                <th className="bg-header-bg text-text-muted font-bold text-left p-[8px_10px] border-b border-border w-[140px]">
                                    {t('common.date')}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <TableRowsSkeleton cols={5} rows={5} />
                            ) : (
                                tickets.map((ticket) => (
                                    <tr
                                        key={ticket.id}
                                        onClick={() => selectTicket(ticket.id)}
                                        className="cursor-pointer hover:bg-bg-page transition-colors"
                                    >
                                        <td
                                            className="p-[10px] border-b border-bg-page text-text-main align-top font-mono text-[10px]"
                                            title={String(ticket.id)}
                                        >
                                            #{String(ticket.id).slice(0, 8)}
                                        </td>
                                        <td className="p-[10px] border-b border-bg-page text-text-main align-top">
                                            <strong className="text-theme-link hover:underline bg-transparent no-underline">
                                                {ticket.subject}
                                            </strong>
                                            <div className="text-[10px] text-text-muted mt-[3px]">
                                                {t('admin.common.from')}: @{ticket.user?.username}
                                            </div>
                                        </td>
                                        <td className="p-[10px] border-b border-bg-page text-text-main align-top">
                                            {t(`support.cat_${ticket.category}`)}
                                        </td>
                                        <td className="p-[10px] border-b border-bg-page text-text-main align-top">
                                            <span className={getModerationBadgeClasses(ticket.status)}>
                                                {t(`support.status_${ticket.status}`)}
                                            </span>
                                        </td>
                                        <td className="p-[10px] border-b border-bg-page text-text-muted align-top">
                                            {formatDate(ticket.created_at)}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
}