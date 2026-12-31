import { useState, useMemo, useCallback, type Dispatch, type SetStateAction } from 'react';
import { useTranslation } from 'react-i18next';
import ChatScrollContainer, {
    type ChatNewMessagePreview,
} from './ChatScrollContainer';
import MessageItem from './MessageItem';
import ChatComposer from './ChatComposer';
import type { ChatComposerProps } from './ChatComposer';
import ChatWindowHeader from './window/ChatWindowHeader';
import ChatSearchBar from './window/ChatSearchBar';
import PinnedMessageBanner from './window/PinnedMessageBanner';
import { useLocalMessageSearch } from './hooks/useLocalMessageSearch';
import type { ChatDraftText } from './hooks/useChatDrafts';
import { groupMessagesByDay } from './utils/messageGrouper';
import { getPlainText } from './utils/messageParser';
import type { ChatData, ChatMessageItem } from '@/types/chat';
import type { UserData } from '@/types/user';

interface GroupedMessageDay {
    dateKey: string;
    label: string;
    items: ChatMessageItem[];
}

interface ScrollTargetState {
    chatSlug: string;
    uuid: string;
    key: number;
}

export interface ChatWindowProps extends Omit<ChatComposerProps, 'myself' | 'activeChat' | 'canSendAsGroup' | 'targetUser' | 'targetAvatar' | 'text' | 'setText'> {
    text: ChatDraftText;
    setText: Dispatch<SetStateAction<ChatDraftText>>;
    currentUser: UserData | null | undefined;
    activeChat: ChatData;
    messages: ChatMessageItem[];
    selectedMessageUuids: string[];
    toggleSelectMessage: (uuid: string) => void;
    clearSelectedMessages: () => void;
    toggleImportantMessage: (uuid: string) => void;
    handleBulkImportant: () => void;
    handleBulkDelete: (deleteForBoth?: boolean) => void;
    handleEditClick: (msg: ChatMessageItem) => void;
    handleDelete: (uuid: string) => void;
    setReplyingTo: (msg: ChatMessageItem) => void;
    togglePin: (uuid: string) => void;
    isTyping?: boolean;
    isLoadingInitial?: boolean;
    isLoadingMore?: boolean;
    hasMoreMessages?: boolean;
    onLoadMore?: () => void;
    onNearBottomChange?: (isNearBottom: boolean) => void;
    onJumpToBottom?: () => void;
    canWrite?: boolean;
    cantWriteReason?: string;
    onOpenInfo?: () => void;
    onScrollToMessage?: (uuid: string) => void;
    getTypingText: (chat: ChatData, forceTyping?: boolean) => string;
    onStartForward: (uuids: string[]) => void;
    onOpenDateModal: (dateKey: string) => void;
    onOpenReportModal: (uuid: string) => void;
}

export default function ChatWindow(props: ChatWindowProps) {
    const {
        currentUser,
        activeChat,
        messages,
        selectedMessageUuids,
        toggleSelectMessage,
        clearSelectedMessages,
        toggleImportantMessage,
        handleBulkImportant,
        handleBulkDelete,
        handleEditClick,
        handleDelete,
        setReplyingTo,
        togglePin,
        isTyping = false,
        isLoadingInitial = false,
        isLoadingMore = false,
        hasMoreMessages = false,
        onLoadMore,
        onNearBottomChange,
        onJumpToBottom,
        canWrite = true,
        cantWriteReason,
        onOpenInfo,
        onScrollToMessage,
        getTypingText,
        onStartForward,
        onOpenDateModal,
        onOpenReportModal,
    } = props;

    const [scrollTarget, setScrollTarget] = useState<ScrollTargetState | null>(null);

    const handleScrollToMessage = useCallback(
        (uuid: string) => {
            setScrollTarget((prev) => ({
                chatSlug: activeChat.slug,
                uuid,
                key: (prev?.key ?? 0) + 1,
            }));
            onScrollToMessage?.(uuid);
        },
        [activeChat.slug, onScrollToMessage]
    );

    const activeScrollTarget =
        scrollTarget?.chatSlug === activeChat.slug ? scrollTarget : null;

    const {
        isSearchOpen,
        toggleSearch,
        messageSearchQuery,
        setMessageSearchQuery,
        matchCount,
        activeMatchIndex,
        activeMatchUuid,
        hasJumpedToActive,
        isScanningHistory,
        jumpToActiveMatch,
        handleSearchSubmit,
        loadOlderAndFindMatch,
        goToPrevMatch,
        goToNextMatch,
    } = useLocalMessageSearch(messages, {
        resetKey: activeChat.slug,
        hasMoreMessages,
        isLoadingMore,
        onLoadMore,
        onScrollToMessage: handleScrollToMessage,
    });

    const highlightedMessageUuid =
        isSearchOpen && hasJumpedToActive ? activeMatchUuid : null;

    const { t, i18n } = useTranslation();

    const pinnedMessage = useMemo(() => messages.find((m) => m.is_pinned), [messages]);
    const typingLabel = getTypingText(activeChat, isTyping);

    const firstMessageKey = messages.length > 0 ? messages[0].uuid : null;
    const latestMessage = messages.length > 0 ? messages[messages.length - 1] : null;
    const latestMessageKey = latestMessage?.uuid ?? null;

    const latestMessageIsMine = useMemo(() => {
        if (!latestMessage || latestMessage.is_system) return false;
        if (latestMessage.isMine) return true;
        return Boolean(
            currentUser?.username &&
                latestMessage.author_type !== 'group' &&
                latestMessage.author?.username === currentUser.username
        );
    }, [latestMessage, currentUser?.username]);

    const latestMessagePreview = useMemo<ChatNewMessagePreview | null>(() => {
        if (!latestMessage) return null;

        const authorName = latestMessage.is_system
            ? null
            : latestMessage.author_type === 'group'
              ? getPlainText(activeChat.title)
              : latestMessage.isMine
                ? currentUser?.first_name || currentUser?.username || null
                : latestMessage.author?.first_name ||
                  latestMessage.author?.username ||
                  activeChat.target_user?.first_name ||
                  activeChat.target_user?.username ||
                  null;

        const plainText = getPlainText(latestMessage.text);
        let fallbackText = '';
        if (!plainText) {
            if ((latestMessage.files?.length ?? 0) > 0) {
                const firstType = latestMessage.files?.[0]?.type || '';
                if (firstType.startsWith('image/')) {
                    fallbackText = t('common.photo');
                } else if (firstType.startsWith('video/')) {
                    fallbackText = t('common.video');
                } else if (firstType.startsWith('audio/')) {
                    fallbackText = t('common.audio');
                } else {
                    fallbackText = t('common.document');
                }
            } else if (latestMessage.shareable) {
                fallbackText =
                    latestMessage.shareable.type === 'post'
                        ? t('common.post')
                        : latestMessage.shareable.type === 'comment'
                          ? t('common.comment')
                          : t('common.attachment');
            }
        }

        return {
            uuid: latestMessage.uuid,
            authorName,
            text: plainText || fallbackText || null,
        };
    }, [
        latestMessage,
        activeChat.title,
        activeChat.target_user,
        currentUser?.first_name,
        currentUser?.username,
        t,
    ]);

    const groupedMessageDays = useMemo(
        () => groupMessagesByDay(messages, currentUser, activeChat, i18n.language || 'uk-UA') as GroupedMessageDay[],
        [messages, currentUser, activeChat, i18n.language]
    );

    const floatingDateLabel = groupedMessageDays.length > 0
        ? groupedMessageDays[groupedMessageDays.length - 1].label
        : '';

    const canDeleteSelected = useMemo(() => {
        if (selectedMessageUuids.length === 0) return false;
        const selectedMsgs = messages.filter((m) => selectedMessageUuids.includes(m.uuid));
        return selectedMsgs.length > 0 && selectedMsgs.every((m) => Boolean(m.can_delete));
    }, [messages, selectedMessageUuids]);

    const canSendAsGroup = Boolean(
        activeChat.is_group && (
            activeChat.owner_username === currentUser?.username ||
            activeChat.my_role === 'owner' ||
            activeChat.my_role === 'admin' ||
            activeChat.participants?.some(
                (p) => p.user?.username === currentUser?.username && (p.role === 'owner' || p.role === 'admin')
            )
        )
    );

    const canPinMessages = Boolean(
        activeChat.can_pin ??
            (!activeChat.is_group ||
                pinnedMessage?.can_pin ||
                activeChat.my_permissions?.pin_messages ||
                activeChat.my_role === 'owner' ||
                activeChat.my_role === 'admin')
    );

    const handleToggleItemSelect = useCallback((itemUuids: string[], currentlySelected: boolean) => {
        if (itemUuids.length === 1) {
            toggleSelectMessage(itemUuids[0]);
            return;
        }
        if (currentlySelected) {
            itemUuids.forEach((u) => {
                if (selectedMessageUuids.includes(u)) toggleSelectMessage(u);
            });
        } else {
            itemUuids.forEach((u) => {
                if (!selectedMessageUuids.includes(u)) toggleSelectMessage(u);
            });
        }
    }, [selectedMessageUuids, toggleSelectMessage]);

    const handleToggleBundleImportant = useCallback((itemUuids: string[]) => {
        itemUuids.forEach((u) => toggleImportantMessage(u));
    }, [toggleImportantMessage]);

    const handleDeleteBundle = useCallback((itemUuids: string[]) => {
        itemUuids.forEach((u) => handleDelete(u));
    }, [handleDelete]);

    return (
        <div className="im_page page-other flex flex-col flex-1 min-h-0">
            <ChatWindowHeader
                activeChat={activeChat}
                typingLabel={typingLabel}
                selectedMessageUuids={selectedMessageUuids}
                canDeleteSelected={canDeleteSelected}
                onOpenInfo={onOpenInfo}
                onStartForward={onStartForward}
                handleBulkImportant={handleBulkImportant}
                handleBulkDelete={handleBulkDelete}
                clearSelectedMessages={clearSelectedMessages}
                toggleSearch={toggleSearch}
            />

            <ChatSearchBar
                isOpen={isSearchOpen}
                query={messageSearchQuery}
                matchCount={matchCount}
                activeMatchIndex={activeMatchIndex}
                hasMoreHistory={hasMoreMessages}
                isLoadingMore={isLoadingMore}
                isScanningHistory={isScanningHistory}
                onChange={setMessageSearchQuery}
                onFind={jumpToActiveMatch}
                onSubmit={handleSearchSubmit}
                onPrevMatch={goToPrevMatch}
                onNextMatch={goToNextMatch}
                onLoadMoreHistory={loadOlderAndFindMatch}
                onClose={toggleSearch}
            />

            <PinnedMessageBanner
                pinnedMessage={pinnedMessage}
                activeChat={activeChat}
                currentUser={currentUser}
                canUnpin={canPinMessages}
                onScrollToMessage={handleScrollToMessage}
                onUnpin={togglePin}
            />

            <ChatScrollContainer
                chatKey={activeChat.slug}
                messagesLength={messages.length}
                isLoadingMore={isLoadingMore}
                isLoadingInitial={isLoadingInitial}
                hasMore={hasMoreMessages}
                onLoadMore={onLoadMore}
                scrollToUuid={activeScrollTarget?.uuid ?? null}
                scrollRequestKey={activeScrollTarget?.key ?? 0}
                firstMessageKey={firstMessageKey}
                latestMessageKey={latestMessageKey}
                latestMessageIsMine={latestMessageIsMine}
                latestMessagePreview={latestMessagePreview}
                externalUnreadCount={activeChat.unread_count}
                disableAutoScroll={Boolean(isSearchOpen && messageSearchQuery.trim())}
                onNearBottomChange={onNearBottomChange}
                onJumpToBottom={onJumpToBottom}
                className="relative flex flex-col flex-1 min-h-[460px] max-h-[calc(100vh-225px)] overflow-y-auto custom-scrollbar bg-bg-box px-[10px] py-[8px]"
            >
                {floatingDateLabel && (
                    <div className="sticky top-[4px] z-10 flex justify-center pointer-events-none mb-[4px]">
                        <b className="px-[10px] py-[2px] text-[10px] bg-header-bg border border-border text-text-muted shadow-sm">
                            {floatingDateLabel}
                        </b>
                    </div>
                )}

                {groupedMessageDays.length === 0 ? (
                    <div className="p-[24px] text-center text-[11px] text-text-muted italic">
                        {activeChat?.is_saved ? t('chat.saved_meme') : t('chat.empty.messages')}
                    </div>
                ) : (
                    <div className="flex flex-col gap-[6px]">
                        {groupedMessageDays.map((dayGroup) => (
                            <div key={dayGroup.dateKey} className="flex flex-col">
                                <div className="flex justify-center my-[6px]">
                                    <b
                                        onClick={() => onOpenDateModal(dayGroup.dateKey)}
                                        title={t('chat.viewer.select_date_title')}
                                        className="text-[11px] text-text-muted font-bold cursor-pointer hover:underline"
                                    >
                                        {dayGroup.label}
                                    </b>
                                </div>

                                <div className="flex flex-col">
                                    {dayGroup.items.map((msg) => {
                                        const itemUuids = msg.bundleUuids || [msg.uuid];
                                        const isItemSelected = itemUuids.every((u: string) => selectedMessageUuids.includes(u));
                                        const isItemHighlighted = Boolean(
                                            highlightedMessageUuid &&
                                                itemUuids.includes(highlightedMessageUuid)
                                        );
                                        return (
                                            <MessageItem
                                                key={msg.uuid}
                                                msg={msg}
                                                myself={currentUser}
                                                activeChat={activeChat}
                                                isSelected={isItemSelected}
                                                isHighlighted={isItemHighlighted}
                                                onToggleSelect={handleToggleItemSelect}
                                                onToggleImportant={handleToggleBundleImportant}
                                                onForward={onStartForward}
                                                onReport={onOpenReportModal}
                                                handleEditClick={handleEditClick}
                                                handleDelete={handleDeleteBundle}
                                                setReplyingTo={setReplyingTo}
                                                togglePin={togglePin}
                                            />
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </ChatScrollContainer>

            <div className="flex flex-col border-t border-border bg-header-bg">
                {canWrite ? (
                    <ChatComposer
                        {...props}
                        text={typeof props.text === 'string' ? null : props.text}
                        setText={(val) => props.setText(val)}
                        myself={currentUser}
                        activeChat={activeChat}
                        canSendAsGroup={canSendAsGroup}
                        targetUser={activeChat.is_group ? null : activeChat.target_user}
                        targetAvatar={activeChat.is_group ? activeChat.avatar : null}
                    />
                ) : (
                    <div className="p-[16px] text-center text-[11px] text-text-muted italic bg-bg-box">
                        {cantWriteReason || t('chat.cannot_write')}
                    </div>
                )}
            </div>
        </div>
    );
}