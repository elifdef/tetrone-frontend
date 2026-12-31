import { useTranslation } from 'react-i18next';
import { useSocket } from '@context/SocketContext';
import { useDateFormatter } from '@hooks/useDateFormatter';
import Avatar from '@ui/Avatar';
import Button from '@ui/Button';
import ChatTitle from '../common/ChatTitle';
import { PencilTypingIcon, SavedMessagesIcon } from '@ui/Icons.jsx';
import type { ChatData } from '@/types/chat';

export interface ChatWindowHeaderProps {
    activeChat: ChatData;
    typingLabel?: string;
    selectedMessageUuids: string[];
    canDeleteSelected: boolean;
    onOpenInfo?: () => void;
    onStartForward: (uuids: string[]) => void;
    handleBulkImportant: () => void;
    handleBulkDelete: (deleteForBoth?: boolean) => void;
    clearSelectedMessages: () => void;
    toggleSearch: () => void;
}

export default function ChatWindowHeader({
    activeChat,
    typingLabel,
    selectedMessageUuids,
    canDeleteSelected,
    onOpenInfo,
    onStartForward,
    handleBulkImportant,
    handleBulkDelete,
    clearSelectedMessages,
    toggleSearch,
}: ChatWindowHeaderProps) {
    const { t } = useTranslation();
    const formatDate = useDateFormatter();
    const socket = useSocket() as {
        onlineUsers?: string[];
        lastSeenMap?: Record<string, string>;
    } | null;
    const onlineUsers = socket?.onlineUsers ?? [];
    const lastSeenMap = socket?.lastSeenMap ?? {};

    const getLastSeenText = () => {
        const targetUsername = activeChat.target_user?.username;
        const lastSeenValue =
            (targetUsername ? lastSeenMap[targetUsername] : undefined) ||
            activeChat.target_user?.last_seen;

        if (!lastSeenValue) {
            return t('chat.offline');
        }
        const formattedTime = formatDate(lastSeenValue);
        const genderKey =
            activeChat.target_user?.gender === 2
                ? 'chat.was_online_female'
                : 'chat.was_online_male';
        return t(genderKey, { time: formattedTime });
    };

    const isTargetOnline = Boolean(
        !activeChat.is_saved &&
            !activeChat.is_group &&
            activeChat.target_user?.username &&
            onlineUsers.includes(activeChat.target_user.username)
    );

    const groupOnlineCount =
        activeChat.is_group && Array.isArray(activeChat.participants)
            ? activeChat.participants.filter(
                  (p) => p.user?.username && onlineUsers.includes(p.user.username)
              ).length
            : 0;

    const infoLabel = activeChat.is_group
        ? t('chat.info_modal.group_info')
        : t('chat.info_modal.chat_info');

    return (
        <div className="flex items-center justify-between gap-[12px] px-[12px] py-[8px] bg-bg-page border-b border-border">
            <button
                type="button"
                onClick={onOpenInfo}
                disabled={!onOpenInfo}
                title={onOpenInfo ? infoLabel : undefined}
                className={`group flex items-center gap-[8px] min-w-0 bg-transparent border border-transparent px-[6px] py-[3px] -ml-[6px] -my-[3px] text-left transition-colors ${
                    onOpenInfo
                        ? 'cursor-pointer hover:bg-bg-hover hover:border-border focus:outline-none focus-visible:border-theme-link'
                        : 'cursor-default'
                }`}
            >
                {activeChat.is_saved ? (
                    <div className="w-[22px] h-[22px] shrink-0 bg-theme-link/15 border border-theme-link/40 flex items-center justify-center text-theme-link">
                        <SavedMessagesIcon size={14} />
                    </div>
                ) : activeChat.is_group ? (
                    <Avatar
                        type="conversation"
                        entity={{ avatar: activeChat.avatar }}
                        alt=""
                        className="w-[22px] h-[22px] shrink-0 object-cover border border-border"
                    />
                ) : (
                    <Avatar
                        user={activeChat.target_user}
                        className="w-[22px] h-[22px] shrink-0 object-cover border border-border"
                    />
                )}
                <div
                    className={`min-w-0 truncate font-bold text-[12px] text-theme-link ${
                        onOpenInfo ? 'group-hover:underline' : ''
                    }`}
                >
                    <ChatTitle chat={activeChat} />
                </div>
                {!activeChat.is_saved &&
                    (typingLabel ? (
                        <span className="shrink-0 inline-flex items-center gap-[4px] text-[10px] text-theme-link font-bold whitespace-nowrap">
                            <PencilTypingIcon />
                            <span>{typingLabel}</span>
                        </span>
                    ) : activeChat.is_group ? (
                        <span className="shrink-0 text-[10px] text-text-muted whitespace-nowrap">
                            (
                            {t('chat.participants_count', {
                                count: activeChat.participants_count,
                            })}
                            {groupOnlineCount > 0
                                ? `, ${t('chat.online_count', { count: groupOnlineCount })}`
                                : ''}
                            )
                        </span>
                    ) : isTargetOnline ? (
                        <span className="shrink-0 text-[10px] text-text-muted inline-flex items-center gap-[4px] whitespace-nowrap">
                            <span className="inline-block w-[6px] h-[6px] bg-theme-success" />
                            <span>{t('chat.online')}</span>
                        </span>
                    ) : (
                        <span className="shrink-0 text-[10px] text-text-muted inline-flex items-center gap-[4px] whitespace-nowrap">
                            <span className="inline-block w-[6px] h-[6px] bg-border" />
                            <span>{getLastSeenText()}</span>
                        </span>
                    ))}
            </button>

            <div className="shrink-0 flex items-center gap-[6px] text-[11px]">
                {selectedMessageUuids.length > 0 ? (
                    <div className="flex items-center gap-[6px] flex-wrap">
                        <span className="font-bold text-theme-link mr-[4px]">
                            {t('chat.viewer.selected_count', {
                                count: selectedMessageUuids.length,
                            })}
                        </span>
                        <Button
                            variant="primary"
                            onClick={() => onStartForward(selectedMessageUuids)}
                        >
                            {t('chat.viewer.forward_selected')}
                        </Button>
                        <Button variant="secondary" onClick={handleBulkImportant}>
                            {t('chat.viewer.star_selected')}
                        </Button>
                        {canDeleteSelected && (
                            <Button
                                variant="danger"
                                onClick={() => handleBulkDelete(true)}
                            >
                                {t('chat.viewer.delete_selected')}
                            </Button>
                        )}
                        <Button variant="secondary" onClick={clearSelectedMessages}>
                            {t('chat.viewer.clear_selection')}
                        </Button>
                    </div>
                ) : (
                    <button
                        type="button"
                        onClick={toggleSearch}
                        title={t('action.search')}
                        aria-label={t('action.search')}
                        className="w-[24px] h-[24px] flex items-center justify-center text-theme-link hover:bg-bg-hover bg-transparent border border-transparent hover:border-border cursor-pointer transition-colors"
                    >
                        <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <circle cx="11" cy="11" r="7" />
                            <line x1="21" y1="21" x2="16.65" y2="16.65" />
                        </svg>
                    </button>
                )}
            </div>
        </div>
    );
}