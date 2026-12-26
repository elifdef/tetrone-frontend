import { useState, useEffect, useCallback, useRef, type Dispatch, type SetStateAction } from 'react';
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
    onChatRemoved?: (slug: string, reason?: string) => void;
}

const playIncomingMessageSound = (): void => {
    try {
        const audio = new Audio('/sounds/IR End.mp3');
        audio.volume = 0.31415;
        audio.play().catch(() => {});
    } catch {
        // ignore audio autoplay restriction
    }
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

export function useChatSocket({
    socket,
    activeChatSlug,
    activeChat,
    canWrite = true,
    currentUser,
    setChats,
    setMessagesMap,
    onChatRemoved,
}: UseChatSocketParams) {
    const [typingUsers, setTypingUsers] = useState<Record<string, TypingUserInfo>>({});
    const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const onChatRemovedRef = useRef(onChatRemoved);

    useEffect(() => {
        onChatRemovedRef.current = onChatRemoved;
    }, [onChatRemoved]);

    useEffect(() => {
        if (!socket) return;

        const handleMessageSent = (data: MessageSentSocketPayload) => {
            if (!data?.slug || !data?.message) return;
            const slug = data.slug;
            const rawMsg = data.message;
            const normalizedMessage = normalizeSocketMessage(rawMsg, slug, currentUser);

            setMessagesMap((prev) => {
                const currentMsgs = prev[slug] || [];
                if (currentMsgs.some((m) => m.uuid === normalizedMessage.uuid)) return prev;
                return { ...prev, [slug]: [...currentMsgs, normalizedMessage] };
            });

            if (
                !normalizedMessage.is_system &&
                activeChatSlug === slug &&
                !normalizedMessage.isMine &&
                normalizedMessage.author?.username !== currentUser?.username
            ) {
                chatService.markAsRead(slug);
                playIncomingMessageSound();
            }

            setChats((prev) => {
                const exists = prev.some((c) => c.slug === slug);
                if (!exists) {
                    chatService.getChats().onSuccess((r) => {
                        if (Array.isArray(r?.chats)) setChats(r.chats);
                    });
                    return prev;
                }
                return prev.map((c) => {
                    if (c.slug === slug) {
                        return {
                            ...c,
                            last_message: typeof rawMsg.text === 'string' ? null : rawMsg.text,
                            last_message_files: rawMsg.files || [],
                            last_message_shareable: rawMsg.shareable || null,
                            last_message_sender_username: rawMsg.author?.username ?? null,
                            last_message_author: rawMsg.author ?? null,
                            last_message_author_type: rawMsg.author_type || 'user',
                            updated_at: rawMsg.created_at,
                            unread_count: activeChatSlug === slug ? 0 : (c.unread_count || 0) + 1,
                            is_last_unread: activeChatSlug !== slug,
                        };
                    }
                    return c;
                });
            });
        };

        const handleTypingStart = (data: TypingSocketPayload) => {
            if (!data?.chat_slug || data.sender_username === currentUser?.username) return;
            const slug = data.chat_slug;
            const senderUsername = data.sender_username || '';
            setTypingUsers((prev) => ({
                ...prev,
                [slug]: data.user || { username: senderUsername, first_name: senderUsername },
            }));
            setChats((prev) => prev.map((c) => (c.slug === slug ? { ...c, is_typing: true } : c)));
        };

        const handleTypingStop = (data: TypingSocketPayload) => {
            if (!data?.chat_slug || data.sender_username === currentUser?.username) return;
            const slug = data.chat_slug;
            setTypingUsers((prev) => {
                const copy = { ...prev };
                delete copy[slug];
                return copy;
            });
            setChats((prev) => prev.map((c) => (c.slug === slug ? { ...c, is_typing: false } : c)));
        };

        const handleMessageUpdated = (data: MessageUpdatedSocketPayload) => {
            if (!data?.slug || !data?.uuid) return;
            setMessagesMap((prev) => ({
                ...prev,
                [data.slug!]: (prev[data.slug!] || []).map((m) =>
                    m.uuid === data.uuid
                        ? {
                              ...m,
                              ...data.message,
                              isMine: m.isMine,
                              can_edit: m.can_edit,
                              can_delete: m.can_delete,
                              is_edited: true,
                          }
                        : m
                ),
            }));
        };

        const handleMessageDeleted = (data: MessageDeletedSocketPayload) => {
            if (!data?.slug || !Array.isArray(data?.message_uuids)) return;
            const deletedSet = new Set(data.message_uuids);
            setMessagesMap((prev) => ({
                ...prev,
                [data.slug!]: (prev[data.slug!] || []).filter((m) => !deletedSet.has(m.uuid)),
            }));
        };

        const handleMessagePinned = (data: MessagePinnedSocketPayload) => {
            if (!data?.slug || !data?.uuid) return;
            setMessagesMap((prev) => ({
                ...prev,
                [data.slug!]: (prev[data.slug!] || []).map((m) =>
                    m.uuid === data.uuid ? { ...m, is_pinned: Boolean(data.is_pinned) } : { ...m, is_pinned: false }
                ),
            }));
        };

        const handleChatRead = (data: ChatReadSocketPayload) => {
            if (!data?.slug) return;
            const slug = data.slug;
            const readAt = data.read_at || new Date().toISOString();

            if (data.read_by_user_username && data.read_by_user_username === currentUser?.username) {
                setChats((prev) =>
                    prev.map((c) => (c.slug === slug ? { ...c, unread_count: 0, is_last_unread: false } : c))
                );
                return;
            }

            setMessagesMap((prev) => ({
                ...prev,
                [slug]: (prev[slug] || []).map((m) =>
                    m.isMine && m.status !== 'read'
                        ? {
                              ...m,
                              status: 'read',
                              read_at: m.read_at || readAt,
                          }
                        : m
                ),
            }));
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
                        ...(incoming.my_permissions !== undefined
                            ? { my_permissions: incoming.my_permissions }
                            : {}),
                        ...(incoming.updated_at !== undefined ? { updated_at: incoming.updated_at } : {}),
                    };
                });
            });

            chatService.getChats().onSuccess((r) => {
                if (!Array.isArray(r?.chats)) return;
                setChats((prev) => {
                    const typingBySlug = new Map(prev.map((item) => [item.slug, Boolean(item.is_typing)]));
                    return r.chats.map((fresh) => ({
                        ...fresh,
                        is_typing: typingBySlug.get(fresh.slug) ?? fresh.is_typing,
                    }));
                });
            });
        };

        const handleChatMemberRemoved = (data: ChatMemberRemovedSocketPayload) => {
            if (!data?.slug) return;
            const slug = data.slug;

            setChats((prev) => prev.filter((c) => c.slug !== slug));
            setMessagesMap((prev) => {
                if (!(slug in prev)) return prev;
                const copy = { ...prev };
                delete copy[slug];
                return copy;
            });
            setTypingUsers((prev) => {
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
            if (typingTimeoutRef.current) {
                clearTimeout(typingTimeoutRef.current);
            }
        };
    }, [socket, activeChatSlug, currentUser, setChats, setMessagesMap]);

    const handleTyping = useCallback(() => {
        if (!socket || !activeChatSlug || !canWrite) return;
        const receiverUsername = activeChat?.target_user?.username;
        console.log(receiverUsername);
        
        socket.emit('typing_start', {
            chat_slug: activeChatSlug,
            receiver_username: receiverUsername,
        });
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => {
            socket.emit('typing_stop', {
                chat_slug: activeChatSlug,
                receiver_username: receiverUsername,
            });
        }, 2500);
    }, [socket, activeChatSlug, activeChat, canWrite]);

    return {
        typingUsers,
        handleTyping,
    };
}