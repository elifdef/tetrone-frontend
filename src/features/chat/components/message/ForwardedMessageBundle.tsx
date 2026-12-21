import React from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import Avatar from '@ui/Avatar';
import { GroupIcon } from '@ui/Icons';
import NestedForwardChain from './NestedForwardChain';
import MessageContent from './MessageContent';
import { getUsernameColorStyle } from '../utils/usernameColor';
import { getPlainText } from '../utils/messageParser';
import { isSafeUrl } from '../utils/chatMediaExtractor';
import type { ChatData, ChatMessageItem } from '@/types/chat';
import type { TipTapDoc, UserData } from '@/types/user';

export interface ForwardedMessageBundleProps {
    msg: ChatMessageItem;
    myself?: UserData | null;
    activeChat?: (ChatData & { onScrollToMessage?: (uuid: string) => void }) | null;
}

interface ForwardSourceMeta {
    author_type?: 'user' | 'group' | string;
    group_title?: TipTapDoc | string | null;
    group_avatar?: string | null;
}

export default React.memo(function ForwardedMessageBundle({
    msg,
    myself,
    activeChat,
}: ForwardedMessageBundleProps) {
    const { t } = useTranslation();
    const items = msg.forwardedItems || [msg];

    return (
        <div className="mt-[2px] pl-[10px] border-l-[2px] border-theme-link flex flex-col gap-[3px]">
            {items.map((fItem, idx) => {
                const orig = fItem.forwarded_from as (ChatMessageItem['forwarded_from'] & ForwardSourceMeta) | undefined;
                const isGroupAuthor = orig?.author_type === 'group';
                const groupTitleText = orig?.group_title ? getPlainText(orig.group_title) : '';
                const origAuthor = orig?.author ?? null;
                const origName = isGroupAuthor
                    ? (groupTitleText || orig?.sender_name || t('chat.badges.group_author'))
                    : (orig?.sender_name ||
                        [origAuthor?.first_name, origAuthor?.last_name].filter(Boolean).join(' ') ||
                        origAuthor?.username ||
                        '');
                const origLink = !isGroupAuthor && origAuthor?.username ? `/${origAuthor.username}` : null;
                const origStyle = !isGroupAuthor
                    ? getUsernameColorStyle(origAuthor?.personalization?.username_color)
                    : undefined;

                const prevOrig = idx > 0
                    ? (items[idx - 1]?.forwarded_from as (ChatMessageItem['forwarded_from'] & ForwardSourceMeta) | undefined)
                    : null;
                const isSameOrigAuthor = Boolean(
                    !isGroupAuthor &&
                        prevOrig?.author_type !== 'group' &&
                        prevOrig?.author?.username &&
                        origAuthor?.username &&
                        prevOrig.author.username === origAuthor.username
                );

                const content = (
                    <MessageContent
                        msg={fItem}
                        myself={myself}
                        activeChat={activeChat}
                        showStatusBadges={true}
                    />
                );

                return (
                    <div
                        key={fItem.uuid || idx}
                        id={fItem.uuid !== msg.uuid ? `msg2-${fItem.uuid}` : undefined}
                        className={`flex items-start gap-[8px] ${isSameOrigAuthor ? 'pt-[1px]' : 'pt-[3px]'}`}
                    >
                        <div className="w-[30px] shrink-0">
                            {!isSameOrigAuthor &&
                                (isGroupAuthor ? (
                                    orig?.group_avatar && isSafeUrl(orig.group_avatar) ? (
                                        <img
                                            src={orig.group_avatar}
                                            alt=""
                                            className="w-[30px] h-[30px] object-cover border border-border block"
                                        />
                                    ) : (
                                        <div className="w-[30px] h-[30px] bg-bg-page border border-border flex items-center justify-center text-text-muted">
                                            <GroupIcon size={16} />
                                        </div>
                                    )
                                ) : origLink ? (
                                    <Link to={origLink}>
                                        <Avatar
                                            user={origAuthor}
                                            className="w-[30px] h-[30px] object-cover border border-border block"
                                        />
                                    </Link>
                                ) : (
                                    <Avatar
                                        user={origAuthor}
                                        className="w-[30px] h-[30px] object-cover border border-border block"
                                    />
                                ))}
                        </div>

                        <div className="flex-1 min-w-0">
                            {!isSameOrigAuthor && (
                                <div className="flex items-center flex-wrap gap-[6px] mb-[2px]">
                                    {origLink ? (
                                        <Link
                                            to={origLink}
                                            className="text-[11px] font-bold hover:underline"
                                            style={origStyle}
                                        >
                                            <strong>{origName}</strong>
                                        </Link>
                                    ) : (
                                        <strong className="text-[11px]" style={origStyle}>
                                            {origName}
                                        </strong>
                                    )}
                                    {!isGroupAuthor && groupTitleText && (
                                        <span className="inline-flex items-center gap-[4px] text-[10px] text-text-muted">
                                            {orig?.group_avatar && isSafeUrl(orig.group_avatar) && (
                                                <img
                                                    src={orig.group_avatar}
                                                    alt=""
                                                    className="w-[14px] h-[14px] object-cover border border-border"
                                                />
                                            )}
                                            <span>{t('chat.forward_source.from_group', { title: groupTitleText })}</span>
                                        </span>
                                    )}
                                    {orig?.date && (
                                        <span className="text-[10px] text-text-muted">{orig.date}</span>
                                    )}
                                </div>
                            )}

                            {orig?.forwarded_from ? (
                                <NestedForwardChain chain={orig.forwarded_from} depth={2}>
                                    {content}
                                </NestedForwardChain>
                            ) : (
                                content
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
});