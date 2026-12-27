import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import Avatar from '@ui/Avatar';
import Button from '@ui/Button';
import RichText from '@common/RichText';
import { useDateFormatter } from '@hooks/useDateFormatter';
import { parseRichText } from '../utils/messageParser';
import type {
    ChatAuditActionValue,
    ChatAuditLogItem,
    ChatAuditLogsMeta,
} from '@/types/chat';

export interface GroupAuditLogsTabProps {
    logs: ChatAuditLogItem[];
    meta: ChatAuditLogsMeta | null;
    isLoading: boolean;
    onLoadLogs?: (page: number, append?: boolean) => void;
}

type LogCategory = 'all' | 'messages' | 'members' | 'settings' | 'invites';

const CATEGORY_ACTIONS: Record<Exclude<LogCategory, 'all'>, readonly ChatAuditActionValue[]> = {
    messages: ['message_pinned', 'message_unpinned', 'message_deleted', 'messages_bulk_deleted'],
    members: [
        'member_added',
        'member_joined',
        'member_joined_by_invite',
        'member_left',
        'member_kicked',
        'member_banned',
        'member_unbanned',
        'member_restricted',
        'member_base_role_changed',
        'member_roles_updated',
        'member_custom_title_updated',
        'ownership_transferred',
    ],
    settings: [
        'chat_created',
        'chat_deleted',
        'info_updated',
        'avatar_updated',
        'avatar_deleted',
        'access_mode_changed',
        'lock_changed',
        'slow_mode_changed',
        'permissions_updated',
        'role_created',
        'role_updated',
        'role_deleted',
    ],
    invites: ['invite_created', 'invite_revoked', 'invites_revoked_all'],
};

const formatActorName = (user: ChatAuditLogItem['actor'], fallback: string): string => {
    if (!user) return fallback;
    const full = `${user.first_name || ''} ${user.last_name || ''}`.trim();
    return full || `@${user.username}`;
};

export default function GroupAuditLogsTab({
    logs,
    meta,
    isLoading,
    onLoadLogs,
}: GroupAuditLogsTabProps) {
    const { t } = useTranslation();
    const formatDate = useDateFormatter();
    const [category, setCategory] = useState<LogCategory>('all');

    const filteredLogs = useMemo(() => {
        if (category === 'all') return logs;
        const allowed = CATEGORY_ACTIONS[category];
        return logs.filter((log) => allowed.includes(log.action));
    }, [logs, category]);

    const hasMore = Boolean(meta && meta.current_page < meta.last_page);

    const categories: Array<{ id: LogCategory; label: string }> = [
        { id: 'all', label: t('chat.audit.filter_all') },
        { id: 'messages', label: t('chat.audit.filter_messages') },
        { id: 'members', label: t('chat.audit.filter_members') },
        { id: 'settings', label: t('chat.audit.filter_settings') },
        { id: 'invites', label: t('chat.audit.filter_invites') },
    ];

    const renderMetadataDetails = (log: ChatAuditLogItem): string[] => {
        const md = log.metadata;
        if (!md) return [];
        const parts: string[] = [];
        if (typeof md.reason === 'string' && md.reason.trim()) {
            parts.push(`${t('chat.audit.meta_reason')}: ${md.reason}`);
        }
        if (typeof md.revoked_count === 'number') {
            parts.push(t('chat.audit.meta_count', { count: md.revoked_count }));
        }
        if (typeof md.count === 'number') {
            parts.push(t('chat.audit.meta_count', { count: md.count }));
        }
        if (typeof md.slow_mode_seconds === 'number') {
            parts.push(t('chat.settings.slow_mode_badge', { seconds: md.slow_mode_seconds }));
        }
        if (typeof md.custom_title === 'string' && md.custom_title.trim()) {
            parts.push(md.custom_title);
        }
        if (typeof md.role === 'string' && md.role.trim()) {
            parts.push(t(`chat.roles.${md.role}`, { defaultValue: md.role }));
        }
        if (typeof md.access_mode === 'string' && md.access_mode.trim()) {
            parts.push(md.access_mode);
        }
        return parts;
    };

    return (
        <div className="flex flex-col gap-[10px]">
            <div className="flex items-center justify-between gap-[8px] flex-wrap">
                <div className="flex items-center gap-[4px] flex-wrap">
                    {categories.map((item) => (
                        <Button
                            key={item.id}
                            type="button"
                            variant={category === item.id ? 'primary' : 'secondary'}
                            onClick={() => setCategory(item.id)}
                            className="px-[8px] py-[3px] text-[10px]"
                        >
                            {item.label}
                        </Button>
                    ))}
                </div>
                <Button
                    type="button"
                    variant="secondary"
                    disabled={isLoading}
                    onClick={() => onLoadLogs?.(1, false)}
                    className="px-[8px] py-[3px] text-[10px]"
                >
                    {t('chat.audit.refresh')}
                </Button>
            </div>

            <div className="border border-border bg-bg-box divide-y divide-border">
                {isLoading && logs.length === 0 ? (
                    <div className="p-[20px] text-center text-text-muted">
                        {t('common.loading')}
                    </div>
                ) : filteredLogs.length === 0 ? (
                    <div className="p-[20px] text-center text-text-muted">
                        {t('chat.audit.empty')}
                    </div>
                ) : (
                    filteredLogs.map((log) => {
                        const actorName = formatActorName(log.actor, t('chat.audit.system_actor'));
                        const targetName = log.target_user
                            ? formatActorName(log.target_user, `@${log.target_user.username}`)
                            : null;
                        const details = renderMetadataDetails(log);
                        const preview = log.deleted_message_preview;

                        return (
                            <div key={log.id} className="p-[10px_12px] flex flex-col gap-[6px]">
                                <div className="flex items-start justify-between gap-[10px]">
                                    <div className="flex items-start gap-[9px] min-w-0 flex-1">
                                        <Avatar
                                            user={log.actor}
                                            className="w-[28px] h-[28px] object-cover border border-border shrink-0"
                                        />
                                        <div className="flex flex-col gap-[2px] min-w-0">
                                            <div className="leading-[1.35]">
                                                <span className="font-bold text-theme-link">
                                                    {actorName}
                                                </span>{' '}
                                                <span>
                                                    {t(`chat.audit.actions.${log.action}`, {
                                                        defaultValue: log.action,
                                                    })}
                                                </span>
                                                {targetName && (
                                                    <>
                                                        {' '}
                                                        <span className="font-bold text-text-main">
                                                            {targetName}
                                                        </span>
                                                    </>
                                                )}
                                            </div>
                                            {details.length > 0 && (
                                                <div className="text-[10px] text-text-muted">
                                                    {details.join(' · ')}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <span className="text-[10px] text-text-muted shrink-0 whitespace-nowrap tabular-nums">
                                        {formatDate(log.created_at)}
                                    </span>
                                </div>

                                {preview && (
                                    <div className="ml-[37px] px-[10px] py-[7px] bg-bg-page border-l-[2px] border-l-theme-error border border-border text-[11px] flex flex-col gap-[3px]">
                                        <div className="flex items-center justify-between gap-[6px] text-[10px] text-text-muted">
                                            <span className="font-bold text-theme-error">
                                                {t('chat.audit.deleted_message_label')}
                                            </span>
                                            {preview.created_at && (
                                                <span className="tabular-nums">
                                                    {formatDate(preview.created_at)}
                                                </span>
                                            )}
                                        </div>
                                        {preview.is_expired ? (
                                            <span className="italic text-text-muted text-[10px]">
                                                {t('chat.audit.deleted_message_expired')}
                                            </span>
                                        ) : (
                                            <>
                                                {preview.author && (
                                                    <span className="text-[10px] text-text-muted">
                                                        {formatActorName(preview.author, `@${preview.author.username}`)}
                                                    </span>
                                                )}
                                                {preview.text && (
                                                    <RichText
                                                        text={parseRichText(preview.text)}
                                                        className="post-text [&_p]:m-0 break-words"
                                                        limit={500}
                                                    />
                                                )}
                                                {preview.attachments_count > 0 && (
                                                    <span className="text-[10px] text-text-muted">
                                                        {t('chat.audit.attachments_count', {
                                                            count: preview.attachments_count,
                                                        })}
                                                    </span>
                                                )}
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })
                )}
            </div>

            {hasMore && (
                <div className="flex justify-center pt-[2px]">
                    <Button
                        type="button"
                        variant="secondary"
                        disabled={isLoading}
                        onClick={() => onLoadLogs?.((meta?.current_page ?? 1) + 1, true)}
                    >
                        {isLoading ? t('common.loading') : t('chat.audit.load_more')}
                    </Button>
                </div>
            )}
        </div>
    );
}