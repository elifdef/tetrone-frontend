import { useState, useCallback, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { usePageTitle } from '../hooks/usePageTitle';
import { useChatPage } from '@/features/chat/components/hooks/useChatPage';
import ChatLayout from '@/features/chat/components/ChatLayout';
import ChatInfoModal from '@/features/chat/components/ChatInfoModal';

const HIGHLIGHT_CLASSES = [
    'bg-[rgba(91,155,213,0.3)]',
    'transition-colors',
    'duration-[2000ms]',
] as const;

export default function ChatPage() {
    const { t } = useTranslation();
    usePageTitle(t('chat.title'));

    const { layoutProps } = useChatPage();
    const [isInfoOpen, setIsInfoOpen] = useState<boolean>(false);
    const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const highlightedElRef = useRef<HTMLElement | null>(null);

    const activeChatSlug = layoutProps.activeChat?.slug ?? null;

    useEffect(() => {
        setIsInfoOpen(false);
    }, [activeChatSlug]);

    useEffect(() => {
        return () => {
            if (highlightTimerRef.current) {
                clearTimeout(highlightTimerRef.current);
            }
            if (highlightedElRef.current) {
                highlightedElRef.current.classList.remove(...HIGHLIGHT_CLASSES);
            }
        };
    }, []);

    const handleScrollToMessage = useCallback((uuid: string) => {
        const el = document.getElementById(`msg2-${uuid}`);
        if (!el) return;

        if (highlightTimerRef.current) {
            clearTimeout(highlightTimerRef.current);
        }
        if (highlightedElRef.current) {
            highlightedElRef.current.classList.remove(...HIGHLIGHT_CLASSES);
        }

        el.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
        });

        el.classList.add(...HIGHLIGHT_CLASSES);
        highlightedElRef.current = el;

        highlightTimerRef.current = setTimeout(() => {
            el.classList.remove(...HIGHLIGHT_CLASSES);
            if (highlightedElRef.current === el) {
                highlightedElRef.current = null;
            }
            highlightTimerRef.current = null;
        }, 2000);
    }, []);

    const chatLayoutProps = {
        ...layoutProps,
        onOpenInfo: () => setIsInfoOpen(true),
        onScrollToMessage: handleScrollToMessage,
    };

    return (
        <>
            <div className="w-full max-w-[800px] mx-auto flex flex-col gap-[15px] min-h-[calc(100vh-85px)]">
                <ChatLayout {...chatLayoutProps} />
            </div>

            {isInfoOpen && layoutProps.activeChat && (
                <ChatInfoModal
                    chat={layoutProps.activeChat}
                    messages={layoutProps.messages}
                    friendsList={layoutProps.friendsList}
                    currentUser={layoutProps.currentUser}
                    onClose={() => setIsInfoOpen(false)}
                    onScrollToMessage={handleScrollToMessage}
                    bannedMembers={layoutProps.bannedMembers}
                    isLoadingBanned={layoutProps.isLoadingBanned}
                    onLoadBannedMembers={layoutProps.handleLoadBannedMembers}
                    onUpdateGroupInfo={layoutProps.handleUpdateGroupInfo}
                    onUpdateGroupAvatar={layoutProps.handleUpdateGroupAvatar}
                    onDeleteGroupAvatar={layoutProps.handleDeleteGroupAvatar}
                    onUpdatePermissions={layoutProps.handleUpdatePermissions}
                    onUpdateLock={layoutProps.handleUpdateLock}
                    onUpdateSlowMode={layoutProps.handleUpdateSlowMode}
                    onInviteMember={layoutProps.handleInviteGroupMember}
                    onUpdateMemberRole={layoutProps.handleUpdateGroupMemberRole}
                    onTransferOwnership={layoutProps.handleTransferOwnership}
                    onUpdateCustomTitle={layoutProps.handleUpdateCustomTitle}
                    onRestrictMember={layoutProps.handleRestrictMember}
                    onKickMember={layoutProps.handleKickGroupMember}
                    onBanMember={layoutProps.handleBanMember}
                    onUnbanMember={layoutProps.handleUnbanMember}
                    groupRoles={layoutProps.groupRoles}
                    isLoadingRoles={layoutProps.isLoadingRoles}
                    isSavingRole={layoutProps.isSavingRole}
                    onLoadRoles={layoutProps.handleLoadRoles}
                    onCreateRole={layoutProps.handleCreateRole}
                    onUpdateRole={layoutProps.handleUpdateRole}
                    onDeleteRole={layoutProps.handleDeleteRole}
                    onAssignCustomRole={layoutProps.handleAssignCustomRole}
                    onDeleteGroup={() => {
                        if (layoutProps.activeChat) {
                            layoutProps.handleDeleteGroup(layoutProps.activeChat.slug);
                        }
                        setIsInfoOpen(false);
                    }}
                    onDeleteChat={() => {
                        if (layoutProps.activeChat) {
                            layoutProps.handleDeleteChat(layoutProps.activeChat.slug, true);
                        }
                        setIsInfoOpen(false);
                    }}
                    onBlockUser={() => {
                        const targetUser = layoutProps.activeChat?.target_user;
                        if (targetUser?.username && !targetUser.is_deleted) {
                            layoutProps.handleBlockUser(targetUser.username);
                        }
                        setIsInfoOpen(false);
                    }}
                />
            )}
        </>
    );
}