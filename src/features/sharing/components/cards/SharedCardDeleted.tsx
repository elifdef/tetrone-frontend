import { useTranslation } from 'react-i18next';
import { GroupIcon } from '@ui/Icons';
import { getShareDeletedKey } from '@features/sharing/utils/sharePermissions';
import type { SharedEntityType } from '@/types/chat';

export interface SharedCardDeletedProps {
    type: SharedEntityType;
    className?: string;
}

const DeletedTypeIcon = ({ type }: { type: SharedEntityType }) => {
    if (type === 'space' || type === 'chat') {
        return <GroupIcon size={15} />;
    }

    if (type === 'comment') {
        return (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
        );
    }

    if (type === 'sticker_pack') {
        return (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h9l7-7V5a2 2 0 0 0-2-2z" />
                <polyline points="14 21 14 14 21 14" />
            </svg>
        );
    }

    if (type === 'user') {
        return (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
            </svg>
        );
    }

    return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <rect x="3" y="4" width="18" height="16" />
            <line x1="7" y1="9" x2="17" y2="9" />
            <line x1="7" y1="13" x2="17" y2="13" />
        </svg>
    );
};

const TYPE_LABEL_KEY_MAP: Record<SharedEntityType, string> = {
    post: 'chat.shared_tab.type_post',
    comment: 'chat.shared_tab.type_comment',
    user: 'chat.shared_tab.type_user',
    space: 'chat.shared_tab.type_space',
    sticker_pack: 'chat.shared_tab.type_sticker_pack',
    chat: 'chat.shared_tab.type_chat',
};

export default function SharedCardDeleted({
    type,
    className = '',
}: SharedCardDeletedProps) {
    const { t } = useTranslation();

    return (
        <div
            className={`flex items-center gap-[10px] p-[9px_11px] bg-bg-page border border-dashed border-border max-w-[380px] ${className}`}
        >
            <div className="w-[32px] h-[32px] border border-dashed border-border bg-bg-box flex items-center justify-center text-text-muted shrink-0">
                <DeletedTypeIcon type={type} />
            </div>
            <div className="min-w-0 flex flex-col gap-[1px]">
                <span className="text-[9px] font-bold uppercase tracking-wider text-text-muted">
                    {t(TYPE_LABEL_KEY_MAP[type])}
                </span>
                <span className="text-[11px] text-text-muted italic break-words">
                    {t(getShareDeletedKey(type))}
                </span>
            </div>
        </div>
    );
}