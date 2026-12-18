import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useDateFormatter } from '@hooks/useDateFormatter';
import Avatar from '@ui/Avatar';
import Button from '@ui/Button';
import type { ChatData } from '@/types/chat';
import type { UserData } from '@/types/user';

export interface PrivateChatInfoSectionProps {
    chat: ChatData;
    currentUser: UserData | null | undefined;
    onBlockUser?: () => void;
    onDeleteChat?: () => void;
    onClose?: () => void;
}

export default function PrivateChatInfoSection({
    chat,
    currentUser,
    onBlockUser,
    onDeleteChat,
    onClose,
}: PrivateChatInfoSectionProps) {
    const { t } = useTranslation();
    const formatDate = useDateFormatter();

    const targetUser = chat.target_user;
    const isDeleted = Boolean(targetUser?.is_deleted);
    const hasProfileLink = Boolean(!isDeleted && targetUser?.username);
    const displayName = isDeleted
        ? t('chat.deleted_user')
        : `${targetUser?.first_name || ''} ${targetUser?.last_name || ''}`.trim() || targetUser?.username || '';

    const initiatorName = !chat.initiator_username || chat.initiator_username === currentUser?.username
        ? t('chat.you')
        : (isDeleted ? t('chat.deleted_user') : (targetUser?.first_name || `@${chat.initiator_username}`));

    const startedAt = chat.created_at || chat.updated_at;

    return (
        <div className="flex flex-col">
            <div className="flex items-center gap-[15px] p-[15px] border border-border bg-bg-page">
                {hasProfileLink && targetUser?.username ? (
                    <Link to={`/${targetUser.username}`} onClick={() => onClose?.()}>
                        <Avatar
                            user={targetUser}
                            className="w-[80px] h-[80px] object-cover border border-border shadow-sm"
                        />
                    </Link>
                ) : (
                    <Avatar
                        user={targetUser}
                        className="w-[80px] h-[80px] object-cover border border-border shadow-sm"
                    />
                )}
                <div className="flex flex-col gap-[4px] flex-1 min-w-0">
                    {hasProfileLink && targetUser?.username ? (
                        <Link
                            to={`/${targetUser.username}`}
                            onClick={() => onClose?.()}
                            className="font-bold text-[14px] text-theme-link hover:underline"
                        >
                            {displayName}
                        </Link>
                    ) : (
                        <span className="font-bold text-[14px] text-text-muted">
                            {displayName}
                        </span>
                    )}
                    {hasProfileLink && targetUser?.username && (
                        <span className="text-[11px] text-text-muted">
                            @{targetUser.username}
                        </span>
                    )}
                    <div className="text-[11px] text-text-main mt-[5px] bg-[rgba(128,128,128,0.05)] p-[6px] border border-border">
                        {t('chat.info_modal.chat_started')}: <b>{initiatorName}</b>
                        {startedAt ? ` (${formatDate(startedAt)})` : ''}
                    </div>
                    <div className="flex gap-[8px] mt-[10px]">
                        {hasProfileLink && (
                            <Button variant="danger" onClick={onBlockUser}>
                                {t('chat.info_modal.block')}
                            </Button>
                        )}
                        <Button variant="danger" onClick={onDeleteChat}>
                            {t('chat.info_modal.delete_for_both')}
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}