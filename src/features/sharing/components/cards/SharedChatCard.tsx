import { useTranslation } from 'react-i18next';
import RichText from '@common/RichText';
import { GroupIcon } from '@ui/Icons';
import { isSafeUrl } from '@/features/chat/components/utils/chatMediaExtractor';
import { getPlainText, parseRichText } from '@/features/chat/components/utils/messageParser';
import type { ChatShareSummaryData } from '@/types/chat';

export interface SharedChatCardProps {
    chat: ChatShareSummaryData;
    interactive?: boolean;
    className?: string;
}

const ChatThreadIcon = () => (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
        <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
    </svg>
);

export default function SharedChatCard({
    chat,
    className = '',
}: SharedChatCardProps) {
    const { t } = useTranslation();

    const safeAvatar = isSafeUrl(chat.avatar) ? chat.avatar : null;
    const descriptionText = chat.description
        ? getPlainText(parseRichText(chat.description)).trim()
        : '';
    const typeLabelKey = chat.is_group
        ? 'chat.badges.chat_group_label'
        : 'chat.badges.chat_private_label';

    return (
        <div
            className={`flex bg-bg-box border border-border overflow-hidden max-w-[380px] ${className}`}
        >
            <div
                className={`w-[4px] shrink-0 ${
                    chat.is_group ? 'bg-theme-brand' : 'bg-text-muted/40'
                }`}
            />

            <div className="flex-1 min-w-0 flex flex-col">
                <div className="flex items-center justify-between gap-[8px] px-[10px] py-[4px] bg-bg-page border-b border-border">
                    <span className="inline-flex items-center gap-[5px] text-[10px] font-bold text-theme-link uppercase tracking-wider">
                        <ChatThreadIcon />
                        <span>{t('chat.badges.shared_chat')}</span>
                    </span>
                    <span className="px-[5px] py-[1px] text-[9px] font-bold bg-bg-box border border-border text-text-muted shrink-0">
                        {t(typeLabelKey)}
                    </span>
                </div>

                <div className="p-[10px] flex items-center gap-[10px]">
                    {safeAvatar ? (
                        <img
                            src={safeAvatar}
                            alt=""
                            className="w-[44px] h-[44px] object-cover border border-border shrink-0"
                        />
                    ) : (
                        <div className="w-[44px] h-[44px] bg-bg-page border border-border flex items-center justify-center text-text-muted shrink-0">
                            <GroupIcon size={18} />
                        </div>
                    )}

                    <div className="min-w-0 flex-1 flex flex-col gap-[2px]">
                        <div className="text-[12px] font-bold text-text-main truncate">
                            <RichText
                                text={parseRichText(chat.title)}
                                className="post-text [&_p]:inline [&_p]:m-0"
                                limit={100000}
                            />
                        </div>
                        {descriptionText && (
                            <p className="m-0 text-[10px] text-text-muted leading-[1.35] line-clamp-2 break-words">
                                {descriptionText}
                            </p>
                        )}
                    </div>
                </div>

                {typeof chat.participants_count === 'number' && chat.participants_count > 0 && (
                    <div className="px-[10px] py-[4px] bg-bg-page border-t border-dashed border-border text-[10px] text-text-muted">
                        {t('chat.shared_tab.members_count', { count: chat.participants_count })}
                    </div>
                )}
            </div>
        </div>
    );
}