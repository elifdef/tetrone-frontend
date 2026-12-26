import { useTranslation } from 'react-i18next';
import RichText from '@common/RichText';
import { isSafeUrl } from '@/features/chat/components/utils/chatMediaExtractor';
import { getPlainText, parseRichText } from '@/features/chat/components/utils/messageParser';
import type { ChatShareSummaryData } from '@/types/chat';
import Avatar from '@ui/Avatar';

export interface SharedChatCardProps {
    chat: ChatShareSummaryData;
    interactive?: boolean;
    className?: string;
}

export default function SharedChatCard({
    chat,
    className = '',
}: SharedChatCardProps) {
    const { t } = useTranslation();

    const descriptionText = chat.description
        ? getPlainText(parseRichText(chat.description)).trim()
        : '';
    const typeLabelKey = chat.is_group
        ? 'chat.badges.chat_group_label'
        : 'chat.badges.chat_private_label';
    const hasParticipantsCount =
        typeof chat.participants_count === 'number' && chat.participants_count > 0;

    return (
        <div
            className={`flex bg-bg-box border border-input-border overflow-hidden max-w-[390px] ${className}`}
        >
            <div
                className={`w-[5px] shrink-0 ${
                    chat.is_group ? 'bg-theme-brand' : 'bg-rt-quote-border'
                }`}
            />

            <div className="flex-1 min-w-0 p-[9px_10px] flex items-center gap-[10px]">
                {(chat.is_group) && (
                    <div className="w-[42px] h-[42px] p-[2px] bg-bg-page border border-input-border shrink-0 overflow-hidden">
                        {chat.is_group ? (
                            <Avatar
                                type="conversation"
                                entity={{
                                    avatar: chat.avatar,
                                    name: getPlainText(parseRichText(chat.title)),
                                }}
                                alt=""
                                className="w-full h-full object-cover block"
                            />
                        ) : (
                            <img
                                src={safeAvatar ?? ''}
                                alt=""
                                className="w-full h-full object-cover block"
                            />
                        )}
                    </div>
                )}

                <div className="min-w-0 flex-1 flex flex-col gap-[2px]">
                    <span className="text-[9px] font-bold uppercase tracking-[0.4px] text-section-text truncate">
                        {t('chat.badges.shared_chat')}
                    </span>
                    <div className="text-[12px] font-bold text-text-main truncate leading-[1.25]">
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

            <div className="min-w-[88px] max-w-[112px] shrink-0 bg-section-bg border-l border-dashed border-input-border px-[8px] py-[9px] flex flex-col items-center justify-center text-center gap-[4px]">
                <span className="px-[5px] py-[2px] text-[9px] font-bold uppercase tracking-[0.3px] bg-bg-box border border-border text-section-text leading-tight break-words max-w-full">
                    {t(typeLabelKey)}
                </span>
                {hasParticipantsCount && (
                    <span className="text-[10px] font-bold text-text-main leading-tight">
                        {t('chat.shared_tab.members_count', { count: chat.participants_count })}
                    </span>
                )}
            </div>
        </div>
    );
}