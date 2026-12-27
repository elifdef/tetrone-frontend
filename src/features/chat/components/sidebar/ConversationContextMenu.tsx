import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DotsSvg } from '@ui/Icons.jsx';
import type { ChatData } from '@/types/chat';

export type ChatMuteDuration = '1h' | '8h' | 'forever' | null;

export interface ConversationContextMenuProps {
    chat: ChatData;
    isOpen: boolean;
    onToggleMenu: () => void;
    onCloseMenu: () => void;
    onOpenChat?: (slug: string) => void;
    onTogglePinChat: (slug: string) => void;
    onMarkChatUnread: (slug: string) => void;
    onMuteChat: (slug: string, duration: ChatMuteDuration) => void;
    onClearChatHistory: (slug: string) => void;
    onDeleteChat: (slug: string, deleteForBoth?: boolean) => void;
}

const ESTIMATED_MENU_HEIGHT = 240;

export default function ConversationContextMenu({
    chat,
    isOpen,
    onToggleMenu,
    onCloseMenu,
    onOpenChat,
    onTogglePinChat,
    onMarkChatUnread,
    onMuteChat,
    onClearChatHistory,
    onDeleteChat,
}: ConversationContextMenuProps) {
    const { t } = useTranslation();
    const triggerRef = useRef<HTMLButtonElement | null>(null);
    const menuRef = useRef<HTMLDivElement | null>(null);
    const [openUpward, setOpenUpward] = useState<boolean>(false);

    useEffect(() => {
        if (!isOpen) {
            setOpenUpward(false);
            return undefined;
        }

        const updatePlacement = () => {
            const triggerEl = triggerRef.current;
            if (!triggerEl) return;

            const rect = triggerEl.getBoundingClientRect();
            const menuHeight = menuRef.current?.offsetHeight || ESTIMATED_MENU_HEIGHT;
            const spaceBelow = window.innerHeight - rect.bottom;
            const spaceAbove = rect.top;

            setOpenUpward(spaceBelow < menuHeight + 8 && spaceAbove > spaceBelow);
        };

        updatePlacement();

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                onCloseMenu();
                triggerRef.current?.focus();
            }
        };

        window.addEventListener('resize', updatePlacement);
        window.addEventListener('scroll', updatePlacement, true);
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            window.removeEventListener('resize', updatePlacement);
            window.removeEventListener('scroll', updatePlacement, true);
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen, onCloseMenu]);

    const handleAction = (fn: () => void) => {
        fn();
        onCloseMenu();
    };

    const placementClass = openUpward
        ? 'bottom-full mb-[2px]'
        : 'top-full mt-[2px]';

    const isGroupOwner =
        chat.is_group && (chat.my_role === 'owner' || chat.can_delete_group === true);
    const destructiveLabel = chat.is_group
        ? t('chat.menu.leave_group')
        : t('chat.menu.delete_chat');

    return (
        <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
            <button
                ref={triggerRef}
                type="button"
                onClick={onToggleMenu}
                aria-label={t('chat.menu.actions')}
                aria-haspopup="menu"
                aria-expanded={isOpen}
                title={t('chat.menu.actions')}
                className={`w-[22px] h-[22px] flex items-center justify-center border cursor-pointer bg-transparent transition-colors ${
                    isOpen
                        ? 'border-border bg-bg-hover text-theme-link'
                        : 'border-transparent text-text-muted hover:text-theme-link hover:border-border hover:bg-bg-hover'
                }`}
            >
                <DotsSvg />
            </button>

            {isOpen && (
                <div
                    ref={menuRef}
                    role="menu"
                    aria-label={t('chat.menu.actions')}
                    className={`absolute right-0 ${placementClass} w-[205px] max-w-[calc(100vw-16px)] bg-bg-box border border-border shadow-md z-40 flex flex-col py-[2px] text-[11px]`}
                >
                    {onOpenChat && (
                        <button
                            type="button"
                            role="menuitem"
                            onClick={() => handleAction(() => onOpenChat(chat.slug))}
                            className="w-full px-[10px] py-[6px] text-left font-bold text-theme-link hover:bg-bg-hover bg-transparent border-none cursor-pointer whitespace-nowrap truncate"
                        >
                            {t('chat.menu.open_chat')}
                        </button>
                    )}

                    {!chat.is_saved && (
                        <>
                            {onOpenChat && <div className="my-[2px] border-t border-border" />}

                            <button
                                type="button"
                                role="menuitem"
                                onClick={() => handleAction(() => onTogglePinChat(chat.slug))}
                                className="w-full px-[10px] py-[6px] text-left text-theme-link hover:bg-bg-hover bg-transparent border-none cursor-pointer whitespace-nowrap truncate"
                            >
                                {chat.is_pinned ? t('chat.menu.unpin_chat') : t('chat.menu.pin_chat')}
                            </button>

                            <button
                                type="button"
                                role="menuitem"
                                onClick={() => handleAction(() => onMarkChatUnread(chat.slug))}
                                className="w-full px-[10px] py-[6px] text-left text-theme-link hover:bg-bg-hover bg-transparent border-none cursor-pointer whitespace-nowrap truncate"
                            >
                                {t('chat.menu.mark_unread')}
                            </button>

                            <div className="my-[2px] border-t border-border" />

                            {chat.muted_until ? (
                                <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => handleAction(() => onMuteChat(chat.slug, null))}
                                    className="w-full px-[10px] py-[6px] text-left text-theme-link hover:bg-bg-hover bg-transparent border-none cursor-pointer whitespace-nowrap truncate"
                                >
                                    {t('chat.menu.unmute')}
                                </button>
                            ) : (
                                <>
                                    <button
                                        type="button"
                                        role="menuitem"
                                        onClick={() => handleAction(() => onMuteChat(chat.slug, '1h'))}
                                        className="w-full px-[10px] py-[6px] text-left text-text-main hover:bg-bg-hover bg-transparent border-none cursor-pointer whitespace-nowrap truncate"
                                    >
                                        {t('chat.menu.mute_1h')}
                                    </button>
                                    <button
                                        type="button"
                                        role="menuitem"
                                        onClick={() => handleAction(() => onMuteChat(chat.slug, '8h'))}
                                        className="w-full px-[10px] py-[6px] text-left text-text-main hover:bg-bg-hover bg-transparent border-none cursor-pointer whitespace-nowrap truncate"
                                    >
                                        {t('chat.menu.mute_8h')}
                                    </button>
                                    <button
                                        type="button"
                                        role="menuitem"
                                        onClick={() => handleAction(() => onMuteChat(chat.slug, 'forever'))}
                                        className="w-full px-[10px] py-[6px] text-left text-text-main hover:bg-bg-hover bg-transparent border-none cursor-pointer whitespace-nowrap truncate"
                                    >
                                        {t('chat.menu.mute_forever')}
                                    </button>
                                </>
                            )}
                        </>
                    )}

                    <div className="my-[2px] border-t border-border" />

                    <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleAction(() => onClearChatHistory(chat.slug))}
                        className="w-full px-[10px] py-[6px] text-left text-theme-error hover:bg-bg-hover bg-transparent border-none cursor-pointer whitespace-nowrap truncate"
                    >
                        {t('chat.menu.clear_history')}
                    </button>

                    {!chat.is_saved && !isGroupOwner && (
                        <button
                            type="button"
                            role="menuitem"
                            onClick={() => handleAction(() => onDeleteChat(chat.slug, false))}
                            className="w-full px-[10px] py-[6px] text-left text-theme-error font-bold hover:bg-bg-hover bg-transparent border-none cursor-pointer whitespace-nowrap truncate"
                        >
                            {destructiveLabel}
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}