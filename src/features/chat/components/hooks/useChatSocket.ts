import { useState, useEffect, useCallback, useMemo, useRef, type Dispatch, type SetStateAction } from 'react';
import chatService from '@/services/chat.service';
import type { ChatData, ChatMessageItem, TypingUserInfo } from '@/types/chat';
import type { UserData } from '@/types/user';

export interface ChatSocketLike {
    emit: (event: string, payload: unknown) => void;
    on: (event: string, handler: (...args: never[]) => void) => void;
    off: (event: string, handler: (...args: never[]) => void) => void;
}

interface MessageSentSocketPayload {
    slug?: string;
    message?: ChatMessageItem;
    has_forward?: boolean;
}

interface TypingSocketPayload {
    chat_slug?: string;
    sender_username?: string;
    user?: TypingUserInfo;
}

interface MessageUpdatedSocketPayload {
    slug?: string;
    uuid?: string;
    message?: Partial<ChatMessageItem>;
}

interface MessageDeletedSocketPayload {
    slug?: string;
    message_uuids?: string[];
}

interface MessagePinnedSocketPayload {
    slug?: string;
    uuid?: string;
    is_pinned?: boolean;
}

interface ChatReadSocketPayload {
    slug?: string;
    read_by_user_username?: string;
    read_at?: string;
}

interface ChatUpdatedSocketPayload {
    slug?: string;
    chat?: Partial<ChatData>;
}

interface ChatMemberRemovedSocketPayload {
    slug?: string;
    reason?: string;
}

export interface UseChatSocketParams {
    socket?: ChatSocketLike | null;
    activeChatSlug: string | null;
    activeChat: ChatData | null;
    canWrite?: boolean;
    currentUser: UserData | null;
    setChats: Dispatch<SetStateAction<ChatData[]>>;
    setMessagesMap: Dispatch<SetStateAction<Record<string, ChatMessageItem[]>>>;
    isNearBottomRef?: { readonly current: boolean };
    onChatRemoved?: (slug: string, reason?: string) => void;
}

const TYPING_THROTTLE_MS = 1500;
const TYPING_STOP_DELAY_MS = 2500;
const TYPING_EXPIRE_MS = 5000;
const MAX_SEEN_MESSAGE_UUIDS = 300;

const playIncomingMessageSound = (): void => {
    try {
        const audio = new Audio('/sounds/IR End.mp3');
        audio.volume = 0.31415;
        audio.play().catch(() => {});
    } catch {
        // ignore audio autoplay restriction
    }
};

const isCreatedBeforeOrAt = (
    createdAt: string | undefined,
    readAt: string
): boolean => {
    if (!createdAt) return true;
    const msgMs = Date.parse(createdAt);
    const readMs = Date.parse(readAt);
    if (Number.isNaN(msgMs) || Number.isNaN(readMs)) return true;
    return msgMs <= readMs;
};

const normalizeSocketMessage = (
    msg: ChatMessageItem,
    slug: string,
    currentUser: UserData | null
): ChatMessageItem => {
    if (msg.is_system) {
        return {
            ...msg,
            isMine: false,
            can_delete: false,
            can_edit: false,
            can_pin: false,
        };
    }

    const isOwnAuthor = Boolean(
        currentUser?.username &&
            msg.author?.username === currentUser.username &&
            msg.author_type !== 'group'
    );
    const isMine = Boolean(msg.isMine || isOwnAuthor);
    const isSaved = slug === 'saved';
    const canDelete = Boolean(msg.can_delete || isMine || isSaved);
    const canEdit = Boolean(msg.can_edit || (isMine && !msg.forwarded_from));

    return {
        ...msg,
        isMine,
        can_delete: canDelete,
        can_edit: canEdit,
    };
};

const resolveTypingUserInfo = (
    chat: ChatData,
    senderUsername: string,
    incomingUser?: TypingUserInfo
): TypingUserInfo => {
    if (incomingUser && (incomingUser.first_name || incomingUser.last_name)) {
        return {
            ...incomingUser,
            username: incomingUser.username || senderUsername,
        };
    }
    const participantUser = chat.participants?.find((p) => p.user?.username === senderUsername)?.user;
    if (participantUser) {
        return {
            username: participantUser.username,
            first_name: participantUser.first_name,
            last_name: participantUser.last_name,
            avatar: participantUser.avatar,
        };
    }
    if (!chat.is_group && chat.target_user?.username === senderUsername) {
        return {
            username: chat.target_user.username,
            first_name: chat.target_user.first_name,
            last_name: chat.target_user.last_name,
            avatar: chat.target_user.avatar,
        };
    }
    return incomingUser || {
        username: senderUsername,
        first_name: senderUsername,
    };
};

export function useChatSocket({
    socket,
    activeChatSlug,
    activeChat,
    canWrite = true,
    currentUser,
    setChats,
    setMessagesMap,
    isNearBottomRef,
    onChatRemoved,
}: UseChatSocketParams) {
    const [typingUsersByChat, setTypingUsersByChat] = useState<
        Record<string, Record<string, TypingUserInfo>>
    >({});
    const typingStopTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const lastTypingEmitRef = useRef<number>(0);
    const isCurrentlyTypingRef = useRef<boolean>(false);
    const typingExpireTimersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());
    const unreadIncomingByChatRef = useRef(new Map<string, string>());
    const seenMessageUuidsRef = useRef<Set<string>>(new Set());
    const pendingChatsRefreshRef = useRef<boolean>(false);
    const isMountedRef = useRef<boolean>(true);
    const activeChatSlugRef = useRef<string | null>(activeChatSlug);
    const activeChatRef = useRef<ChatData | null>(activeChat);
    const currentUserRef = useRef<UserData | null>(currentUser);
    const isNearBottomRefProp = useRef(isNearBottomRef);
    const onChatRemovedRef = useRef(onChatRemoved);

    useEffect(() => {
        activeChatSlugRef.current = activeChatSlug;
    }, [activeChatSlug]);

    useEffect(() => {
        activeChatRef.current = activeChat;
    }, [activeChat]);

    useEffect(() => {
        currentUserRef.current = currentUser;
    }, [currentUser]);

    useEffect(() => {
        isNearBottomRefProp.current = isNearBottomRef;
    }, [isNearBottomRef]);

    useEffect(() => {
        onChatRemovedRef.current = onChatRemoved;
    }, [onChatRemoved]);

    useEffect(() => {
        isMountedRef.current = true;
        const timers = typingExpireTimersRef.current;
        return () => {
            isMountedRef.current = false;
            timers.forEach((timer) => clearTimeout(timer));
            timers.clear();
        };
    }, []);

    const clearChatUnreadFlags = useCallback(
        (slug: string) => {
            setChats((prev) => {
                let changed = false;
                const next = prev.map((c) => {
                    if (c.slug !== slug) return c;
                    if (c.unread_count === 0 && !c.is_last_unread) return c;
                    changed = true;
                    return { ...c, unread_count: 0, is_last_unread: false };
                });
                return changed ? next : prev;
            });
        },
        [setChats]
    );

    const markIncomingMessagesRead = useCallback(
        (slug: string, readAt?: string) => {
            const stamp = readAt || new Date().toISOString();
            setMessagesMap((prev) => {
                const list = prev[slug];
                if (!list || list.length === 0) return prev;

                let changed = false;
                const nextList = list.map((m) => {
                    if (m.isMine || m.is_system || m.read_at || m.status === 'read') {
                        return m;
                    }
                    if (readAt && !isCreatedBeforeOrAt(m.created_at, readAt)) {
                        return m;
                    }
                    changed = true;
                    return {
                        ...m,
                        status: 'read' as const,
                        read_at: stamp,
                    };
                });

                return changed ? { ...prev, [slug]: nextList } : prev;
            });
        },
        [setMessagesMap]
    );

    const markChatReadAndUpdateLocal = useCallback(
        (slug: string, upToCreatedAt?: string) => {
            chatService
                .markAsRead(slug)
                .onSuccess(() => {
                    if (!isMountedRef.current) return;
                    const tracked = unreadIncomingByChatRef.current.get(slug);
                    if (
                        tracked &&
                        (!upToCreatedAt || isCreatedBeforeOrAt(tracked, upToCreatedAt))
                    ) {
                        unreadIncomingByChatRef.current.delete(slug);
                    }
                    clearChatUnreadFlags(slug);
                    markIncomingMessagesRead(slug, upToCreatedAt);
                })
                .onError(() => {});
        },
        [clearChatUnreadFlags, markIncomingMessagesRead]
    );

    const markActiveChatRead = useCallback(() => {
        const slug = activeChatSlugRef.current;
        if (!slug || slug === 'saved' || document.hidden) return;
        const isAtBottom = isNearBottomRefProp.current
            ? isNearBottomRefProp.current.current
            : true;
        if (!isAtBottom) return;

        const active = activeChatRef.current;
        const trackedCreatedAt = unreadIncomingByChatRef.current.get(slug);
        const hasUnreadCount = Boolean(
            active && active.slug === slug && active.unread_count > 0
        );

        if (!trackedCreatedAt && !hasUnreadCount) return;

        markChatReadAndUpdateLocal(slug, trackedCreatedAt);
    }, [markChatReadAndUpdateLocal]);

    const clearIncomingTypingUser = useCallback(
        (slug: string, username: string) => {
            const timerKey = `${slug}:${username}`;
            const existingTimer = typingExpireTimersRef.current.get(timerKey);
            if (existingTimer) {
                clearTimeout(existingTimer);
                typingExpireTimersRef.current.delete(timerKey);
            }

            setTypingUsersByChat((prev) => {
                const chatMap = prev[slug];
                if (!chatMap || !(username in chatMap)) return prev;

                const nextChatMap = { ...chatMap };
                delete nextChatMap[username];
                const hasRemaining = Object.keys(nextChatMap).length > 0;

                if (!hasRemaining) {
                    const next = { ...prev };
                    delete next[slug];
                    return next;
                }
                return { ...prev, [slug]: nextChatMap };
            });

            setChats((prevChats) =>
                prevChats.map((c) => {
                    if (c.slug !== slug) return c;
                    const currentTypers = Array.isArray(c.typing_users) ? c.typing_users : [];
                    const nextTypers = currentTypers.filter((u) => u.username !== username);
                    return {
                        ...c,
                        typing_users: nextTypers,
                        is_typing: nextTypers.length > 0,
                    };
                })
            );
        },
        [setChats]
    );

    const emitTypingStop = useCallback(
        (slug: string, receiverUsername?: string) => {
            if (typingStopTimeoutRef.current) {
                clearTimeout(typingStopTimeoutRef.current);
                typingStopTimeoutRef.current = null;
            }
            if (socket && isCurrentlyTypingRef.current) {
                socket.emit('typing_stop', {
                    chat_slug: slug,
                    receiver_username: receiverUsername,
                });
            }
            isCurrentlyTypingRef.current = false;
            lastTypingEmitRef.current = 0;
        },
        [socket]
    );

    useEffect(() => {
        const slug = activeChatSlug;
        const receiverUsername = activeChat?.target_user?.username;
        return () => {
            if (slug) {
                emitTypingStop(slug, receiverUsername);
            }
        };
    }, [activeChatSlug, activeChat?.target_user?.username, emitTypingStop]);

    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.hidden) return;
            markActiveChatRead();
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [markActiveChatRead]);

    useEffect(() => {
        if (!socket) return;

        const scheduleChatsRefresh = () => {
            if (pendingChatsRefreshRef.current) return;
            pendingChatsRefreshRef.current = true;
            queueMicrotask(() => {
                if (!isMountedRef.current) {
                    pendingChatsRefreshRef.current = false;
                    return;
                }
                chatService
                    .getChats()
                    .onSuccess((r) => {
                        if (isMountedRef.current && Array.isArray(r?.chats)) {
                            setChats(r.chats);
                        }
                    })
                    .onFinally(() => {
                        pendingChatsRefreshRef.current = false;
                    });
            });
        };

        const handleMessageSent = (data: MessageSentSocketPayload) => {
            if (!data?.slug || !data?.message) return;
            const slug = data.slug;
            const rawMsg = data.message;
            const user = currentUserRef.current;
            const normalizedMessage = normalizeSocketMessage(rawMsg, slug, user);

            if (seenMessageUuidsRef.current.has(normalizedMessage.uuid)) {
                return;
            }
            seenMessageUuidsRef.current.add(normalizedMessage.uuid);
            if (seenMessageUuidsRef.current.size > MAX_SEEN_MESSAGE_UUIDS) {
                const oldestUuid = seenMessageUuidsRef.current.values().next().value;
                if (oldestUuid) {
                    seenMessageUuidsRef.current.delete(oldestUuid);
                }
            }

            if (!normalizedMessage.is_system && normalizedMessage.author?.username) {
                clearIncomingTypingUser(slug, normalizedMessage.author.username);
            }

            setMessagesMap((prev) => {
                const currentMsgs = prev[slug] || [];
                if (currentMsgs.some((m) => m.uuid === normalizedMessage.uuid)) return prev;
                return { ...prev, [slug]: [...currentMsgs, normalizedMessage] };
            });

            const isViewingChat = activeChatSlugRef.current === slug;
            const isAtBottom = isNearBottomRefProp.current
                ? isNearBottomRefProp.current.current
                : true;
            const isFromOtherUser =
                !normalizedMessage.isMine &&
                (normalizedMessage.author_type === 'group' ||
                    normalizedMessage.author?.username !== user?.username);
            const shouldMarkRead =
                !normalizedMessage.is_system &&
                isViewingChat &&
                isAtBottom &&
                isFromOtherUser &&
                slug !== 'saved' &&
                !document.hidden;

            const countsAsUnread =
                !normalizedMessage.is_system &&
                isFromOtherUser &&
                slug !== 'saved' &&
                (!isViewingChat || document.hidden || !isAtBottom);

            if (isViewingChat && isFromOtherUser && !normalizedMessage.is_system && !document.hidden) {
                playIncomingMessageSound();
            }

            if (shouldMarkRead) {
                markChatReadAndUpdateLocal(slug, rawMsg.created_at);
            } else if (countsAsUnread) {
                const prevTracked = unreadIncomingByChatRef.current.get(slug);
                if (!prevTracked || isCreatedBeforeOrAt(prevTracked, rawMsg.created_at)) {
                    unreadIncomingByChatRef.current.set(slug, rawMsg.created_at);
                }
            }

            const isGroupAuthor = rawMsg.author_type === 'group';

            setChats((prev) => {
                const exists = prev.some((c) => c.slug === slug);
                if (!exists) {
                    scheduleChatsRefresh();
                    return prev;
                }
                return prev.map((c) => {
                    if (c.slug !== slug) return c;
                    return {
                        ...c,
                        last_message: typeof rawMsg.text === 'string' ? null : rawMsg.text,
                        last_message_files: rawMsg.files || [],
                        last_message_shareable: rawMsg.shareable || null,
                        last_message_is_forward: Boolean(
                            data.has_forward || rawMsg.forwarded_from
                        ),
                        last_message_sender_username: isGroupAuthor
                            ? slug
                            : (rawMsg.author?.username ?? null),
                        last_message_author: isGroupAuthor ? null : (rawMsg.author ?? null),
                        last_message_author_type: rawMsg.author_type || 'user',
                        updated_at: rawMsg.created_at,
                        unread_count: shouldMarkRead
                            ? 0
                            : countsAsUnread
                              ? (c.unread_count || 0) + 1
                              : c.unread_count || 0,
                        is_last_unread: shouldMarkRead
                            ? false
                            : countsAsUnread
                              ? true
                              : c.is_last_unread,
                    };
                });
            });
        };

        const handleTypingStart = (data: TypingSocketPayload) => {
            if (
                !data?.chat_slug ||
                !data?.sender_username ||
                data.sender_username === currentUserRef.current?.username
            ) {
                return;
            }
            const slug = data.chat_slug;
            const senderUsername = data.sender_username;
            const userInfo: TypingUserInfo = data.user || {
                username: senderUsername,
                first_name: senderUsername,
            };

            const timerKey = `${slug}:${senderUsername}`;
            const prevTimer = typingExpireTimersRef.current.get(timerKey);
            if (prevTimer) clearTimeout(prevTimer);
            const expireTimer = setTimeout(() => {
                clearIncomingTypingUser(slug, senderUsername);
            }, TYPING_EXPIRE_MS);
            typingExpireTimersRef.current.set(timerKey, expireTimer);

            setTypingUsersByChat((prev) => ({
                ...prev,
                [slug]: {
                    ...(prev[slug] || {}),
                    [senderUsername]: userInfo,
                },
            }));

            setChats((prev) =>
                prev.map((c) => {
                    if (c.slug !== slug) return c;
                    const resolvedUser = resolveTypingUserInfo(c, senderUsername, data.user);
                    const existingTypers = Array.isArray(c.typing_users) ? c.typing_users : [];
                    const filtered = existingTypers.filter((u) => u.username !== senderUsername);
                    const nextTypers = [...filtered, resolvedUser];
                    return {
                        ...c,
                        typing_users: nextTypers,
                        is_typing: true,
                    };
                })
            );
        };

        const handleTypingStop = (data: TypingSocketPayload) => {
            if (
                !data?.chat_slug ||
                !data?.sender_username ||
                data.sender_username === currentUserRef.current?.username
            ) {
                return;
            }
            clearIncomingTypingUser(data.chat_slug, data.sender_username);
        };

        const handleMessageUpdated = (data: MessageUpdatedSocketPayload) => {
            if (!data?.slug || !data?.uuid) return;
            const slug = data.slug;
            setMessagesMap((prev) => {
                const list = prev[slug];
                if (!list) return prev;
                return {
                    ...prev,
                    [slug]: list.map((m) =>
                        m.uuid === data.uuid
                            ? {
                                  ...m,
                                  ...data.message,
                                  shareable: data.message?.shareable ?? m.shareable,
                                  forwarded_from: data.message?.forwarded_from ?? m.forwarded_from,
                                  isMine: m.isMine,
                                  can_edit: m.can_edit,
                                  can_delete: m.can_delete,
                                  is_edited: Boolean(data.message?.is_edited ?? true),
                              }
                            : m
                    ),
                };
            });
        };

        const handleMessageDeleted = (data: MessageDeletedSocketPayload) => {
            if (!data?.slug || !Array.isArray(data?.message_uuids)) return;
            const slug = data.slug;
            const deletedSet = new Set(data.message_uuids);
            setMessagesMap((prev) => {
                const list = prev[slug];
                if (!list) return prev;
                return {
                    ...prev,
                    [slug]: list.filter((m) => !deletedSet.has(m.uuid)),
                };
            });
        };

        const handleMessagePinned = (data: MessagePinnedSocketPayload) => {
            if (!data?.slug || !data?.uuid) return;
            const slug = data.slug;
            const nextPinned = Boolean(data.is_pinned);
            setMessagesMap((prev) => {
                const list = prev[slug];
                if (!list) return prev;
                return {
                    ...prev,
                    [slug]: list.map((m) => {
                        if (m.uuid === data.uuid) {
                            return { ...m, is_pinned: nextPinned };
                        }
                        return nextPinned && m.is_pinned ? { ...m, is_pinned: false } : m;
                    }),
                };
            });
        };

        const handleChatRead = (data: ChatReadSocketPayload) => {
            if (!data?.slug) return;
            const slug = data.slug;
            const readAt = data.read_at || new Date().toISOString();
            const currentUsername = currentUserRef.current?.username;

            if (data.read_by_user_username && data.read_by_user_username === currentUsername) {
                const tracked = unreadIncomingByChatRef.current.get(slug);
                if (tracked && isCreatedBeforeOrAt(tracked, readAt)) {
                    unreadIncomingByChatRef.current.delete(slug);
                }
                clearChatUnreadFlags(slug);
                markIncomingMessagesRead(slug, readAt);
                return;
            }

            setMessagesMap((prev) => {
                const list = prev[slug];
                if (!list || list.length === 0) return prev;

                let changed = false;
                const nextList = list.map((m) => {
                    if (
                        !m.isMine ||
                        m.is_system ||
                        (m.status !== 'sent' && m.status !== undefined)
                    ) {
                        return m;
                    }
                    if (!isCreatedBeforeOrAt(m.created_at, readAt)) {
                        return m;
                    }
                    changed = true;
                    return {
                        ...m,
                        status: 'read' as const,
                        read_at: m.read_at || readAt,
                    };
                });

                return changed ? { ...prev, [slug]: nextList } : prev;
            });
        };

        const handleChatUpdated = (data: ChatUpdatedSocketPayload) => {
            if (!data?.slug || !data?.chat) return;
            const slug = data.slug;
            const incoming = data.chat;

            setChats((prev) => {
                if (!prev.some((c) => c.slug === slug)) return prev;
                return prev.map((c) => {
                    if (c.slug !== slug) return c;
                    return {
                        ...c,
                        ...(incoming.title !== undefined ? { title: incoming.title } : {}),
                        ...(incoming.description !== undefined ? { description: incoming.description } : {}),
                        ...(incoming.avatar !== undefined ? { avatar: incoming.avatar } : {}),
                        ...(incoming.participants_count !== undefined
                            ? { participants_count: incoming.participants_count }
                            : {}),
                        ...(incoming.owner_username !== undefined
                            ? { owner_username: incoming.owner_username }
                            : {}),
                        ...(incoming.participants !== undefined ? { participants: incoming.participants } : {}),
                        ...(incoming.is_locked !== undefined ? { is_locked: incoming.is_locked } : {}),
                        ...(incoming.slow_mode_seconds !== undefined
                            ? { slow_mode_seconds: incoming.slow_mode_seconds }
                            : {}),
                        ...(incoming.permissions !== undefined ? { permissions: incoming.permissions } : {}),
                        ...(incoming.roles !== undefined ? { roles: incoming.roles } : {}),
                        ...(incoming.my_role !== undefined ? { my_role: incoming.my_role } : {}),
                        ...(incoming.my_custom_role !== undefined
                            ? { my_custom_role: incoming.my_custom_role }
                            : {}),
                        ...(incoming.my_custom_title !== undefined
                            ? { my_custom_title: incoming.my_custom_title }
                            : {}),
                        ...(incoming.my_restricted_until !== undefined
                            ? { my_restricted_until: incoming.my_restricted_until }
                            : {}),
                        ...(incoming.my_permissions !== undefined
                            ? { my_permissions: incoming.my_permissions }
                            : {}),
                        ...(incoming.access_mode !== undefined ? { access_mode: incoming.access_mode } : {}),
                        ...(incoming.updated_at !== undefined ? { updated_at: incoming.updated_at } : {}),
                    };
                });
            });

            chatService.getChats().onSuccess((r) => {
                if (!isMountedRef.current || !Array.isArray(r?.chats)) return;
                setChats((prev) => {
                    const prevBySlug = new Map(prev.map((item) => [item.slug, item]));
                    return r.chats.map((fresh) => {
                        const existing = prevBySlug.get(fresh.slug);
                        return {
                            ...fresh,
                            is_typing: existing ? Boolean(existing.is_typing) : fresh.is_typing,
                            typing_users: existing?.typing_users ?? fresh.typing_users,
                        };
                    });
                });
            });
        };

        const handleChatMemberRemoved = (data: ChatMemberRemovedSocketPayload) => {
            if (!data?.slug) return;
            const slug = data.slug;

            unreadIncomingByChatRef.current.delete(slug);
            typingExpireTimersRef.current.forEach((timer, key) => {
                if (key.startsWith(`${slug}:`)) {
                    clearTimeout(timer);
                    typingExpireTimersRef.current.delete(key);
                }
            });

            setChats((prev) => prev.filter((c) => c.slug !== slug));
            setMessagesMap((prev) => {
                if (!(slug in prev)) return prev;
                const copy = { ...prev };
                delete copy[slug];
                return copy;
            });
            setTypingUsersByChat((prev) => {
                if (!(slug in prev)) return prev;
                const copy = { ...prev };
                delete copy[slug];
                return copy;
            });

            onChatRemovedRef.current?.(slug, data.reason);
        };

        socket.on('chat.message.sent', handleMessageSent as (...args: never[]) => void);
        socket.on('chat.message.updated', handleMessageUpdated as (...args: never[]) => void);
        socket.on('chat.message.deleted', handleMessageDeleted as (...args: never[]) => void);
        socket.on('chat.message.pinned', handleMessagePinned as (...args: never[]) => void);
        socket.on('chat.updated', handleChatUpdated as (...args: never[]) => void);
        socket.on('chat.member.removed', handleChatMemberRemoved as (...args: never[]) => void);
        socket.on('typing_start', handleTypingStart as (...args: never[]) => void);
        socket.on('typing_stop', handleTypingStop as (...args: never[]) => void);
        socket.on('chat.read', handleChatRead as (...args: never[]) => void);

        return () => {
            socket.off('chat.message.sent', handleMessageSent as (...args: never[]) => void);
            socket.off('chat.message.updated', handleMessageUpdated as (...args: never[]) => void);
            socket.off('chat.message.deleted', handleMessageDeleted as (...args: never[]) => void);
            socket.off('chat.message.pinned', handleMessagePinned as (...args: never[]) => void);
            socket.off('chat.updated', handleChatUpdated as (...args: never[]) => void);
            socket.off('chat.member.removed', handleChatMemberRemoved as (...args: never[]) => void);
            socket.off('typing_start', handleTypingStart as (...args: never[]) => void);
            socket.off('typing_stop', handleTypingStop as (...args: never[]) => void);
            socket.off('chat.read', handleChatRead as (...args: never[]) => void);
        };
    }, [
        socket,
        setChats,
        setMessagesMap,
        clearChatUnreadFlags,
        clearIncomingTypingUser,
        markChatReadAndUpdateLocal,
        markIncomingMessagesRead,
    ]);

    const handleTyping = useCallback(() => {
        const slug = activeChatSlugRef.current;
        if (!socket || !slug || !canWrite) return;
        const receiverUsername = activeChatRef.current?.target_user?.username;
        const now = Date.now();

        if (!isCurrentlyTypingRef.current || now - lastTypingEmitRef.current >= TYPING_THROTTLE_MS) {
            socket.emit('typing_start', {
                chat_slug: slug,
                receiver_username: receiverUsername,
            });
            isCurrentlyTypingRef.current = true;
            lastTypingEmitRef.current = now;
        }

        if (typingStopTimeoutRef.current) clearTimeout(typingStopTimeoutRef.current);
        typingStopTimeoutRef.current = setTimeout(() => {
            emitTypingStop(slug, receiverUsername);
        }, TYPING_STOP_DELAY_MS);
    }, [socket, canWrite, emitTypingStop]);

    const typingUsers = useMemo<Record<string, TypingUserInfo>>(() => {
        const summary: Record<string, TypingUserInfo> = {};
        Object.entries(typingUsersByChat).forEach(([slug, usersMap]) => {
            const firstUser = Object.values(usersMap)[0];
            if (firstUser) {
                summary[slug] = firstUser;
            }
        });
        return summary;
    }, [typingUsersByChat]);

    return {
        typingUsers,
        typingUsersByChat,
        handleTyping,
        markActiveChatRead,
    };
}