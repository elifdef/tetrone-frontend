import { useTranslation } from 'react-i18next';
import Avatar from '@ui/Avatar';
import RichText from '@common/RichText';
import MessageAttachmentsList from './MessageAttachmentsList';
import MessageShareableCard from './MessageShareableCard';
import { parseRichText, hasRichContent } from './utils/messageParser';
import { getUsernameBorderColor, getUsernameColorStyle } from './utils/usernameColor';
import type { MessageReplyData } from '@/types/chat';

const MAX_REPLY_DEPTH = 4;

export interface MessageReplyQuoteProps {
    replyTo?: MessageReplyData | MessageReplyData[] | null;
    isForwarded?: boolean;
    isSameForwardAuthor?: boolean;
    isClusterStart?: boolean;
    isClusterEnd?: boolean;
    onScrollToMessage?: (uuid: string) => void;
    currentUsername?: string | null;
    depth?: number;
}

const ForwardArrowSvg = () => (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="shrink-0">
        <polyline points="15 17 20 12 15 7" />
        <path d="M4 18v-2a4 4 0 0 1 4-4h12" />
    </svg>
);

export default function MessageReplyQuote({
    replyTo,
    isSameForwardAuthor = false,
    isClusterStart = false,
    isClusterEnd = false,
    onScrollToMessage,
    currentUsername,
    depth = 0,
}: MessageReplyQuoteProps) {
    const { t } = useTranslation();

    if (!replyTo || depth > MAX_REPLY_DEPTH) return null;

    if (Array.isArray(replyTo)) {
        return (
            <div className="flex flex-col gap-[2px]">
                {replyTo.map((item, idx) => (
                    <MessageReplyQuote
                        key={item.uuid || idx}
                        replyTo={item}
                        isForwarded={true}
                        isSameForwardAuthor={
                            idx > 0 &&
                            Boolean(replyTo[idx - 1]?.author?.username) &&
                            replyTo[idx - 1]?.author?.username === item.author?.username
                        }
                        isClusterStart={idx === 0}
                        isClusterEnd={idx === replyTo.length - 1}
                        onScrollToMessage={onScrollToMessage}
                        currentUsername={currentUsername}
                        depth={depth + 1}
                    />
                ))}
            </div>
        );
    }

    const rawColor = replyTo?.author?.personalization?.username_color;
    const borderColor = getUsernameBorderColor(rawColor);
    const nameStyle = getUsernameColorStyle(rawColor) ?? { color: 'var(--theme-link)' };
    const isClickable = Boolean(onScrollToMessage && replyTo.uuid);

    const handleJump = () => {
        if (isClickable && replyTo.uuid) {
            onScrollToMessage?.(replyTo.uuid);
        }
    };

    return (
        <div
            onClick={isClickable ? (e) => { e.stopPropagation(); handleJump(); } : undefined}
            role={isClickable ? 'button' : undefined}
            tabIndex={isClickable ? 0 : undefined}
            onKeyDown={
                isClickable
                    ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              e.stopPropagation();
                              handleJump();
                          }
                      }
                    : undefined
            }
            className={`relative pl-[12px] border-l-[2px] text-[11px] ${
                isClusterStart ? 'pt-[2px]' : 'pt-0'
            } ${isClusterEnd ? 'pb-[2px]' : 'pb-0'} ${isClickable ? 'cursor-pointer hover:bg-bg-hover/60' : ''}`}
            style={{ borderColor }}
        >
            {isClusterStart && (
                <div
                    className="flex items-center gap-[4px] text-[10px] font-bold pb-[3px] select-none"
                    style={{ color: borderColor }}
                >
                    <ForwardArrowSvg />
                    <span>{t('chat.viewer.forwarded_messages')}</span>
                </div>
            )}

            {!isSameForwardAuthor && (
                <div className="relative flex items-center gap-[6px] pt-[3px] pb-[2px]">
                    <span
                        className="absolute -left-[12px] top-[11px] w-[8px] h-[2px]"
                        style={{ backgroundColor: borderColor }}
                    />

                    {replyTo.author && (
                        <Avatar
                            user={replyTo.author}
                            className="w-[16px] h-[16px] object-cover border border-border shrink-0"
                        />
                    )}

                    <strong className="text-[11px] leading-none" style={nameStyle}>
                        {replyTo.sender_name}
                    </strong>

                    {replyTo.date && (
                        <span className="text-[10px] text-text-muted leading-none">
                            {replyTo.date}
                        </span>
                    )}
                </div>
            )}

            <div className="pl-[8px] py-[2px]">
                {replyTo.reply_to && (
                    <MessageReplyQuote
                        replyTo={replyTo.reply_to}
                        isForwarded={true}
                        isSameForwardAuthor={
                            Boolean(replyTo.reply_to.author?.username) &&
                            replyTo.reply_to.author?.username === replyTo.author?.username
                        }
                        isClusterStart={false}
                        isClusterEnd={false}
                        onScrollToMessage={onScrollToMessage}
                        depth={depth + 1}
                    />
                )}

                {hasRichContent(replyTo.text) && (
                    <div className="text-text-main text-[11px] leading-[1.4]">
                        <RichText
                            text={parseRichText(replyTo.text)}
                            className="post-text [&_p]:inline [&_p]:m-0"
                            limit={100000}
                        />
                    </div>
                )}

                {replyTo.shareable && (
                    <div onClick={(e) => e.stopPropagation()}>
                        <MessageShareableCard
                            shareable={replyTo.shareable}
                            currentUsername={currentUsername}
                        />
                    </div>
                )}

                {replyTo.files && replyTo.files.length > 0 && (
                    <div onClick={(e) => e.stopPropagation()}>
                        <MessageAttachmentsList files={replyTo.files} />
                    </div>
                )}
            </div>
        </div>
    );
}