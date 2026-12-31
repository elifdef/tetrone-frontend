import { useState, useCallback, useMemo, useEffect, useContext, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { AuthContext } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { ChatContext } from '@/context/ChatContext';
import chatService from '@/services/chat.service';
import friendService from '@/services/friend.service';
import { getPlainText } from '../utils/messageParser';
import { hydrateCompactMessage, mergeChatHeader } from '../utils/chatHelpers';
import { notifyError } from '@/components/common/Notify';
import { useChatDrafts } from './useChatDrafts';
import { useChatSocket, type ChatSocketLike } from './useChatSocket';
import { useChatListActions } from './useChatListActions';
import { useMessageActions } from './useMessageActions';
import { useGroupActions } from './useGroupActions';
import type { ChatData, ChatMessageItem, PendingForwardState } from '@/types/chat';
import type { UserData } from '@/types/user';

export type { PendingForwardState };

const compareMessagesChronologically = (a: ChatMessageItem, b: ChatMessageItem): number => {
    const timeDiff = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    return timeDiff !== 0 ? timeDiff : a.uuid.localeCompare(b.uuid);
};

export function useChatPage() {
    const { t } = useTranslation();
    const { user: currentUser = null } = useContext(AuthContext);
    const socketContext = useSocket();
    const socket = socketContext?.socket as ChatSocketLike | null | undefined;
    const { chats, setChats } = useContext(ChatContext);
    const [searchParams, setSearchParams] = useSearchParams();

    const activeChatSlug = useMemo<string | null>(() => {
        if (searchParams.has('saved')) return 'saved';
        return searchParams.get('dm') || searchParams.get('gc') || null;
    }, [searchParams]);

    const [messagesMap, setMessagesMap] = useState<Record<string, ChatMessageItem[]>>({});
    const [openedChatSlugs, setOpenedChatSlugs] = useState<string[]>(() =>
        activeChatSlug ? [activeChatSlug] : []
    );
    const [selectedMessageUuids, setSelectedMessageUuids] = useState<string[]>([]);
    const [friendsList, setFriendsList] = useState<UserData[]>([]);
    const [sendAsGroup, setSendAsGroup] = useState<boolean>(false);

    const activeChatSlugRef = useRef<string | null>(activeChatSlug);
    useEffect(() => {
        activeChatSlugRef.current = activeChatSlug;
    }, [activeChatSlug]);

    useEffect(() => {
        const controller = new AbortController();
        friendService
            .getList('friends', '', controller.signal)
            .onSuccess((res) => {
                if (!controller.signal.aborted) {
                    setFriendsList(Array.isArray(res?.users) ? res.users : []);
                }
            })
            .onError(() => {
                if (!controller.signal.aborted) {
                    setFriendsList([]);
                }
            });

        return () => controller.abort();
    }, []);

    const [editorResetKey, setEditorResetKey] = useState<number>(0);
    const [editingMessage, setEditingMessage] = useState<ChatMessageItem | null>(null);
    const [replyingTo, setReplyingTo] = useState<ChatMessageItem | null>(null);
    const [pendingForward, setPendingForward] = useState<PendingForwardState | null>(null);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [isLoadingInitial, setIsLoadingInitial] = useState<boolean>(false);
    const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
    const [hasMoreMessages, setHasMoreMessages] = useState<boolean>(false);
    const isNearBottomRef = useRef<boolean>(true);

    const activeChat = useMemo<ChatData | null>(
        () => chats.find((c) => c.slug === activeChatSlug) || null,
        [chats, activeChatSlug]
    );

    const canWrite = useMemo<boolean>(() => {
        if (!activeChat) return false;
        if (activeChat.can_send_message === false) return false;
        if (activeChat.is_group && activeChat.my_permissions?.send_messages === false) {
            return false;
        }
        if (activeChat.target_user?.is_deleted || activeChat.target_user?.is_banned || activeChat.is_blocked) {
            return false;
        }
        return true;
    }, [activeChat]);

    const cantWriteReason = useMemo<string>(() => {
        if (!activeChat || canWrite) return '';
        if (activeChat.target_user?.is_deleted) return t('chat.cannot_write_deleted');
        if (activeChat.target_user?.is_banned) return t('chat.cannot_write_banned');
        if (activeChat.is_blocked) return t('chat.cannot_write_blocked');
        if (activeChat.is_group && activeChat.my_restricted_until) {
            return t('chat.cannot_write_restricted');
        }
        if (
            activeChat.is_group &&
            activeChat.is_locked &&
            activeChat.my_role !== 'owner' &&
            activeChat.my_role !== 'admin' &&
            activeChat.my_role !== 'moderator'
        ) {
            return t('chat.cannot_write_locked');
        }
        if (activeChat.is_group && activeChat.my_permissions?.send_messages === false) {
            return t('chat.cannot_write_permissions');
        }
        return t('chat.cannot_write');
    }, [activeChat, canWrite, t]);

    const drafts = useChatDrafts(activeChatSlug);

    const consumeSelfDeletedGroupRef = useRef<(slug: string) => boolean>(() => false);

    const handleChatRemoved = useCallback(
        (slug: string, reason?: string) => {
            const isSelfDeleted =
                reason === 'deleted' && consumeSelfDeletedGroupRef.current(slug);

            setOpenedChatSlugs((prev) => prev.filter((s) => s !== slug));
            if (activeChatSlug === slug) {
                setSelectedMessageUuids([]);
                setEditingMessage(null);
                setReplyingTo(null);
                setSearchParams({});
                if (!isSelfDeleted) {
                    const messageKey =
                        reason === 'banned'
                            ? 'chat.removed_banned'
                            : reason === 'deleted'
                              ? 'chat.removed_deleted'
                              : 'chat.removed_kicked';
                    notifyError(t(messageKey));
                }
            }
        },
        [activeChatSlug, setSearchParams, t]
    );

    const { typingUsers, handleTyping, markActiveChatRead } = useChatSocket({
        socket,
        activeChatSlug,
        activeChat,
        canWrite,
        currentUser,
        setChats,
        setMessagesMap,
        isNearBottomRef,
        onChatRemoved: handleChatRemoved,
    });

    const handleNearBottomChange = useCallback(
        (nearBottom: boolean) => {
            const wasNearBottom = isNearBottomRef.current;
            isNearBottomRef.current = nearBottom;
            if (nearBottom && !wasNearBottom) {
                markActiveChatRead();
            }
        },
        [markActiveChatRead]
    );

    const { consumeSelfDeletedGroup, ...listActions } = useChatListActions({
        chats,
        setChats,
        activeChat,
        activeChatSlug,
        openedChatSlugs,
        setOpenedChatSlugs,
        setMessagesMap,
        setSelectedMessageUuids,
        setReplyingTo,
        setEditingMessage,
        setSearchParams,
    });

    useEffect(() => {
        consumeSelfDeletedGroupRef.current = consumeSelfDeletedGroup;
    }, [consumeSelfDeletedGroup]);

    const messageActions = useMessageActions({
        activeChatSlug,
        currentUser,
        text: drafts.text,
        setText: drafts.setText,
        files: drafts.files,
        setFiles: drafts.setFiles,
        editingMessage,
        setEditingMessage,
        replyingTo,
        setReplyingTo,
        pendingForward,
        setPendingForward,
        sendAsGroup,
        selectedMessageUuids,
        setSelectedMessageUuids,
        setMessagesMap,
        setChats,
        setEditorResetKey,
        handleSelectChat: listActions.handleSelectChat,
    });

    const groupActions = useGroupActions({
        activeChatSlug,
        setChats,
        currentUsername: currentUser?.username ?? null,
    });

    useEffect(() => {
        if (!activeChatSlug) {
            setIsLoadingInitial(false);
            setIsLoadingMore(false);
            return undefined;
        }

        let isCancelled = false;
        const controller = new AbortController();
        isNearBottomRef.current = true;
        setIsLoadingInitial(true);
        setIsLoadingMore(false);
        setSendAsGroup(false);
        setCurrentPage(1);
        setHasMoreMessages(false);
        setOpenedChatSlugs((prev) => (prev.includes(activeChatSlug) ? prev : [...prev, activeChatSlug]));
        if (socket) {
            socket.emit('chat:join', { chat_slug: activeChatSlug });
        }

        chatService
            .getMessages(activeChatSlug, 1, null, controller.signal)
            .onSuccess((res) => {
                if (isCancelled || controller.signal.aborted) return;
                const authors = res?.authors ?? {};

                if (res?.chat) {
                    const header = res.chat;
                    setChats((prev) => {
                        const existing = prev.find((c) => c.slug === header.slug) ?? null;
                        const merged = mergeChatHeader(header, authors, existing);
                        return existing
                            ? prev.map((c) => (c.slug === header.slug ? merged : c))
                            : [merged, ...prev];
                    });
                }
                if (Array.isArray(res?.messages)) {
                    const sorted = res.messages
                        .map((msg) => hydrateCompactMessage(msg, authors))
                        .sort(compareMessagesChronologically);
                    setMessagesMap((prev) => ({ ...prev, [activeChatSlug]: sorted }));
                }
                setHasMoreMessages(Boolean(res?.meta?.has_more));
                setCurrentPage(res?.meta?.current_page ?? 1);
                setIsLoadingInitial(false);

                if (activeChatSlug !== 'saved' && !document.hidden) {
                    chatService.markAsRead(activeChatSlug).onSuccess(() => {
                        if (isCancelled || controller.signal.aborted) return;
                        setChats((prev) =>
                            prev.map((c) =>
                                c.slug === activeChatSlug
                                    ? { ...c, unread_count: 0, is_last_unread: false }
                                    : c
                            )
                        );
                        setMessagesMap((prev) => ({
                            ...prev,
                            [activeChatSlug]: (prev[activeChatSlug] || []).map((m) =>
                                !m.isMine && !m.is_system
                                    ? {
                                          ...m,
                                          status: 'read',
                                          read_at: m.read_at || new Date().toISOString(),
                                      }
                                    : m
                            ),
                        }));
                    });
                }
            })
            .onError((err) => {
                if (isCancelled || controller.signal.aborted || err?.code === 'ERR_ABORTED') return;
                setIsLoadingInitial(false);
                notifyError(t(`code.${err?.code || 'ERR_UNKNOWN'}`));
            });

        return () => {
            isCancelled = true;
            controller.abort();
            if (socket) {
                socket.emit('chat:leave', { chat_slug: activeChatSlug });
            }
        };
    }, [activeChatSlug, socket, setChats, t]);

    const openedChats = useMemo(
        () =>
            openedChatSlugs
                .map((slug) => chats.find((c) => c.slug === slug))
                .filter((c): c is ChatData => Boolean(c)),
        [openedChatSlugs, chats]
    );

    const messages = useMemo(
        () => (activeChatSlug ? messagesMap[activeChatSlug] || [] : []),
        [messagesMap, activeChatSlug]
    );

    const sortedAndSearchedChats = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        const filtered = chats.filter((chat) => {
            if (!query) return true;
            const chatTitle = chat.is_saved
                ? t('chat.saved_messages').toLowerCase()
                : chat.is_group
                  ? getPlainText(chat.title).toLowerCase()
                  : `${chat.target_user?.first_name || ''} ${chat.target_user?.last_name || ''}`.toLowerCase();
            const lastMsg = getPlainText(chat.last_message || '').toLowerCase();
            const historyMatch = (messagesMap[chat.slug] || []).some((m) =>
                getPlainText(m.text).toLowerCase().includes(query)
            );
            return chatTitle.includes(query) || lastMsg.includes(query) || historyMatch;
        });

        return [...filtered].sort((a, b) => {
            if (Boolean(a.is_pinned) !== Boolean(b.is_pinned)) {
                return a.is_pinned ? -1 : 1;
            }
            return new Date(b.updated_at || 0).getTime() - new Date(a.updated_at || 0).getTime();
        });
    }, [chats, messagesMap, searchQuery, t]);

    const getReplyName = useCallback((): string => {
        if (!replyingTo) return '';
        if (replyingTo.author_type === 'group') return getPlainText(activeChat?.title ?? null);
        return replyingTo.isMine
            ? currentUser?.first_name || ''
            : replyingTo.author?.first_name || activeChat?.target_user?.first_name || '';
    }, [replyingTo, currentUser, activeChat]);

    const handleLoadMoreMessages = useCallback(() => {
        if (!activeChatSlug || isLoadingMore || !hasMoreMessages) return;
        const requestedSlug = activeChatSlug;
        const nextPage = currentPage + 1;
        setIsLoadingMore(true);
        chatService
            .getMessages(requestedSlug, nextPage)
            .onSuccess((res) => {
                if (activeChatSlugRef.current !== requestedSlug) return;
                const authors = res?.authors ?? {};
                if (res?.chat) {
                    const header = res.chat;
                    setChats((prev) => {
                        const existing = prev.find((c) => c.slug === header.slug) ?? null;
                        const merged = mergeChatHeader(header, authors, existing);
                        return existing
                            ? prev.map((c) => (c.slug === header.slug ? merged : c))
                            : [merged, ...prev];
                    });
                }
                if (Array.isArray(res?.messages) && res.messages.length > 0) {
                    const hydrated = res.messages.map((msg) =>
                        hydrateCompactMessage(msg, authors)
                    );
                    setMessagesMap((prev) => {
                        const existing = prev[requestedSlug] || [];
                        const existingIds = new Set(existing.map((m) => m.uuid));
                        const older = hydrated.filter((m) => !existingIds.has(m.uuid));
                        const merged = [...older, ...existing].sort(
                            compareMessagesChronologically
                        );
                        return { ...prev, [requestedSlug]: merged };
                    });
                }
                setCurrentPage(res?.meta?.current_page ?? nextPage);
                setHasMoreMessages(Boolean(res?.meta?.has_more));
                setIsLoadingMore(false);
            })
            .onError(() => {
                if (activeChatSlugRef.current !== requestedSlug) return;
                setIsLoadingMore(false);
            });
    }, [activeChatSlug, isLoadingMore, hasMoreMessages, currentPage, setChats]);

    const handleStartForward = useCallback(
        (uuids: string[]) => {
            if (!activeChatSlug || !Array.isArray(uuids) || uuids.length === 0) return;
            const currentMessages = messagesMap[activeChatSlug] || [];
            const items = currentMessages.filter((m) => uuids.includes(m.uuid));
            setPendingForward({
                sourceChatSlug: activeChatSlug,
                messageUuids: uuids,
                items,
            });
            setSelectedMessageUuids([]);
            setEditingMessage(null);
            setReplyingTo(null);
            setSearchParams({});
        },
        [activeChatSlug, messagesMap, setSelectedMessageUuids, setEditingMessage, setReplyingTo, setSearchParams]
    );

    const activeTypingUser = activeChatSlug ? typingUsers[activeChatSlug] : undefined;

    const layoutProps = {
        currentUser,
        friendsList,
        chats: sortedAndSearchedChats,
        allChats: chats,
        openedChats,
        sendAsGroup,
        setSendAsGroup,
        editorResetKey,
        messages,
        activeChat,
        activeChatSlug,
        selectedMessageUuids,
        searchQuery,
        setSearchQuery,
        isTyping: Boolean(activeTypingUser),
        typingUser: activeTypingUser,
        onTyping: handleTyping,
        isLoadingInitial,
        isLoadingMore,
        hasMoreMessages,
        onLoadMore: handleLoadMoreMessages,
        onNearBottomChange: handleNearBottomChange,
        canWrite,
        cantWriteReason,
        ...drafts,
        ...listActions,
        ...messageActions,
        handleDelete: messageActions.handleDeleteClick,
        ...groupActions,
        editingMessage,
        replyingTo,
        setReplyingTo,
        replyingToName: getReplyName(),
        pendingForward,
        setPendingForward,
        handleStartForward,
    };

    return { layoutProps };
}