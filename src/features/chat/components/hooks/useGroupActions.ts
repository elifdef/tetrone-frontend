import { useState, useCallback, useEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import { useTranslation } from 'react-i18next';
import chatService from '@/services/chat.service';
import { toTipTapDoc } from '../utils/messageParser';
import { notifySuccess, notifyError } from '@/components/common/Notify';
import type {
    ChatAuditLogItem,
    ChatAuditLogsMeta,
    ChatData,
    ChatParticipantData,
    ChatPermissionsData,
    ChatPermissionsOverride,
    ChatRoleValue,
    ChatCustomRoleData,
    SaveChatCustomRolePayload,
} from '@/types/chat';
import type { TipTapDoc, UserData } from '@/types/user';

const sortRolesByPriority = (roles: ChatCustomRoleData[]): ChatCustomRoleData[] =>
    [...roles].sort((a, b) => (b.priority !== a.priority ? b.priority - a.priority : a.id - b.id));

const upsertSortedRole = (
    roles: ChatCustomRoleData[],
    nextRole: ChatCustomRoleData
): ChatCustomRoleData[] => {
    const exists = roles.some((role) => role.id === nextRole.id);
    const merged = exists
        ? roles.map((role) => (role.id === nextRole.id ? nextRole : role))
        : [...roles, nextRole];
    return sortRolesByPriority(merged);
};

export interface UseGroupActionsParams {
    activeChatSlug: string | null;
    setChats: Dispatch<SetStateAction<ChatData[]>>;
    currentUsername?: string | null;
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
    groupRoles: ChatCustomRoleData[];
    hasLoadedRoles: boolean;
    isLoadingRoles: boolean;
    isSavingRole: boolean;
    handleLoadRoles: () => void;
    handleCreateRole: (payload: SaveChatCustomRolePayload, onSuccess?: () => void) => void;
    handleUpdateRole: (roleId: number, payload: SaveChatCustomRolePayload, onSuccess?: () => void) => void;
    handleDeleteRole: (roleId: number, onSuccess?: () => void) => void;
    handleAssignCustomRole: (username: string, customRoleId: number | null) => void;
    auditLogs: ChatAuditLogItem[];
    auditLogsMeta: ChatAuditLogsMeta | null;
    isLoadingAuditLogs: boolean;
    handleLoadAuditLogs: (page?: number, append?: boolean) => void;
}

export function useGroupActions({
    activeChatSlug,
    setChats,
    currentUsername = null,
}: UseGroupActionsParams): UseGroupActionsResult {
    const { t } = useTranslation();
    const [bannedMembers, setBannedMembers] = useState<ChatParticipantData[]>([]);
    const [isLoadingBanned, setIsLoadingBanned] = useState<boolean>(false);
    const activeSlugRef = useRef<string | null>(activeChatSlug);
    const rolesRequestSeqRef = useRef<number>(0);
    const auditLogsRequestSeqRef = useRef<number>(0);

    const [groupRoles, setGroupRoles] = useState<ChatCustomRoleData[]>([]);
    const [hasLoadedRoles, setHasLoadedRoles] = useState<boolean>(false);
    const [isLoadingRoles, setIsLoadingRoles] = useState<boolean>(false);
    const [isSavingRole, setIsSavingRole] = useState<boolean>(false);
    const [auditLogs, setAuditLogs] = useState<ChatAuditLogItem[]>([]);
    const [auditLogsMeta, setAuditLogsMeta] = useState<ChatAuditLogsMeta | null>(null);
    const [isLoadingAuditLogs, setIsLoadingAuditLogs] = useState<boolean>(false);

    useEffect(() => {
        activeSlugRef.current = activeChatSlug;
        rolesRequestSeqRef.current += 1;
        auditLogsRequestSeqRef.current += 1;
        setBannedMembers([]);
        setIsLoadingBanned(false);
        setGroupRoles([]);
        setHasLoadedRoles(false);
        setIsLoadingRoles(false);
        setIsSavingRole(false);
        setAuditLogs([]);
        setAuditLogsMeta(null);
        setIsLoadingAuditLogs(false);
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
            const requestedSlug = activeChatSlug;
            chatService
                .updateMemberCustomTitle(requestedSlug, username, customTitle)
                .onSuccess((res) => {
                    setChats((prev) =>
                        prev.map((c) => {
                            if (c.slug !== requestedSlug) return c;
                            if (res.chat) return res.chat;
                            const isSelf = currentUsername !== null && username === currentUsername;
                            return {
                                ...c,
                                ...(isSelf ? { my_custom_title: customTitle } : {}),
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
        [activeChatSlug, currentUsername, setChats, t]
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

    const handleLoadRoles = useCallback(() => {
        if (!activeChatSlug) return;
        const requestedSlug = activeChatSlug;
        const requestSeq = ++rolesRequestSeqRef.current;
        setIsLoadingRoles(true);
        chatService
            .listRoles(requestedSlug)
            .onSuccess((res) => {
                if (
                    activeSlugRef.current !== requestedSlug ||
                    rolesRequestSeqRef.current !== requestSeq
                ) {
                    return;
                }
                const roles = sortRolesByPriority(Array.isArray(res?.roles) ? res.roles : []);
                setGroupRoles(roles);
                setHasLoadedRoles(true);
                setChats((prev) =>
                    prev.map((c) => (c.slug === requestedSlug ? { ...c, roles } : c))
                );
            })
            .onError((err) => {
                if (activeSlugRef.current !== requestedSlug) return;
                notifyError(t(`code.${err?.code || 'ERR_UNKNOWN'}`));
            })
            .onFinally(() => {
                if (
                    activeSlugRef.current === requestedSlug &&
                    rolesRequestSeqRef.current === requestSeq
                ) {
                    setIsLoadingRoles(false);
                }
            });
    }, [activeChatSlug, setChats, t]);

    const handleCreateRole = useCallback(
        (payload: SaveChatCustomRolePayload, onSuccess?: () => void) => {
            if (!activeChatSlug) return;
            const requestedSlug = activeChatSlug;
            setIsSavingRole(true);
            chatService
                .createRole(requestedSlug, payload)
                .onSuccess((res) => {
                    if (activeSlugRef.current !== requestedSlug) return;
                    rolesRequestSeqRef.current += 1;

                    if (res.role) {
                        const createdRole = res.role;
                        setGroupRoles((prev) => {
                            const base =
                                Array.isArray(res.chat?.roles) && res.chat.roles.length > 0
                                    ? res.chat.roles
                                    : prev;
                            return upsertSortedRole(base, createdRole);
                        });
                        setHasLoadedRoles(true);
                        setChats((prev) =>
                            prev.map((c) => {
                                if (c.slug !== requestedSlug) return c;
                                const sourceChat = res.chat ?? c;
                                const base =
                                    Array.isArray(res.chat?.roles) && res.chat.roles.length > 0
                                        ? res.chat.roles
                                        : c.roles ?? [];
                                return {
                                    ...sourceChat,
                                    roles: upsertSortedRole(base, createdRole),
                                };
                            })
                        );
                    } else if (res.chat) {
                        replaceChat(requestedSlug, res.chat);
                        if (Array.isArray(res.chat.roles)) {
                            setGroupRoles(sortRolesByPriority(res.chat.roles));
                            setHasLoadedRoles(true);
                        }
                    }

                    notifySuccess(t(`code.${res.code || 'GROUP_CUSTOM_ROLE_CREATED'}`));
                    onSuccess?.();
                })
                .onError((err) => {
                    if (activeSlugRef.current !== requestedSlug) return;
                    notifyError(t(`code.${err?.code || 'ERR_UNKNOWN'}`));
                })
                .onFinally(() => {
                    if (activeSlugRef.current === requestedSlug) {
                        setIsSavingRole(false);
                    }
                });
        },
        [activeChatSlug, replaceChat, setChats, t]
    );

    const handleUpdateRole = useCallback(
        (roleId: number, payload: SaveChatCustomRolePayload, onSuccess?: () => void) => {
            if (!activeChatSlug) return;
            const requestedSlug = activeChatSlug;
            setIsSavingRole(true);
            chatService
                .updateRole(requestedSlug, roleId, payload)
                .onSuccess((res) => {
                    if (activeSlugRef.current !== requestedSlug) return;
                    rolesRequestSeqRef.current += 1;

                    if (res.role) {
                        const updatedRole = res.role;
                        setGroupRoles((prev) => {
                            const base =
                                Array.isArray(res.chat?.roles) && res.chat.roles.length > 0
                                    ? res.chat.roles
                                    : prev;
                            return upsertSortedRole(base, updatedRole);
                        });
                        setHasLoadedRoles(true);
                        setChats((prev) =>
                            prev.map((c) => {
                                if (c.slug !== requestedSlug) return c;
                                const sourceChat = res.chat ?? c;
                                const base =
                                    Array.isArray(res.chat?.roles) && res.chat.roles.length > 0
                                        ? res.chat.roles
                                        : c.roles ?? [];
                                return {
                                    ...sourceChat,
                                    roles: upsertSortedRole(base, updatedRole),
                                    ...(sourceChat.my_custom_role?.id === roleId
                                        ? { my_custom_role: updatedRole }
                                        : {}),
                                    participants: (sourceChat.participants || []).map((p) =>
                                        p.custom_role_id === roleId || p.custom_role?.id === roleId
                                            ? { ...p, custom_role_id: roleId, custom_role: updatedRole }
                                            : p
                                    ),
                                };
                            })
                        );
                    } else if (res.chat) {
                        replaceChat(requestedSlug, res.chat);
                        if (Array.isArray(res.chat.roles)) {
                            setGroupRoles(sortRolesByPriority(res.chat.roles));
                            setHasLoadedRoles(true);
                        }
                    }

                    notifySuccess(t(`code.${res.code || 'GROUP_CUSTOM_ROLE_UPDATED'}`));
                    onSuccess?.();
                })
                .onError((err) => {
                    if (activeSlugRef.current !== requestedSlug) return;
                    notifyError(t(`code.${err?.code || 'ERR_UNKNOWN'}`));
                })
                .onFinally(() => {
                    if (activeSlugRef.current === requestedSlug) {
                        setIsSavingRole(false);
                    }
                });
        },
        [activeChatSlug, replaceChat, setChats, t]
    );

    const handleDeleteRole = useCallback(
        (roleId: number, onSuccess?: () => void) => {
            if (!activeChatSlug) return;
            const requestedSlug = activeChatSlug;
            setIsSavingRole(true);
            chatService
                .deleteRole(requestedSlug, roleId)
                .onSuccess((res) => {
                    if (activeSlugRef.current !== requestedSlug) return;
                    rolesRequestSeqRef.current += 1;

                    setGroupRoles((prev) => {
                        const base = Array.isArray(res.chat?.roles) ? res.chat.roles : prev;
                        return sortRolesByPriority(base.filter((r) => r.id !== roleId));
                    });
                    setHasLoadedRoles(true);
                    setChats((prev) =>
                        prev.map((c) => {
                            if (c.slug !== requestedSlug) return c;
                            const sourceChat = res.chat ?? c;
                            const baseRoles = Array.isArray(res.chat?.roles)
                                ? res.chat.roles
                                : c.roles ?? [];
                            return {
                                ...sourceChat,
                                roles: sortRolesByPriority(
                                    baseRoles.filter((r) => r.id !== roleId)
                                ),
                                ...(sourceChat.my_custom_role?.id === roleId
                                    ? { my_custom_role: null }
                                    : {}),
                                participants: (sourceChat.participants || []).map((p) =>
                                    p.custom_role_id === roleId || p.custom_role?.id === roleId
                                        ? { ...p, custom_role_id: null, custom_role: null }
                                        : p
                                ),
                            };
                        })
                    );

                    notifySuccess(t(`code.${res.code || 'GROUP_CUSTOM_ROLE_DELETED'}`));
                    onSuccess?.();
                })
                .onError((err) => {
                    if (activeSlugRef.current !== requestedSlug) return;
                    notifyError(t(`code.${err?.code || 'ERR_UNKNOWN'}`));
                })
                .onFinally(() => {
                    if (activeSlugRef.current === requestedSlug) {
                        setIsSavingRole(false);
                    }
                });
        },
        [activeChatSlug, setChats, t]
    );

    const handleAssignCustomRole = useCallback(
        (username: string, customRoleId: number | null) => {
            if (!activeChatSlug || !username) return;
            const requestedSlug = activeChatSlug;
            chatService
                .assignMemberCustomRole(requestedSlug, username, customRoleId)
                .onSuccess((res) => {
                    if (res.chat) {
                        const incomingChat = res.chat;
                        setChats((prev) =>
                            prev.map((c) => {
                                if (c.slug !== requestedSlug) return c;
                                return {
                                    ...incomingChat,
                                    roles: Array.isArray(incomingChat.roles)
                                        ? incomingChat.roles
                                        : c.roles,
                                };
                            })
                        );
                        if (
                            Array.isArray(incomingChat.roles) &&
                            activeSlugRef.current === requestedSlug
                        ) {
                            setGroupRoles(sortRolesByPriority(incomingChat.roles));
                            setHasLoadedRoles(true);
                        }
                    } else {
                        setChats((prev) =>
                            prev.map((c) => {
                                if (c.slug !== requestedSlug) return c;
                                const targetRole =
                                    customRoleId !== null
                                        ? (c.roles || []).find((r) => r.id === customRoleId) ?? null
                                        : null;
                                const isSelf =
                                    currentUsername !== null && username === currentUsername;
                                return {
                                    ...c,
                                    ...(isSelf ? { my_custom_role: targetRole } : {}),
                                    participants: (c.participants || []).map((p) =>
                                        p.user?.username === username
                                            ? {
                                                  ...p,
                                                  custom_role_id: customRoleId,
                                                  custom_role: targetRole,
                                              }
                                            : p
                                    ),
                                };
                            })
                        );
                    }
                    notifySuccess(t(`code.${res.code || 'GROUP_MEMBER_CUSTOM_ROLE_UPDATED'}`));
                })
                .onError((err) => {
                    notifyError(t(`code.${err?.code || 'ERR_UNKNOWN'}`));
                });
        },
        [activeChatSlug, currentUsername, setChats, t]
    );

    const handleLoadAuditLogs = useCallback(
        (page = 1, append = false) => {
            if (!activeChatSlug) return;
            const requestedSlug = activeChatSlug;
            const requestSeq = ++auditLogsRequestSeqRef.current;
            setIsLoadingAuditLogs(true);
            chatService
                .getAuditLogs(requestedSlug, page)
                .onSuccess((res) => {
                    if (
                        activeSlugRef.current !== requestedSlug ||
                        auditLogsRequestSeqRef.current !== requestSeq
                    ) {
                        return;
                    }
                    const incomingLogs = Array.isArray(res?.logs) ? res.logs : [];
                    setAuditLogs((prev) => {
                        if (!append) return incomingLogs;
                        const seenIds = new Set(prev.map((item) => item.id));
                        const uniqueNew = incomingLogs.filter((item) => !seenIds.has(item.id));
                        return [...prev, ...uniqueNew];
                    });
                    setAuditLogsMeta(res?.meta ?? null);
                })
                .onError((err) => {
                    if (
                        activeSlugRef.current !== requestedSlug ||
                        auditLogsRequestSeqRef.current !== requestSeq
                    ) {
                        return;
                    }
                    notifyError(t(`code.${err?.code || 'ERR_UNKNOWN'}`));
                })
                .onFinally(() => {
                    if (
                        activeSlugRef.current === requestedSlug &&
                        auditLogsRequestSeqRef.current === requestSeq
                    ) {
                        setIsLoadingAuditLogs(false);
                    }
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
        groupRoles,
        hasLoadedRoles,
        isLoadingRoles,
        isSavingRole,
        handleLoadRoles,
        handleCreateRole,
        handleUpdateRole,
        handleDeleteRole,
        handleAssignCustomRole,
        auditLogs,
        auditLogsMeta,
        isLoadingAuditLogs,
        handleLoadAuditLogs,
    };
}
