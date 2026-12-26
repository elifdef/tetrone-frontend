import { useState, useEffect, useCallback, useContext, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
    NotificationContext,
    type IncomingMessageEvent,
    type NotificationItem,
} from './notification-context';
import { ChatContext } from './chat-context';
import { useAuth } from './auth-context';
import { useSocket } from './socket-context';
import fetchClient from '@/api/client';
import Notification, {
    type NotificationToastItem,
    type NotificationToastPayload,
} from '@/components/common/Notification';
import NotificationService from '@/services/notification.service';
import { audioManager } from '@/utils/audioManager';
import { getPlainText } from '@features/chat/components/utils/messageParser';
import type { ChatMessageItem } from '@/types/chat';

interface NotificationProviderProps {
    children: ReactNode;
}

interface NotificationsListResponse {
    notifications: NotificationItem[];
    unread_count: number;
}

interface SocketNotificationPayload extends NotificationToastPayload {
    id?: number | string;
    type?: string;
    show_toast?: boolean;
    created_at?: string;
}

interface ChatMessageDeletedSocketEvent {
    slug?: string;
    message_uuids?: string[];
}

interface ChatMessageSentSocketData {
    slug?: string;
    is_group?: boolean;
    message?: ChatMessageItem;
}

interface ToastWithKey extends NotificationToastItem {
    toastId: string;
}

export const NotificationProvider = ({ children }: NotificationProviderProps) => {
    const { t } = useTranslation();
    const { user } = useAuth();
    const { socket } = useSocket();

    const [notifications, setNotifications] = useState<NotificationItem[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [activeToasts, setActiveToasts] = useState<ToastWithKey[]>([]);
    const [incomingMessage, setIncomingMessage] = useState<IncomingMessageEvent | null>(null);

    const toastSeqRef = useRef(0);
    const chatCtx = useContext(ChatContext);
    const chatsRef = useRef(chatCtx?.chats);

    useEffect(() => {
        chatsRef.current = chatCtx?.chats;
    }, [chatCtx?.chats]);

    const nextToastId = useCallback((): string => {
        toastSeqRef.current += 1;
        return `${Date.now()}-${toastSeqRef.current}`;
    }, []);

    useEffect(() => {
        if (!user) {
            setNotifications([]);
            setUnreadCount(0);
            setActiveToasts([]);
            setIncomingMessage(null);
            return;
        }

        let cancelled = false;

        void fetchClient<NotificationsListResponse>('/notifications').then((notifRes) => {
            if (!cancelled && notifRes?.ok) {
                setNotifications(Array.isArray(notifRes.notifications) ? notifRes.notifications : []);
                setUnreadCount(typeof notifRes.unread_count === 'number' ? notifRes.unread_count : 0);
            }
        });

        return () => {
            cancelled = true;
        };
    }, [user]);

    useEffect(() => {
        if (!socket || !user) return;

        const handleNotification = (payload: SocketNotificationPayload) => {
            const toastId = nextToastId();
            const type = payload.type || '';
            const isNewMessage = type === 'new_message';
            const shouldShowToast = payload.show_toast !== false;

            if (isNewMessage) {
                setIncomingMessage({ ...payload, type: 'new_message' });
                return;
            }

            const { id, created_at } = payload;
            const notifId = id ?? toastId;
            const normalizedNotif: NotificationItem = {
                id: notifId,
                type,
                read_at: null,
                created_at: created_at || new Date().toISOString(),
                data: payload,
            };

            let wasAdded = false;
            setNotifications((prev) => {
                if (prev.some((item) => item.id === notifId)) {
                    return prev;
                }
                wasAdded = true;
                return [normalizedNotif, ...prev];
            });

            if (wasAdded) {
                setUnreadCount((prev) => prev + 1);
                if (shouldShowToast) {
                    setActiveToasts((prev) => [...prev, { ...normalizedNotif, toastId }].slice(-3));
                }
            }
        };

        const handleMessagesDeleted = (event: ChatMessageDeletedSocketEvent) => {
            if (!event?.slug || !Array.isArray(event.message_uuids)) return;
            setIncomingMessage({
                type: 'message_deleted',
                chat_slug: event.slug,
                message_uuids: event.message_uuids,
            });
        };

        const handleChatMessageSent = (data: ChatMessageSentSocketData) => {
            if (!data?.slug || !data?.message) return;
            const msg = data.message;

            if (data.slug === 'saved' || msg.isMine || msg.author?.username === user.username) {
                return;
            }

            const targetChat = chatsRef.current?.find((c) => c.slug === data.slug);
            if (targetChat?.muted_until && new Date(targetChat.muted_until).getTime() > Date.now()) {
                return;
            }

            const currentParams = new URLSearchParams(window.location.search);
            const activeSlugInUrl =
                currentParams.get('dm') ||
                currentParams.get('gc') ||
                (currentParams.has('saved') ? 'saved' : null);
            const isViewingThisChat =
                window.location.pathname.startsWith('/chat') && activeSlugInUrl === data.slug;

            if (!isViewingThisChat) {
                const msgSettings = user.notification_settings?.messages;
                if (msgSettings?.is_enabled && msgSettings?.sound_id) {
                    audioManager.unlock();
                    void audioManager.play(msgSettings.sound_id);
                }

                const toastId = nextToastId();
                const isGroupChat = Boolean(
                    data.is_group || targetChat?.is_group || msg.author_type === 'group'
                );
                const groupTitle = targetChat ? getPlainText(targetChat.title) : '';
                const toastItem: ToastWithKey = {
                    toastId,
                    type: 'new_message',
                    slug: data.slug,
                    actor:
                        msg.author_type === 'group'
                            ? {
                                  username: data.slug,
                                  first_name: groupTitle || t('chat.badges.group_author'),
                                  avatar: targetChat?.avatar ?? null,
                              }
                            : msg.author || undefined,
                    message: {
                        text: msg.text,
                        shareable: msg.shareable ? { type: msg.shareable.type } : undefined,
                        files: msg.files?.map((f) => ({ type: f.type, name: f.name })),
                    },
                    link:
                        data.slug === 'saved'
                            ? '/chat?saved'
                            : isGroupChat
                              ? `/chat?gc=${data.slug}`
                              : `/chat?dm=${data.slug}`,
                };

                setActiveToasts((prev) => [...prev, toastItem].slice(-3));
            }
        };

        socket.on('notification', handleNotification);
        socket.on('chat.message.deleted', handleMessagesDeleted);
        socket.on('chat.message.sent', handleChatMessageSent);

        return () => {
            socket.off('notification', handleNotification);
            socket.off('chat.message.deleted', handleMessagesDeleted);
            socket.off('chat.message.sent', handleChatMessageSent);
        };
    }, [socket, user, t, nextToastId]);

    const markAsRead = useCallback(async (id: number | string) => {
        const res = await NotificationService.read(id);
        if (!res.ok) return;

        let changed = false;
        setNotifications((prev) =>
            prev.map((n) => {
                if (n.id === id && !n.read_at) {
                    changed = true;
                    return { ...n, read_at: new Date().toISOString() };
                }
                return n;
            })
        );
        if (changed) {
            setUnreadCount((prev) => Math.max(0, prev - 1));
        }
    }, []);

    const readAllNotifications = useCallback(async () => {
        const res = await NotificationService.readAll();
        if (!res.ok) return;

        setNotifications((prev) =>
            prev.map((notif) => ({
                ...notif,
                read_at: notif.read_at || new Date().toISOString(),
            }))
        );
        setUnreadCount(0);
    }, []);

    const deleteAllNotifications = useCallback(async () => {
        const res = await NotificationService.deleteAll();
        if (!res.ok) return;

        setNotifications([]);
        setUnreadCount(0);
    }, []);

    const removeToast = useCallback((toastId: string) => {
        setActiveToasts((prev) => prev.filter((toast) => toast.toastId !== toastId));
    }, []);

    return (
        <NotificationContext.Provider
            value={{
                notifications: user ? notifications : [],
                unreadCount: user ? unreadCount : 0,
                markAsRead,
                incomingMessage: user ? incomingMessage : null,
                readAllNotifications,
                deleteAllNotifications,
            }}
        >
            {children}
            <div className="fixed bottom-[20px] left-[20px] z-[9999] flex flex-col gap-[8px]">
                {activeToasts.map((toast) => (
                    <Notification
                        key={toast.toastId}
                        notification={toast}
                        onClose={() => removeToast(toast.toastId)}
                    />
                ))}
            </div>
        </NotificationContext.Provider>
    );
};