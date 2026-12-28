import { useState, useEffect, useCallback, useMemo, useRef, type ReactNode } from 'react';
import { ChatContext } from './chat-context';
import { useAuth } from './auth-context';
import { useSocket } from './socket-context';
import chatService from '@/services/chat.service';
import type { ChatData, ChatMessageItem } from '@/types/chat';

interface ChatProviderProps {
    children: ReactNode;
}

interface ChatMessageSentSocketPayload {
    slug?: string;
    message?: ChatMessageItem;
    has_forward?: boolean;
}

interface ChatReadSocketPayload {
    slug?: string;
    read_by_user_username?: string;
}

export const ChatProvider = ({ children }: ChatProviderProps) => {
    const { user } = useAuth();
    const { socket } = useSocket();
    const [chats, setChats] = useState<ChatData[]>([]);
    const [loadingChats, setLoadingChats] = useState(true);
    const chatsRef = useRef<ChatData[]>([]);

    useEffect(() => {
        chatsRef.current = chats;
    }, [chats]);

    const fetchChats = useCallback(async () => {
        if (!user) {
            return;
        }

        await chatService
            .getChats()
            .onSuccess((res) => {
                if (Array.isArray(res?.chats)) {
                    setChats(res.chats);
                }
            })
            .onFinally(() => {
                setLoadingChats(false);
            });
    }, [user]);

    useEffect(() => {
        if (!user) {
            return undefined;
        }

        let cancelled = false;

        void chatService
            .getChats()
            .onSuccess((res) => {
                if (!cancelled && Array.isArray(res?.chats)) {
                    setChats(res.chats);
                }
            })
            .onFinally(() => {
                if (!cancelled) {
                    setLoadingChats(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [user]);

    useEffect(() => {
        if (!socket || !user) return undefined;

        const handleChatMessageSent = (data: ChatMessageSentSocketPayload) => {
            if (!data?.slug || !data?.message) return;
            const slug = data.slug;
            const msg = data.message;
            const isChatRoute =
                window.location.pathname === '/chat'

            if (isChatRoute) {
                return;
            }

            if (!chatsRef.current.some((c) => c.slug === slug)) {
                void fetchChats();
                return;
            }

            setChats((prev) =>
                prev.map((c) => {
                    if (c.slug !== slug) return c;

                    const isSystem = Boolean(msg.is_system);
                    const isGroupAuthor = msg.author_type === 'group';
                    const isMine = Boolean(
                        !isSystem &&
                            (msg.isMine ||
                                (!isGroupAuthor &&
                                    msg.author?.username === user.username))
                    );
                    const countsAsUnread =
                        !isSystem && !isMine && slug !== 'saved';

                    return {
                        ...c,
                        last_message: typeof msg.text === 'string' ? null : msg.text,
                        last_message_files: msg.files || [],
                        last_message_shareable: msg.shareable || null,
                        last_message_is_forward: Boolean(
                            data.has_forward || msg.forwarded_from
                        ),
                        last_message_sender_username: isGroupAuthor
                            ? slug
                            : (msg.author?.username ?? null),
                        last_message_author: isGroupAuthor ? null : (msg.author ?? null),
                        last_message_author_type: msg.author_type || 'user',
                        updated_at: msg.created_at,
                        unread_count: countsAsUnread
                            ? (c.unread_count || 0) + 1
                            : c.unread_count || 0,
                        is_last_unread: countsAsUnread ? true : c.is_last_unread,
                    };
                })
            );
        };

        const handleChatRead = (data: ChatReadSocketPayload) => {
            if (!data?.slug) return;
            if (data.read_by_user_username === user.username) {
                setChats((prev) =>
                    prev.map((c) =>
                        c.slug === data.slug
                            ? { ...c, unread_count: 0, is_last_unread: false }
                            : c
                    )
                );
            }
        };

        socket.on('chat.message.sent', handleChatMessageSent);
        socket.on('chat.read', handleChatRead);

        return () => {
            socket.off('chat.message.sent', handleChatMessageSent);
            socket.off('chat.read', handleChatRead);
        };
    }, [socket, user, fetchChats]);

    const activeChats = useMemo(() => (user ? chats : []), [user, chats]);

    const unreadMessagesCount = useMemo(() => {
        return activeChats.reduce((sum, chat) => sum + (chat.unread_count || 0), 0);
    }, [activeChats]);

    return (
        <ChatContext.Provider
            value={{
                chats: activeChats,
                setChats,
                unreadMessagesCount,
                loadingChats: user ? loadingChats : false,
                refetchChats: fetchChats,
            }}
        >
            {children}
        </ChatContext.Provider>
    );
};