import { useTranslation } from 'react-i18next';
import { getShareDeletedKey } from '@features/sharing/utils/sharePermissions';
import type { SharedEntityType } from '@/types/chat';

export interface SharedCardDeletedProps {
    type: SharedEntityType;
    className?: string;
}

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
            className={`flex items-center justify-between gap-[10px] px-[10px] py-[8px] bg-bg-page border border-dashed border-input-border border-l-[3px] border-l-text-muted/50 max-w-[380px] ${className}`}
        >
            <span className="min-w-0 text-[11px] text-text-muted italic leading-[1.35] break-words">
                {t(getShareDeletedKey(type))}
            </span>
            <span className="px-[5px] py-[2px] bg-bg-box border border-dashed border-border text-[9px] font-bold uppercase tracking-[0.4px] text-text-muted shrink-0 leading-none">
                {t(TYPE_LABEL_KEY_MAP[type])}
            </span>
        </div>
    );
}