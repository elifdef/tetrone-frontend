import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import Avatar from '@ui/Avatar';
import RichText from '@common/RichText';
import MessageActions from './MessageActions';
import MessageStatusTicks from './MessageStatusTicks';
import MessageContent from './message/MessageContent';
import ForwardedMessageBundle from './message/ForwardedMessageBundle';
import { parseRichText } from './utils/messageParser';
import { getUsernameColorStyle } from './utils/usernameColor';
import type { ChatData, ChatMessageItem, ChatRoleValue } from '@/types/chat';
import type { UserData } from '@/types/user';
import { isValidHexColor } from '@components/editor/presets';

export interface MessageItemProps {
    msg: ChatMessageItem;
    myself?: UserData | null;
    activeChat?: (ChatData & { onScrollToMessage?: (uuid: string) => void }) | null;
    isSelected: boolean;
    onToggleSelect: (itemUuids: string[], currentlySelected: boolean) => void;
    onToggleImportant: (uuids: string[]) => void;
    onForward: (uuids: string[]) => void;
    onReport: (uuid: string) => void;
    handleEditClick: (msg: ChatMessageItem) => void;
    handleDelete: (uuids: string[]) => void;
    setReplyingTo: (msg: ChatMessageItem) => void;
    togglePin: (uuid: string) => void;
}

export type GroupedMessageItem = ChatMessageItem & {
    isSameAuthor?: boolean;
    bundleUuids?: string[];
};

const CheckSvg = () => (
    <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
        <polyline points="20 6 9 17 4 12" />
    </svg>
);

export default React.memo(function MessageItem({
    msg,
    myself,
    activeChat,
    isSelected,
    onToggleSelect,
    onToggleImportant,
    onForward,
    onReport,
    handleEditClick,
    handleDelete,
    setReplyingTo,
    togglePin,
}: MessageItemProps) {
    const { t } = useTranslation();

    const isGroupSender = msg.author_type === 'group';
    const isForwarded = Boolean(msg.forwarded_from);

    const sender: Partial<UserData> = isGroupSender
        ? {
              username: activeChat?.slug,
              first_name: '',
              last_name: '',
              avatar: activeChat?.avatar ?? null,
          }
        : msg.isMine
          ? (myself || {})
          : (msg.author || {});

    const senderName = `${sender?.first_name || ''} ${sender?.last_name || ''}`.trim()
        || sender?.username
        || '';

    const senderLink = !isGroupSender && sender?.username
        ? `/${sender.username}`
        : '#';

    const senderParticipant = useMemo(() => {
        if (!activeChat?.is_group || isGroupSender || !sender?.username) return null;
        return (activeChat.participants || []).find(
            (p) => p.user?.username === sender.username
        ) ?? null;
    }, [activeChat?.is_group, activeChat?.participants, isGroupSender, sender?.username]);

    const authorCustomTitle = msg.author_custom_title ?? senderParticipant?.custom_title ?? null;
    const authorCustomRole = msg.author_custom_role ?? senderParticipant?.custom_role ?? null;
    const authorCustomRoleColor = isValidHexColor(authorCustomRole?.color)
        ? authorCustomRole.color
        : null;

    const senderRoleLabel = useMemo(() => {
        if (!activeChat?.is_group || isGroupSender) return null;
        const role: ChatRoleValue | null = senderParticipant?.role ?? null;
        if (role === 'owner') return t('chat.roles.owner');
        if (role === 'admin') return t('chat.roles.admin');
        if (role === 'moderator') return t('chat.roles.moderator');
        return null;
    }, [activeChat?.is_group, isGroupSender, senderParticipant?.role, t]);

    const timeString = useMemo(() => {
        if (!msg.created_at) return '';
        return new Date(msg.created_at).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
        });
    }, [msg.created_at]);

    if (msg.is_system) {
        return (
            <div
                id={`msg2-${msg.uuid}`}
                data-msg-id={msg.uuid}
                data-system-message="true"
                className="flex justify-center px-[12px] py-[4px] my-[4px]"
            >
                <div className="max-w-[85%] px-[10px] py-[3px] bg-bg-page border border-border text-[10px] text-text-muted text-center">
                    <RichText
                        text={parseRichText(msg.text)}
                        className="post-text [&_p]:inline [&_p]:m-0"
                        limit={100000}
                    />
                </div>
            </div>
        );
    }

    const itemUuids = msg.bundleUuids || [msg.uuid];

    return (
        <div
            id={`msg2-${msg.uuid}`}
            data-msg-id={msg.uuid}
            className={`group relative flex items-start gap-[8px] px-[6px] transition-colors ${
                msg.isSameAuthor
                    ? 'same-author pt-[2px] pb-[2px]'
                    : 'mt-[4px] py-[4px]'
            } ${
                isSelected
                    ? 'bg-[rgba(91,155,213,0.22)]'
                    : !msg.isMine && (!msg.read_at && msg.status !== 'read')
                        ? 'bg-[rgba(91,155,213,0.1)]'
                        : 'hover:bg-bg-hover'
            }`}
        >
            <div className="w-[18px] pt-[3px] flex justify-center shrink-0 select-none">
                <div
                    role="checkbox"
                    tabIndex={0}
                    aria-checked={isSelected}
                    onClick={() => onToggleSelect(itemUuids, isSelected)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onToggleSelect(itemUuids, isSelected);
                        }
                    }}
                    className={`w-[13px] h-[13px] border flex items-center justify-center cursor-pointer transition-opacity ${
                        isSelected
                            ? 'bg-theme-link border-theme-link text-white opacity-100'
                            : 'border-border bg-bg-box opacity-0 group-hover:opacity-100'
                    }`}
                >
                    {isSelected && <CheckSvg />}
                </div>
            </div>

            <div className="w-[34px] shrink-0">
                {!msg.isSameAuthor && (
                    isGroupSender ? (
                        <Avatar
                            type="conversation"
                            entity={{ avatar: activeChat?.avatar ?? null }}
                            alt=""
                            className="w-[34px] h-[34px] object-cover border border-border block"
                        />
                    ) : (
                        <Link to={senderLink}>
                            <Avatar
                                user={sender}
                                className="w-[34px] h-[34px] object-cover border border-border block"
                            />
                        </Link>
                    )
                )}
            </div>

            <div className="flex-1 min-w-0 pr-[110px]">
                {!msg.isSameAuthor && (
                    <div className="flex items-center gap-[6px] flex-wrap mb-[2px]">
                        {isGroupSender ? (
                            <span className="text-[11px] font-bold text-theme-link flex items-center gap-[4px]">
                                <RichText
                                    text={parseRichText(activeChat?.title || t('chat.badges.group_author'))}
                                    className="post-text [&_p]:inline [&_p]:m-0"
                                    limit={100000}
                                />
                                <span className="text-[9px] font-normal px-[4px] py-[0.5px] bg-bg-page border border-border text-text-muted">
                                    {t('chat.badges.group_author')}
                                </span>
                            </span>
                        ) : (
                            <>
                                <Link
                                    to={senderLink}
                                    className="text-[11px] font-bold hover:underline"
                                    style={getUsernameColorStyle(sender?.personalization?.username_color)}
                                >
                                    <strong>{senderName}</strong>
                                </Link>
                                {authorCustomRole ? (
                                    <span
                                        className="text-[9px] font-normal px-[4px] py-[0.5px] bg-bg-page border border-border text-text-muted inline-flex items-center"
                                        style={
                                            authorCustomRoleColor
                                                ? {
                                                      borderColor: authorCustomRoleColor,
                                                      color: authorCustomRoleColor,
                                                  }
                                                : undefined
                                        }
                                    >
                                        <RichText
                                            text={parseRichText(
                                                authorCustomRole.badge ??
                                                    authorCustomRole.name ??
                                                    authorCustomRole.name_plain
                                            )}
                                            className="post-text [&_p]:inline [&_p]:m-0"
                                            limit={100000}
                                        />
                                    </span>
                                ) : (authorCustomTitle || senderRoleLabel) && (
                                    <span className="text-[9px] font-normal px-[4px] py-[0.5px] bg-bg-page border border-border text-text-muted">
                                        {authorCustomTitle || senderRoleLabel}
                                    </span>
                                )}
                            </>
                        )}
                    </div>
                )}

                <div className="absolute right-[6px] top-[3px] flex items-center gap-[8px] z-10">
                    <MessageActions
                        msg={msg}
                        itemUuids={itemUuids}
                        onToggleImportant={onToggleImportant}
                        setReplyingTo={setReplyingTo}
                        onForward={onForward}
                        handleEditClick={handleEditClick}
                        togglePin={togglePin}
                        onReport={onReport}
                        handleDelete={handleDelete}
                    />

                    <MessageStatusTicks
                        msg={msg}
                        timeString={timeString}
                    />
                </div>

                {isForwarded ? (
                    <ForwardedMessageBundle
                        msg={msg}
                        myself={myself}
                        activeChat={activeChat}
                    />
                ) : (
                    <MessageContent
                        msg={msg}
                        myself={myself}
                        activeChat={activeChat}
                        showStatusBadges={true}
                    />
                )}
            </div>
        </div>
    );
});