import { useState, useContext, useMemo, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AuthContext } from '@context/AuthContext';
import Modal from '@components/modals/Modal';
import ImagePreviewModal from '@ui/ImagePreviewModal';
import { SavedMessagesIcon } from '@ui/Icons';
import {
    extractChatMedia,
    type FlattenedChatFile,
} from './utils/chatMediaExtractor';
import GroupInfoSection from './modals/info/GroupInfoSection';
import PrivateChatInfoSection from './modals/info/PrivateChatInfoSection';
import ChatMediaGrid from './modals/info/ChatMediaGrid';
import ChatSharedList from './modals/info/ChatSharedList';
import ChatSharedEntitiesTab from './modals/info/ChatSharedEntitiesTab';
import VideoPreviewModal, {
    type VideoPreviewItem,
} from './modals/info/VideoPreviewModal';
import GroupSettingsModal from './modals/GroupSettingsModal';
import type {
    ChatData,
    ChatMessageItem,
    ChatParticipantData,
    ChatPermissionsData,
    ChatPermissionsOverride,
    ChatRoleValue,
    ChatCustomRoleData,
    SaveChatCustomRolePayload,
} from '@/types/chat';
import type { TipTapDoc } from '@/types/tiptap';
import type { UserData } from '@/types/user';

type InfoModalTabKey =
    | 'info'
    | 'photos'
    | 'videos'
    | 'files'
    | 'audio'
    | 'links'
    | 'shared';

export interface ChatInfoModalProps {
    chat: ChatData | null;
    messages?: ChatMessageItem[];
    friendsList?: UserData[];
    allChats?: ChatData[];
    currentUser?: UserData | null;
    bannedMembers?: ChatParticipantData[];
    isLoadingBanned?: boolean;
    onClose: () => void;
    onScrollToMessage?: (messageUuid: string) => void;
    onLoadBannedMembers?: () => void;
    onUpdateGroupInfo?: (
        title: TipTapDoc | string | null,
        description: TipTapDoc | string | null
    ) => void;
    onUpdateGroupAvatar?: (file: File) => void;
    onDeleteGroupAvatar?: () => void;
    onUpdatePermissions?: (permissions: ChatPermissionsData) => void;
    onUpdateLock?: (isLocked: boolean) => void;
    onUpdateSlowMode?: (seconds: number) => void;
    onInviteMember?: (username: string, invitedUser?: UserData) => void;
    onUpdateMemberRole?: (username: string, role: ChatRoleValue) => void;
    onTransferOwnership?: (username: string) => void;
    onUpdateCustomTitle?: (username: string, customTitle: string | null) => void;
    onRestrictMember?: (
        username: string,
        duration: string | null,
        permissionsOverride: ChatPermissionsOverride | null
    ) => void;
    onKickMember?: (username: string) => void;
    onBanMember?: (username: string, reason: string | null) => void;
    onUnbanMember?: (username: string) => void;
    onDeleteGroup?: () => void;
    onDeleteChat?: () => void;
    onBlockUser?: () => void;
    onOpenSpace?: (username: string) => void;
    onOpenStickerPack?: (shortName: string) => void;
    groupRoles?: ChatCustomRoleData[];
    isLoadingRoles?: boolean;
    isSavingRole?: boolean;
    onLoadRoles?: () => void;
    onCreateRole?: (payload: SaveChatCustomRolePayload, onSuccess?: () => void) => void;
    onUpdateRole?: (
        roleId: number,
        payload: SaveChatCustomRolePayload,
        onSuccess?: () => void
    ) => void;
    onDeleteRole?: (roleId: number, onSuccess?: () => void) => void;
    onAssignCustomRole?: (username: string, customRoleId: number | null) => void;
}

export default function ChatInfoModal({
    chat,
    messages = [],
    friendsList = [],
    allChats = [],
    currentUser: fallbackUser,
    bannedMembers = [],
    isLoadingBanned = false,
    onClose,
    onScrollToMessage,
    onLoadBannedMembers,
    onUpdateGroupInfo,
    onUpdateGroupAvatar,
    onDeleteGroupAvatar,
    onUpdatePermissions,
    onUpdateLock,
    onUpdateSlowMode,
    onInviteMember,
    onUpdateMemberRole,
    onTransferOwnership,
    onUpdateCustomTitle,
    onRestrictMember,
    onKickMember,
    onBanMember,
    onUnbanMember,
    onDeleteGroup,
    onDeleteChat,
    onBlockUser,
    onOpenSpace,
    onOpenStickerPack,
    groupRoles = [],
    isLoadingRoles = false,
    isSavingRole = false,
    onLoadRoles,
    onCreateRole,
    onUpdateRole,
    onDeleteRole,
    onAssignCustomRole,
}: ChatInfoModalProps) {
    const { t } = useTranslation();
    const authContext = useContext(AuthContext) as { user?: UserData | null } | undefined;
    const currentUser = authContext?.user ?? fallbackUser ?? null;

    const [activeTab, setActiveTab] = useState<InfoModalTabKey>('info');
    const [previewPhoto, setPreviewPhoto] = useState<FlattenedChatFile | null>(null);
    const [previewVideo, setPreviewVideo] = useState<VideoPreviewItem | null>(null);
    const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);

    useEffect(() => {
        setActiveTab('info');
        setPreviewPhoto(null);
        setPreviewVideo(null);
        setIsSettingsOpen(false);
    }, [chat?.slug]);

    const { photos, videos, audioFiles, documentFiles, links, sharedItems } = useMemo(
        () => extractChatMedia(messages),
        [messages]
    );

    const hasSettingsAccess = useMemo(() => {
        if (!chat?.is_group) return false;
        const username = currentUser?.username ?? null;
        let role: ChatRoleValue | null = chat.my_role ?? null;
        if (!role && username) {
            if (chat.owner_username === username) {
                role = 'owner';
            } else {
                role =
                    (chat.participants || []).find((p) => p.user?.username === username)
                        ?.role ?? null;
            }
        }
        const perms = chat.my_permissions;
        return (
            role === 'owner' ||
            role === 'admin' ||
            role === 'moderator' ||
            Boolean(
                perms?.change_info ||
                    perms?.manage_roles ||
                    perms?.restrict_members ||
                    perms?.kick_members ||
                    perms?.ban_members ||
                    perms?.delete_messages
            )
        );
    }, [chat, currentUser?.username]);

    if (!chat) return null;

    const showSettingsModal = isSettingsOpen && hasSettingsAccess;

    const handleJumpToMessage = (messageId: string) => {
        setPreviewPhoto(null);
        setPreviewVideo(null);
        onClose();
        if (onScrollToMessage) {
            window.setTimeout(() => onScrollToMessage(messageId), 100);
        }
    };

    const handlePreviewPhoto = (file: FlattenedChatFile) => {
        setPreviewVideo(null);
        setPreviewPhoto(file);
    };

    const handlePreviewVideo = (file: FlattenedChatFile) => {
        setPreviewPhoto(null);
        setPreviewVideo({
            url: file.url,
            name: file.name,
            mimeType: file.type,
            messageId: file.messageId,
        });
    };

    const tabs: Array<{ key: InfoModalTabKey; label: string; count: number | null }> = [
        { key: 'info', label: t('chat.info_modal.tab_info'), count: null },
        { key: 'photos', label: t('chat.info_modal.tab_photos'), count: photos.length },
        { key: 'videos', label: t('chat.info_modal.tab_videos'), count: videos.length },
        { key: 'files', label: t('chat.info_modal.tab_files'), count: documentFiles.length },
        { key: 'audio', label: t('chat.info_modal.tab_audio'), count: audioFiles.length },
        { key: 'links', label: t('chat.info_modal.tab_links'), count: links.length },
        { key: 'shared', label: t('chat.info_modal.tab_shared'), count: sharedItems.length },
    ];

    const savedStats: Array<{ key: InfoModalTabKey; label: string; count: number }> = [
        { key: 'photos', label: t('chat.info_modal.tab_photos'), count: photos.length },
        { key: 'videos', label: t('chat.info_modal.tab_videos'), count: videos.length },
        { key: 'files', label: t('chat.info_modal.tab_files'), count: documentFiles.length },
        { key: 'audio', label: t('chat.info_modal.tab_audio'), count: audioFiles.length },
        { key: 'links', label: t('chat.info_modal.tab_links'), count: links.length },
        { key: 'shared', label: t('chat.info_modal.tab_shared'), count: sharedItems.length },
    ];

    return (
        <>
            <Modal
                isOpen={!showSettingsModal && !previewPhoto && !previewVideo}
                onClose={onClose}
                title={
                    chat.is_group
                        ? t('chat.info_modal.group_info')
                        : t('chat.info_modal.chat_info')
                }
                sizeClass="modal-lg"
                bodyClassName="!p-0 flex flex-col max-h-[82vh]"
            >
                <div
                    role="tablist"
                    className="flex flex-wrap items-end gap-[2px] px-[12px] pt-[8px] bg-bg-page border-b border-border shrink-0"
                >
                    {tabs.map((tab) => {
                        const isActive = activeTab === tab.key;
                        return (
                            <button
                                key={tab.key}
                                type="button"
                                role="tab"
                                aria-selected={isActive}
                                onClick={() => setActiveTab(tab.key)}
                                className={`px-[10px] py-[6px] text-[11px] border cursor-pointer outline-none transition-colors whitespace-nowrap flex items-center gap-[5px] ${
                                    isActive
                                        ? 'bg-bg-box border-border border-t-[2px] border-t-theme-link border-b-bg-box text-text-main font-bold -mb-[1px]'
                                        : 'bg-transparent border-transparent border-b-transparent text-theme-link hover:bg-nav-hover'
                                }`}
                            >
                                <span>{tab.label}</span>
                                {tab.count !== null && (
                                    <span
                                        className={`px-[4px] py-[0px] text-[9px] tabular-nums border ${
                                            isActive
                                                ? 'bg-bg-page border-border text-text-main font-bold'
                                                : 'bg-bg-box/70 border-border/70 text-text-muted font-normal'
                                        }`}
                                    >
                                        {tab.count}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>

                <div className="p-[14px] bg-bg-box overflow-y-auto flex-1 min-h-0">
                    {activeTab === 'info' &&
                        (chat.is_saved ? (
                            <div className="flex gap-[14px] max-sm:flex-col">
                                <div className="w-[150px] shrink-0 max-sm:w-full flex flex-col gap-[8px]">
                                    <div className="p-[3px] bg-bg-box border border-border">
                                        <div className="aspect-square bg-bg-page border border-border flex items-center justify-center text-theme-link">
                                            <SavedMessagesIcon size={36} />
                                        </div>
                                    </div>
                                </div>

                                <div className="flex-1 min-w-0 flex flex-col gap-[10px]">
                                    <div className="border-b border-border pb-[6px]">
                                        <div className="text-[13px] font-bold text-theme-link">
                                            {t('chat.saved_messages')}
                                        </div>
                                        <div className="text-[11px] text-text-main mt-[4px] leading-[1.45]">
                                            {t('chat.saved_description')}
                                        </div>
                                    </div>

                                    <div className="border border-border bg-bg-box">
                                        <div className="bg-section-bg text-section-text px-[10px] py-[5px] border-b border-border font-bold text-[11px]">
                                            {t('chat.info_modal.summary_header')}
                                        </div>
                                        <div className="divide-y divide-border">
                                            {savedStats.map((stat) => (
                                                <div
                                                    key={stat.key}
                                                    className="flex items-center justify-between px-[10px] py-[6px] odd:bg-bg-box even:bg-bg-page text-[11px]"
                                                >
                                                    <button
                                                        type="button"
                                                        onClick={() => setActiveTab(stat.key)}
                                                        className="bg-transparent border-none p-0 text-theme-link hover:underline cursor-pointer"
                                                    >
                                                        {stat.label}
                                                    </button>
                                                    <span className="font-bold text-text-main tabular-nums">
                                                        {stat.count}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ) : chat.is_group ? (
                            <GroupInfoSection
                                chat={chat}
                                currentUser={currentUser}
                                friendsList={friendsList}
                                allChats={allChats}
                                onOpenSettings={
                                    hasSettingsAccess
                                        ? () => setIsSettingsOpen(true)
                                        : undefined
                                }
                                onDeleteGroup={onDeleteGroup}
                                onUpdateGroupInfo={onUpdateGroupInfo}
                                onInviteMember={onInviteMember}
                                onUpdateMemberRole={onUpdateMemberRole}
                                onKickMember={onKickMember}
                                onClose={onClose}
                            />
                        ) : (
                            <PrivateChatInfoSection
                                chat={chat}
                                currentUser={currentUser}
                                onBlockUser={onBlockUser}
                                onDeleteChat={onDeleteChat}
                                onClose={onClose}
                            />
                        ))}

                    {activeTab === 'photos' && (
                        <ChatMediaGrid
                            mode="photos"
                            items={photos}
                            onPreviewPhoto={handlePreviewPhoto}
                            onJumpToMessage={handleJumpToMessage}
                        />
                    )}

                    {activeTab === 'videos' && (
                        <ChatMediaGrid
                            mode="videos"
                            items={videos}
                            onPreviewVideo={handlePreviewVideo}
                            onJumpToMessage={handleJumpToMessage}
                        />
                    )}

                    {activeTab === 'files' && (
                        <ChatSharedList
                            variant="files"
                            items={documentFiles}
                            onJumpToMessage={handleJumpToMessage}
                        />
                    )}

                    {activeTab === 'audio' && (
                        <ChatSharedList
                            variant="audio"
                            items={audioFiles}
                            onJumpToMessage={handleJumpToMessage}
                        />
                    )}

                    {activeTab === 'links' && (
                        <ChatSharedList
                            variant="links"
                            items={links}
                            onJumpToMessage={handleJumpToMessage}
                        />
                    )}

                    {activeTab === 'shared' && (
                        <ChatSharedEntitiesTab
                            items={sharedItems}
                            onJumpToMessage={handleJumpToMessage}
                            onClose={onClose}
                            onOpenSpace={onOpenSpace}
                            onOpenStickerPack={onOpenStickerPack}
                        />
                    )}
                </div>
            </Modal>

            {chat.is_group && (
                <GroupSettingsModal
                    isOpen={showSettingsModal}
                    onClose={() => setIsSettingsOpen(false)}
                    chat={chat}
                    currentUser={currentUser}
                    bannedMembers={bannedMembers}
                    isLoadingBanned={isLoadingBanned}
                    onLoadBannedMembers={onLoadBannedMembers}
                    onUpdateGroupInfo={onUpdateGroupInfo}
                    onUpdateGroupAvatar={onUpdateGroupAvatar}
                    onDeleteGroupAvatar={onDeleteGroupAvatar}
                    onUpdatePermissions={onUpdatePermissions}
                    onUpdateLock={onUpdateLock}
                    onUpdateSlowMode={onUpdateSlowMode}
                    onUpdateMemberRole={onUpdateMemberRole}
                    onTransferOwnership={onTransferOwnership}
                    onUpdateCustomTitle={onUpdateCustomTitle}
                    onRestrictMember={onRestrictMember}
                    onKickMember={onKickMember}
                    onBanMember={onBanMember}
                    onUnbanMember={onUnbanMember}
                    groupRoles={groupRoles}
                    isLoadingRoles={isLoadingRoles}
                    isSavingRole={isSavingRole}
                    onLoadRoles={onLoadRoles}
                    onCreateRole={onCreateRole}
                    onUpdateRole={onUpdateRole}
                    onDeleteRole={onDeleteRole}
                    onAssignCustomRole={onAssignCustomRole}
                    onDeleteGroup={onDeleteGroup}
                />
            )}

            <ImagePreviewModal
                isOpen={Boolean(previewPhoto)}
                onClose={() => setPreviewPhoto(null)}
                imageUrl={previewPhoto?.url ?? null}
                alt={previewPhoto?.name ?? ''}
                onJumpToMessage={
                    previewPhoto
                        ? () => handleJumpToMessage(previewPhoto.messageId)
                        : undefined
                }
            />

            <VideoPreviewModal
                video={previewVideo}
                onClose={() => setPreviewVideo(null)}
                onJumpToMessage={handleJumpToMessage}
            />
        </>
    );
}