import { useState, useCallback, useEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import { useTranslation } from 'react-i18next';
import chatService from '@/services/chat.service';
import { toTipTapDoc } from '../utils/messageParser';
import { notifySuccess, notifyError } from '@/components/common/Notify';
import type {
    ChatData,
    ChatParticipantData,
    ChatPermissionsData,
    ChatPermissionsOverride,
    ChatRoleValue,
} from '@/types/chat';
import type { TipTapDoc, UserData } from '@/types/user';

export interface UseGroupActionsParams {
    activeChatSlug: string | null;
    setChats: Dispatch<SetStateAction<ChatData[]>>;
}

export interface UseGroupActionsResult {
    bannedMembers: ChatParticipantData[];
    isLoadingBanned: boolean;
    handleLoadBannedMembers: () => void;
    handleUpdateGroupInfo: (title: TipTapDoc | string | null, description: TipTapDoc | string | null) => void;
    handleUpdateGroupAvatar: (file: File) => void;
    handleDeleteGroupAvatar: () => void;
    handleUpdatePermissions: (permissions: ChatPermissionsData) => void;
    handleUpdateLock: (isLocked: boolean) => void;
    handleUpdateSlowMode: (seconds: number) => void;
    handleInviteGroupMember: (username: string, invitedUser?: UserData) => void;
    handleUpdateGroupMemberRole: (username: string, newRole: ChatRoleValue) => void;
    handleTransferOwnership: (username: string) => void;
    handleUpdateCustomTitle: (username: string, customTitle: string | null) => void;
    handleRestrictMember: (
        username: string,
        duration: string | null,
        permissionsOverride: ChatPermissionsOverride | null
    ) => void;
    handleKickGroupMember: (username: string) => void;
    handleBanMember: (username: string, reason: string | null) => void;
    handleUnbanMember: (username: string) => void;
}

export function useGroupActions({ activeChatSlug, setChats }: UseGroupActionsParams): UseGroupActionsResult {
    const { t } = useTranslation();
    const [bannedMembers, setBannedMembers] = useState<ChatParticipantData[]>([]);
    const [isLoadingBanned, setIsLoadingBanned] = useState<boolean>(false);
    const activeSlugRef = useRef<string | null>(activeChatSlug);

    useEffect(() => {
        activeSlugRef.current = activeChatSlug;
        setBannedMembers([]);
        setIsLoadingBanned(false);
    }, [activeChatSlug]);

    const replaceChat = useCallback(
        (slug: string, updatedChat?: ChatData) => {
            if (!updatedChat) return;
            setChats((prev) => prev.map((c) => (c.slug === slug ? updatedChat : c)));
        },
        [setChats]
    );

    const handleLoadBannedMembers = useCallback(() => {
        if (!activeChatSlug) return;
        const requestedSlug = activeChatSlug;
        setIsLoadingBanned(true);
        chatService
            .getBannedGroupMembers(requestedSlug)
            .onSuccess((res) => {
                if (activeSlugRef.current !== requestedSlug) return;
                setBannedMembers(Array.isArray(res?.members) ? res.members : []);
            })
            .onError((err) => {
                if (activeSlugRef.current !== requestedSlug) return;
                notifyError(t(`code.${err?.code || 'ERR_UNKNOWN'}`));
            })
            .onFinally(() => {
                if (activeSlugRef.current === requestedSlug) {
                    setIsLoadingBanned(false);
                }
            });
    }, [activeChatSlug, t]);

    const handleUpdateGroupInfo = useCallback(
        (title: TipTapDoc | string | null, description: TipTapDoc | string | null) => {
            if (!activeChatSlug) return;
            const tiptapTitle = toTipTapDoc(title);
            const tiptapDesc = toTipTapDoc(description);
            chatService
                .updateGroupInfo(activeChatSlug, tiptapTitle, tiptapDesc)
                .onSuccess((res) => {
                    setChats((prev) =>
                        prev.map((c) => {
                            if (c.slug !== activeChatSlug) return c;
                            return res.chat ? res.chat : { ...c, title: tiptapTitle, description: tiptapDesc };
                        })
                    );
                    notifySuccess(t(`code.${res.code || 'GROUP_INFO_UPDATED'}`));
                })
                .onError((err) => {
                    notifyError(t(`code.${err?.code || 'ERR_UNKNOWN'}`));
                });
        },
        [activeChatSlug, setChats, t]
    );

    const handleUpdateGroupAvatar = useCallback(
        (file: File) => {
            if (!activeChatSlug) return;
            chatService
                .updateGroupAvatar(activeChatSlug, file)
                .onSuccess((res) => {
                    replaceChat(activeChatSlug, res.chat);
                    notifySuccess(t(`code.${res.code || 'GROUP_AVATAR_UPDATED'}`));
                })
                .onError((err) => {
                    notifyError(t(`code.${err?.code || 'ERR_UNKNOWN'}`));
                });
        },
        [activeChatSlug, replaceChat, t]
    );

    const handleDeleteGroupAvatar = useCallback(() => {
        if (!activeChatSlug) return;
        chatService
            .deleteGroupAvatar(activeChatSlug)
            .onSuccess((res) => {
                replaceChat(activeChatSlug, res.chat);
                notifySuccess(t(`code.${res.code || 'GROUP_AVATAR_DELETED'}`));
            })
            .onError((err) => {
                notifyError(t(`code.${err?.code || 'ERR_UNKNOWN'}`));
            });
    }, [activeChatSlug, replaceChat, t]);

    const handleUpdatePermissions = useCallback(
        (permissions: ChatPermissionsData) => {
            if (!activeChatSlug) return;
            chatService
                .updateGroupPermissions(activeChatSlug, permissions)
                .onSuccess((res) => {
                    setChats((prev) =>
                        prev.map((c) => {
                            if (c.slug !== activeChatSlug) return c;
                            return res.chat ? res.chat : { ...c, permissions };
                        })
                    );
                    notifySuccess(t(`code.${res.code || 'GROUP_PERMISSIONS_UPDATED'}`));
                })
                .onError((err) => {
                    notifyError(t(`code.${err?.code || 'ERR_UNKNOWN'}`));
                });
        },
        [activeChatSlug, setChats, t]
    );

    const handleUpdateLock = useCallback(
        (isLocked: boolean) => {
            if (!activeChatSlug) return;
            chatService
                .updateGroupLock(activeChatSlug, isLocked)
                .onSuccess((res) => {
                    setChats((prev) =>
                        prev.map((c) => {
                            if (c.slug !== activeChatSlug) return c;
                            return res.chat ? res.chat : { ...c, is_locked: isLocked };
                        })
                    );
                    notifySuccess(t(`code.${res.code || 'GROUP_LOCK_UPDATED'}`));
                })
                .onError((err) => {
                    notifyError(t(`code.${err?.code || 'ERR_UNKNOWN'}`));
                });
        },
        [activeChatSlug, setChats, t]
    );

    const handleUpdateSlowMode = useCallback(
        (seconds: number) => {
            if (!activeChatSlug) return;
            chatService
                .updateSlowMode(activeChatSlug, seconds)
                .onSuccess((res) => {
                    setChats((prev) =>
                        prev.map((c) => {
                            if (c.slug !== activeChatSlug) return c;
                            return res.chat ? res.chat : { ...c, slow_mode_seconds: seconds };
                        })
                    );
                    notifySuccess(t(`code.${res.code || 'GROUP_SLOW_MODE_UPDATED'}`));
                })
                .onError((err) => {
                    notifyError(t(`code.${err?.code || 'ERR_UNKNOWN'}`));
                });
        },
        [activeChatSlug, setChats, t]
    );

    const handleInviteGroupMember = useCallback(
        (username: string, invitedUser?: UserData) => {
            if (!activeChatSlug || !username) return;
            chatService
                .inviteGroupMember(activeChatSlug, username)
                .onSuccess((res) => {
                    setChats((prev) =>
                        prev.map((c) => {
                            if (c.slug !== activeChatSlug) return c;
                            if (res.chat) {
                                return res.chat;
                            }
                            const existing = c.participants || [];
                            if (existing.some((p) => p.user?.username === username)) {
                                return c;
                            }
                            const fallbackUser: UserData = invitedUser || {
                                username,
                                aliases: null,
                                first_name: username,
                                last_name: null,
                                avatar: null,
                                gender: null,
                                is_setup_complete: true,
                                is_banned: false,
                                is_deleted: false,
                                is_verified: false,
                                verification_badge: null,
                                personalization: null,
                            };
                            const nextParticipants = [...existing, { user: fallbackUser, role: 'member' as const }];
                            return {
                                ...c,
                                participants: nextParticipants,
                                participants_count: nextParticipants.length,
                            };
                        })
                    );
                    notifySuccess(t(`code.${res.code || 'GROUP_MEMBER_INVITED'}`));
                })
                .onError((err) => {
                    notifyError(t(`code.${err?.code || 'ERR_UNKNOWN'}`));
                });
        },
        [activeChatSlug, setChats, t]
    );

    const handleUpdateGroupMemberRole = useCallback(
        (username: string, newRole: ChatRoleValue) => {
            if (!activeChatSlug || !username) return;
            chatService
                .updateGroupMemberRole(activeChatSlug, username, newRole)
                .onSuccess((res) => {
                    const updatedChat = (res as { chat?: ChatData }).chat;
                    setChats((prev) =>
                        prev.map((c) => {
                            if (c.slug !== activeChatSlug) return c;
                            if (updatedChat) return updatedChat;
                            return {
                                ...c,
                                participants: (c.participants || []).map((p) =>
                                    p.user?.username === username ? { ...p, role: newRole } : p
                                ),
                            };
                        })
                    );
                    notifySuccess(t(`code.${res.code || 'GROUP_ROLE_UPDATED'}`));
                })
                .onError((err) => {
                    notifyError(t(`code.${err?.code || 'ERR_UNKNOWN'}`));
                });
        },
        [activeChatSlug, setChats, t]
    );

    const handleTransferOwnership = useCallback(
        (username: string) => {
            if (!activeChatSlug || !username) return;
            chatService
                .transferOwnership(activeChatSlug, username)
                .onSuccess((res) => {
                    replaceChat(activeChatSlug, res.chat);
                    notifySuccess(t(`code.${res.code || 'GROUP_OWNERSHIP_TRANSFERRED'}`));
                })
                .onError((err) => {
                    notifyError(t(`code.${err?.code || 'ERR_UNKNOWN'}`));
                });
        },
        [activeChatSlug, replaceChat, t]
    );

    const handleUpdateCustomTitle = useCallback(
        (username: string, customTitle: string | null) => {
            if (!activeChatSlug || !username) return;
            chatService
                .updateMemberCustomTitle(activeChatSlug, username, customTitle)
                .onSuccess((res) => {
                    setChats((prev) =>
                        prev.map((c) => {
                            if (c.slug !== activeChatSlug) return c;
                            if (res.chat) return res.chat;
                            return {
                                ...c,
                                participants: (c.participants || []).map((p) =>
                                    p.user?.username === username ? { ...p, custom_title: customTitle } : p
                                ),
                            };
                        })
                    );
                    notifySuccess(t(`code.${res.code || 'GROUP_MEMBER_TITLE_UPDATED'}`));
                })
                .onError((err) => {
                    notifyError(t(`code.${err?.code || 'ERR_UNKNOWN'}`));
                });
        },
        [activeChatSlug, setChats, t]
    );

    const handleRestrictMember = useCallback(
        (
            username: string,
            duration: string | null,
            permissionsOverride: ChatPermissionsOverride | null
        ) => {
            if (!activeChatSlug || !username) return;
            chatService
                .restrictGroupMember(activeChatSlug, username, duration, permissionsOverride)
                .onSuccess((res) => {
                    replaceChat(activeChatSlug, res.chat);
                    notifySuccess(t(`code.${res.code || 'GROUP_MEMBER_RESTRICTED'}`));
                })
                .onError((err) => {
                    notifyError(t(`code.${err?.code || 'ERR_UNKNOWN'}`));
                });
        },
        [activeChatSlug, replaceChat, t]
    );

    const handleKickGroupMember = useCallback(
        (username: string) => {
            if (!activeChatSlug || !username) return;
            chatService
                .kickGroupMember(activeChatSlug, username)
                .onSuccess((res) => {
                    setChats((prev) =>
                        prev.map((c) => {
                            if (c.slug !== activeChatSlug) return c;
                            const updatedParticipants = (c.participants || []).filter(
                                (p) => p.user?.username !== username
                            );
                            return {
                                ...c,
                                participants: updatedParticipants,
                                participants_count: updatedParticipants.length,
                            };
                        })
                    );
                    notifySuccess(t(`code.${res.code || 'GROUP_MEMBER_KICKED'}`));
                })
                .onError((err) => {
                    notifyError(t(`code.${err?.code || 'ERR_UNKNOWN'}`));
                });
        },
        [activeChatSlug, setChats, t]
    );

    const handleBanMember = useCallback(
        (username: string, reason: string | null) => {
            if (!activeChatSlug || !username) return;
            const requestedSlug = activeChatSlug;
            chatService
                .banGroupMember(requestedSlug, username, reason)
                .onSuccess((res) => {
                    setChats((prev) =>
                        prev.map((c) => {
                            if (c.slug !== requestedSlug) return c;
                            if (res.chat) return res.chat;
                            const updatedParticipants = (c.participants || []).filter(
                                (p) => p.user?.username !== username
                            );
                            return {
                                ...c,
                                participants: updatedParticipants,
                                participants_count: updatedParticipants.length,
                            };
                        })
                    );
                    handleLoadBannedMembers();
                    notifySuccess(t(`code.${res.code || 'GROUP_MEMBER_BANNED'}`));
                })
                .onError((err) => {
                    notifyError(t(`code.${err?.code || 'ERR_UNKNOWN'}`));
                });
        },
        [activeChatSlug, setChats, handleLoadBannedMembers, t]
    );

    const handleUnbanMember = useCallback(
        (username: string) => {
            if (!activeChatSlug || !username) return;
            const requestedSlug = activeChatSlug;
            chatService
                .unbanGroupMember(requestedSlug, username)
                .onSuccess((res) => {
                    if (activeSlugRef.current === requestedSlug) {
                        setBannedMembers((prev) => prev.filter((p) => p.user?.username !== username));
                    }
                    notifySuccess(t(`code.${res.code || 'GROUP_MEMBER_UNBANNED'}`));
                })
                .onError((err) => {
                    notifyError(t(`code.${err?.code || 'ERR_UNKNOWN'}`));
                });
        },
        [activeChatSlug, t]
    );

    return {
        bannedMembers,
        isLoadingBanned,
        handleLoadBannedMembers,
        handleUpdateGroupInfo,
        handleUpdateGroupAvatar,
        handleDeleteGroupAvatar,
        handleUpdatePermissions,
        handleUpdateLock,
        handleUpdateSlowMode,
        handleInviteGroupMember,
        handleUpdateGroupMemberRole,
        handleTransferOwnership,
        handleUpdateCustomTitle,
        handleRestrictMember,
        handleKickGroupMember,
        handleBanMember,
        handleUnbanMember,
    };
}