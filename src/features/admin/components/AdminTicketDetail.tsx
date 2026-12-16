// src/features/admin/components/tickets/AdminTicketDetail.tsx
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { userRole } from '@/config';
import { useAuth } from '@/app/providers/auth-context';
import { useModal } from '@/app/providers/modal-context';
import { useDateFormatter } from '@hooks/useDateFormatter';
import { notifySuccess, notifyError } from '@common/Notify';
import Button from '@ui/Button';
import AdminService from '../services/admin.service';
import { getModerationBadgeClasses } from '../utils/adminFormatters';
import ChangeRoleModal from './modals/ChangeRoleModal';
import type { AdminTicketItem, AdminUserBrief } from '../types/admin';

export interface AdminTicketDetailProps {
    ticket: AdminTicketItem;
    onBack: () => void;
    onTicketUpdated: (ticketId: number | string) => void;
}

export default function AdminTicketDetail({
    ticket,
    onBack,
    onTicketUpdated,
}: AdminTicketDetailProps) {
    const { t } = useTranslation();
    const formatDate = useDateFormatter();
    const { openPrompt } = useModal();
    const { user: currentAdmin } = useAuth();

    const [replyText, setReplyText] = useState('');
    const [isInternal, setIsInternal] = useState(false);
    const [replying, setReplying] = useState(false);
    const [roleModalUser, setRoleModalUser] = useState<AdminUserBrief | null>(null);

    const isClosed = ticket.status === 'closed' || ticket.status === 'resolved';
    const currentRole = Number(currentAdmin?.role ?? 0);
    const isAdmin = currentRole >= userRole.Admin;
    const isPartnership = ticket.category === 'general' && ticket.subcategory === 'partnership';

    const canChangeRole =
        isAdmin &&
        isPartnership &&
        Boolean(ticket.user) &&
        (currentRole === userRole.Owner || Number(ticket.user?.role ?? 0) < currentRole);

    const handleReply = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!replyText.trim()) return;
        setReplying(true);

        AdminService.replyToTicket(ticket.id, replyText, isInternal)
            .onSuccess((res) => {
                setReplyText('');
                setIsInternal(false);
                notifySuccess(t(`code.${res.code}`));
                onTicketUpdated(ticket.id);
            })
            .onError((err) => notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`)))
            .onFinally(() => setReplying(false));
    };

    const handleAssign = () => {
        AdminService.assignTicket(ticket.id)
            .onSuccess(() => {
                notifySuccess(t('common.success'));
                onTicketUpdated(ticket.id);
            })
            .onError((err) => notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`)));
    };

    const handleClose = async () => {
        const reason = await openPrompt(
            t('admin.common.prompt_placeholder'),
            t('action.close'),
            t('admin.common.prompt_placeholder'),
            true
        );
        if (reason === null) return;

        AdminService.closeTicket(ticket.id, reason.trim())
            .onSuccess(() => {
                notifySuccess(t('common.success'));
                onTicketUpdated(ticket.id);
            })
            .onError((err) => notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`)));
    };

    const handleReopen = () => {
        AdminService.reopenTicket(ticket.id)
            .onSuccess(() => {
                notifySuccess(t('common.success'));
                onTicketUpdated(ticket.id);
            })
            .onError((err) => notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`)));
    };

    return (
        <div className="flex flex-col gap-[15px] font-tahoma text-[11px]">
            <div className="bg-bg-box border border-border">
                <div className="bg-header-bg p-[6px_10px] font-bold text-[11px] border-b border-border text-text-main flex justify-between items-center gap-[8px]">
                    <span className="truncate">
                        #{ticket.id} — {ticket.subject}
                    </span>
                    <div className="flex items-center gap-[6px] shrink-0">
                        {!isClosed && !ticket.assigned_to && (
                            <Button variant="primary" onClick={handleAssign}>
                                {t('admin.support.assign_to_me', 'Взяти в роботу')}
                            </Button>
                        )}
                        <Button variant="secondary" onClick={onBack}>
                            {t('action.go_back')}
                        </Button>
                    </div>
                </div>

                <div className="p-[10px_15px]">
                    <div className="flex justify-between items-start gap-[10px]">
                        <div>
                            <div className="mb-[4px]">
                                <span className="text-text-muted mr-[5px]">
                                    {t('support.field_category')}:
                                </span>
                                <strong className="text-theme-link">
                                    {t(`support.cat_${ticket.category}`)}
                                </strong>
                                {ticket.subcategory && (
                                    <span className="text-text-muted ml-[5px]">
                                        / {t(`support.subcat_${ticket.subcategory}`)}
                                    </span>
                                )}
                            </div>
                            <div className="mt-[8px] mb-[4px]">
                                <span className="text-text-muted mr-[5px]">
                                    {t('admin.support.ticket_author')}:
                                </span>
                                <Link
                                    to={`/${ticket.user?.username}`}
                                    className="text-theme-link hover:underline bg-transparent no-underline"
                                    target="_blank"
                                >
                                    {ticket.user?.first_name} {ticket.user?.last_name} (@
                                    {ticket.user?.username})
                                </Link>
                            </div>
                            <div className="mt-[8px] mb-[4px] flex items-center gap-[8px] flex-wrap">
                                <div>
                                    <span className="text-text-muted mr-[5px]">
                                        {t('common.status')}:
                                    </span>
                                    <span className={getModerationBadgeClasses(ticket.status)}>
                                        {t(`support.status_${ticket.status}`)}
                                    </span>
                                </div>
                                {ticket.assigned_to && (
                                    <span className="text-[10px] text-text-muted">
                                        • {t('admin.support.assigned_to', 'Відповідальний')}:{' '}
                                        <strong className="text-text-main">
                                            @{ticket.assigned_to.username}
                                        </strong>
                                    </span>
                                )}
                            </div>
                        </div>

                        {canChangeRole && ticket.user && (
                            <Button
                                variant="warning"
                                onClick={() => setRoleModalUser(ticket.user ?? null)}
                                className="shrink-0 ml-[10px]"
                            >
                                {t('admin.actions.change_role')}
                            </Button>
                        )}
                    </div>

                    {(ticket.meta_data?.user_agent || ticket.meta_data?.steps_to_reproduce) && (
                        <div className="mt-[10px] pt-[10px] border-t border-dotted border-border">
                            {ticket.meta_data?.user_agent && (
                                <div className="mb-[4px]">
                                    <span className="text-text-muted">
                                        {ticket.meta_data.user_agent}
                                    </span>
                                </div>
                            )}
                            {ticket.meta_data?.steps_to_reproduce && (
                                <div className="mt-[8px] mb-[4px]">
                                    <div className="mb-[4px] text-text-muted font-bold">
                                        {t('support.field_steps')}:
                                    </div>
                                    <div className="italic bg-bg-page border-l-[2px] border-theme-link p-[5px_8px] text-text-muted">
                                        {ticket.meta_data.steps_to_reproduce}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            <div className="flex flex-col gap-[10px]">
                {ticket.messages?.map((msg) => {
                    const isMessageAdmin = msg.user?.username !== ticket.user?.username;
                    const isInternalMsg = Boolean(msg.is_internal_note);
                    let borderClass = 'border-border';
                    let headerBgClass = 'bg-header-bg';
                    let headerTextClass = 'text-text-main';
                    let bodyBgClass = 'bg-bg-box';
                    let bodyTextClass = 'text-text-main';

                    if (isInternalMsg) {
                        borderClass = 'border-[#d39e00]';
                        headerBgClass = 'bg-[#fff9e6]';
                        headerTextClass = 'text-[#8a6d3b]';
                        bodyBgClass = 'bg-[#fffdf5]';
                        bodyTextClass = 'text-[#333333]';
                    } else if (isMessageAdmin) {
                        borderClass = 'border-[#a3c2e0]';
                        headerBgClass = 'bg-[#eef5fc]';
                        bodyBgClass = 'bg-[#f7fafd]';
                    }

                    return (
                        <div
                            key={msg.id}
                            className={`border text-[12px] ${borderClass} ${bodyBgClass}`}
                        >
                            <div
                                className={`border-b p-[6px_10px] flex justify-between items-center ${headerBgClass} ${borderClass}`}
                            >
                                <span
                                    className={`font-bold ${
                                        isInternalMsg ? headerTextClass : 'text-theme-link'
                                    }`}
                                >
                                    {msg.user?.first_name ||
                                        msg.user?.username ||
                                        t('admin.support.system')}
                                    {isInternalMsg && (
                                        <span className="text-[#cc0000] font-bold ml-[5px] text-[10px]">
                                            [{t('admin.support.internal_note')}]
                                        </span>
                                    )}
                                </span>
                                <span className="text-[10px] text-text-muted">
                                    {formatDate(msg.created_at)}
                                </span>
                            </div>
                            <div className={`p-[10px] leading-[1.4] whitespace-pre-wrap ${bodyTextClass}`}>
                                {msg.message}
                            </div>
                            {msg.attachments && msg.attachments.length > 0 && (
                                <div className="border-t border-dotted border-border bg-bg-page p-[8px_10px] flex flex-col gap-[5px]">
                                    {msg.attachments.map((att) => (
                                        <a
                                            key={att.id}
                                            href={att.url || att.file_url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="text-[11px] text-theme-link font-bold hover:underline no-underline bg-transparent"
                                        >
                                            {att.file_name}
                                        </a>
                                    ))}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            {!isClosed ? (
                <div className="bg-bg-box border border-border">
                    <div className="bg-header-bg p-[6px_10px] font-bold text-[11px] border-b border-border text-text-main">
                        {t('action.reply')}
                    </div>
                    <form onSubmit={handleReply} className="p-[10px]">
                        <textarea
                            className="w-full min-h-[100px] mb-[10px] resize-y border border-input-border bg-input-bg p-[6px] text-[11px] text-text-main focus:outline-none focus:border-border shadow-[inset_1px_1px_2px_rgba(0,0,0,0.1)]"
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            placeholder={t('admin.support.reply_placeholder')}
                            required
                        />
                        <div className="flex justify-between items-center border-t border-dotted border-border pt-[10px] flex-wrap gap-[8px]">
                            <label className="flex items-center gap-[5px] font-bold text-[#cc0000] cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={isInternal}
                                    onChange={(e) => setIsInternal(e.target.checked)}
                                    className="cursor-pointer"
                                />{' '}
                                {t('admin.support.internal_note_desc')}
                            </label>
                            <div className="flex gap-[8px]">
                                <Button type="button" variant="reject" onClick={handleClose}>
                                    {t('action.close')}
                                </Button>
                                <Button
                                    type="submit"
                                    variant="primary"
                                    disabled={replying || !replyText.trim()}
                                >
                                    {replying ? t('action.saving') : t('action.send')}
                                </Button>
                            </div>
                        </div>
                    </form>
                </div>
            ) : (
                <div className="p-[15px] text-center text-text-muted border border-border bg-bg-box flex flex-col items-center gap-[8px]">
                    <div>{t('support.ticket_closed')}</div>
                    {ticket.closed_by && (
                        <div className="text-[10px]">
                            {t('admin.support.closed_by')}{' '}
                            <Link
                                to={`/${ticket.closed_by.username}`}
                                className="text-theme-link hover:underline bg-transparent no-underline"
                            >
                                @{ticket.closed_by.username}
                            </Link>
                        </div>
                    )}
                    <Button variant="secondary" onClick={handleReopen}>
                        {t('admin.support.reopen_ticket', 'Перевідкрити тікет')}
                    </Button>
                </div>
            )}

            <ChangeRoleModal
                isOpen={Boolean(roleModalUser)}
                onClose={() => setRoleModalUser(null)}
                targetUser={roleModalUser}
                currentUser={currentAdmin as AdminUserBrief | null}
                onSuccess={() => onTicketUpdated(ticket.id)}
            />
        </div>
    );
}