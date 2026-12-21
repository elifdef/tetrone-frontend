import { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import ChatService from '@/services/chat.service';
import RichText from '@common/RichText';
import Avatar from '@ui/Avatar';
import Button from '@ui/Button';
import { GroupIcon } from '@ui/Icons';
import {
    getPlainText,
    parseRichText,
    toTipTapDoc,
} from '@/features/chat/components/utils/messageParser';
import { notifySuccess, notifyError } from '@common/Notify';
import { getChatShareDisabledReasonKey } from '../utils/sharePermissions';
import type { ChatData, SharedEntityType } from '@/types/chat';

export interface ShareToChatPanelProps {
    shareableType: SharedEntityType;
    shareableId: string | number;
    titlePreview?: string;
    onClose: () => void;
    onBusyChange?: (busy: boolean) => void;
}

export default function ShareToChatPanel({
    shareableType,
    shareableId,
    titlePreview = '',
    onClose,
    onBusyChange,
}: ShareToChatPanelProps) {
    const { t } = useTranslation();
    const [chats, setChats] = useState<ChatData[]>([]);
    const [loading, setLoading] = useState<boolean>(false);
    const [sendingSlug, setSendingSlug] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [commentText, setCommentText] = useState<string>('');

    useEffect(() => {
        onBusyChange?.(Boolean(sendingSlug));
    }, [sendingSlug, onBusyChange]);

    useEffect(() => () => {
        onBusyChange?.(false);
    }, [onBusyChange]);

    useEffect(() => {
        let isCancelled = false;

        setLoading(true);
        setSearchQuery('');
        setCommentText('');

        ChatService.getChats()
            .onSuccess((res) => {
                if (isCancelled) return;
                if (Array.isArray(res?.chats)) {
                    setChats(res.chats);
                }
                setLoading(false);
            })
            .onError((err) => {
                if (isCancelled) return;
                notifyError(
                    err?.code
                        ? t(`code.${err.code}`, { defaultValue: t('error.save_failed') })
                        : t('error.save_failed')
                );
                setLoading(false);
            });

        return () => {
            isCancelled = true;
        };
    }, [shareableType, shareableId, t]);

    const filteredChats = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return chats.filter((chat) => {
            if (
                !chat.is_saved &&
                (chat.can_send_message === false ||
                    chat.is_blocked ||
                    chat.target_user?.is_deleted ||
                    chat.target_user?.is_banned)
            ) {
                return false;
            }
            if (!q) return true;

            const name = chat.is_saved
                ? t('chat.saved_messages').toLowerCase()
                : chat.is_group
                  ? getPlainText(chat.title).toLowerCase()
                  : `${chat.target_user?.first_name || ''} ${chat.target_user?.last_name || ''} ${chat.target_user?.username || ''}`.toLowerCase();

            return name.includes(q);
        });
    }, [chats, searchQuery, t]);

    const hasValidShareableId =
        shareableId !== null && shareableId !== undefined && shareableId !== '';

    const handleSendToChat = (chat: ChatData) => {
        if (sendingSlug || !hasValidShareableId) return;
        if (getChatShareDisabledReasonKey(chat, shareableType) !== null) return;

        setSendingSlug(chat.slug);

        const trimmed = commentText.trim();
        const richDoc = trimmed ? toTipTapDoc(trimmed) : null;

        ChatService.sendMessage(chat.slug, richDoc, [], {
            type: shareableType,
            id: shareableId,
        })
            .onSuccess((res) => {
                if (res.code) {
                    notifySuccess(t(`code.${res.code}`));
                }
                setSendingSlug(null);
                onClose();
            })
            .onError((err) => {
                notifyError(
                    err?.code
                        ? t(`code.${err.code}`, { defaultValue: t('error.save_failed') })
                        : t('error.save_failed')
                );
                setSendingSlug(null);
            });
    };

    return (
        <div className="flex flex-col flex-1 min-h-0">
            <div className="shrink-0 p-[10px] border-b border-border flex flex-col gap-[8px] bg-bg-page">
                {titlePreview && (
                    <div className="text-[11px] text-text-muted truncate border-l-[2px] border-theme-link pl-[6px]">
                        {titlePreview}
                    </div>
                )}

                <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder={t('chat.share.comment_placeholder')}
                    className="w-full px-[8px] py-[6px] text-[11px] bg-bg-box border border-border text-text-main outline-none focus:border-theme-link"
                />

                <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('chat.share.search_chats')}
                    className="w-full px-[8px] py-[5px] text-[11px] bg-bg-box border border-border text-text-main outline-none focus:border-theme-link"
                />
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-border min-h-[180px] max-h-[340px]">
                {loading ? (
                    <div className="p-[20px] text-center text-[11px] text-text-muted">
                        {t('common.loading')}
                    </div>
                ) : filteredChats.length === 0 ? (
                    <div className="p-[20px] text-center text-[11px] text-text-muted">
                        {t('chat.share.no_chats')}
                    </div>
                ) : (
                    filteredChats.map((chat) => {
                        const isSending = sendingSlug === chat.slug;
                        const disabledReasonKey = getChatShareDisabledReasonKey(
                            chat,
                            shareableType
                        );
                        const isDisabled = Boolean(disabledReasonKey);
                        const disabledReasonText = disabledReasonKey
                            ? t(disabledReasonKey)
                            : undefined;

                        return (
                            <div
                                key={chat.slug}
                                data-chat-slug={chat.slug}
                                aria-disabled={isDisabled || undefined}
                                className={`flex items-center justify-between gap-[8px] px-[12px] py-[8px] transition-colors ${
                                    isDisabled
                                        ? 'opacity-60 bg-bg-page/50'
                                        : 'hover:bg-bg-hover'
                                }`}
                            >
                                <div className="flex items-center gap-[8px] min-w-0 flex-1">
                                    {chat.is_group ? (
                                        chat.avatar ? (
                                            <img
                                                src={chat.avatar}
                                                alt=""
                                                className="w-[30px] h-[30px] object-cover border border-border shrink-0"
                                            />
                                        ) : (
                                            <div className="w-[30px] h-[30px] bg-bg-page border border-border flex items-center justify-center text-text-muted shrink-0">
                                                <GroupIcon size={16} />
                                            </div>
                                        )
                                    ) : (
                                        <Avatar
                                            user={chat.target_user}
                                            className="w-[30px] h-[30px] object-cover border border-border shrink-0"
                                        />
                                    )}

                                    <div className="min-w-0 flex-1">
                                        <div className="text-[11px] font-bold text-text-main truncate">
                                            {chat.is_saved ? (
                                                t('chat.saved_messages')
                                            ) : chat.is_group ? (
                                                <RichText
                                                    text={parseRichText(chat.title)}
                                                    className="post-text [&_p]:inline [&_p]:m-0"
                                                    limit={100000}
                                                />
                                            ) : (
                                                `${chat.target_user?.first_name || ''} ${chat.target_user?.last_name || ''}`.trim() ||
                                                chat.target_user?.username ||
                                                ''
                                            )}
                                        </div>
                                        {disabledReasonText ? (
                                            <div className="text-[10px] text-theme-error truncate">
                                                {disabledReasonText}
                                            </div>
                                        ) : (
                                            !chat.is_saved &&
                                            !chat.is_group &&
                                            chat.target_user?.username && (
                                                <div className="text-[10px] text-text-muted truncate">
                                                    @{chat.target_user.username}
                                                </div>
                                            )
                                        )}
                                    </div>
                                </div>

                                <Button
                                    variant="primary"
                                    disabled={
                                        Boolean(sendingSlug) ||
                                        !hasValidShareableId ||
                                        isDisabled
                                    }
                                    title={disabledReasonText}
                                    onClick={() => handleSendToChat(chat)}
                                    className="shrink-0 text-[10px] px-[10px] py-[4px]"
                                >
                                    {isSending ? t('common.loading') : t('chat.share.send_btn')}
                                </Button>
                            </div>
                        );
                    })
                )}
            </div>

            <div className="shrink-0 bg-bg-page border-t border-border py-[10px] px-[15px] flex justify-end items-center gap-[10px]">
                <Button variant="secondary" onClick={onClose} disabled={Boolean(sendingSlug)}>
                    {t('action.cancel')}
                </Button>
            </div>
        </div>
    );
}