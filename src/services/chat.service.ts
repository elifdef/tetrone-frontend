import fetchClient from '../api/client';
import type { ApiRequestHandle } from '@/types/api';
import type {
    BannedMembersResponse,
    ChatAuditLogsResponse,
    ChatCustomRoleResponse,
    ChatCustomRolesResponse,
    ChatDeleteResponse,
    ChatForwardResponse,
    ChatImportantMessageResponse,
    ChatInitResponse,
    ChatListResponse,
    ChatMessageResponse,
    ChatMessagesResponse,
    ChatPermissionsData,
    ChatPermissionsOverride,
    ChatPinMessageResponse,
    ChatRoleValue,
    GroupDeletedResponse,
    GroupInfoUpdatedResponse,
    GroupMemberInvitedResponse,
    GroupMemberKickedResponse,
    GroupMemberRoleUpdatedResponse,
    GroupMemberUnbannedResponse,
    GroupUpdatedResponse,
    SaveChatCustomRolePayload,
    ChatCustomRoleDeleteResponse,
    GroupMemberCustomRoleUpdatedResponse,
} from '@/types/chat';
import type { TipTapDoc } from '@/types/user';

export type { BannedMembersResponse, GroupMemberUnbannedResponse, GroupUpdatedResponse };

export interface UploadableChatFile {
    rawFile?: File;
}

export interface ShareableInput {
    type?: string;
    id?: string | number | null;
}

const ChatService = {
    getChats: (): ApiRequestHandle<ChatListResponse> => {
        return fetchClient<ChatListResponse>('/chats', { method: 'GET' });
    },

    initChat: (targetUsername: string): ApiRequestHandle<ChatInitResponse> => {
        return fetchClient<ChatInitResponse>('/chats/init', {
            method: 'POST',
            body: { target_username: targetUsername },
        });
    },

    createGroupChat: (
        title: TipTapDoc | string | null,
        description: TipTapDoc | string | null = '',
        participantUsernames: string[] = [],
        avatarFile: File | null = null
    ): ApiRequestHandle<ChatInitResponse> => {
        const formData = new FormData();
        formData.append('title', typeof title === 'object' && title !== null ? JSON.stringify(title) : String(title ?? ''));
        if (description) {
            formData.append('description', typeof description === 'object' ? JSON.stringify(description) : description);
        }
        participantUsernames.forEach((username) => formData.append('participants[]', username));
        if (avatarFile) {
            formData.append('avatar', avatarFile);
        }

        return fetchClient<ChatInitResponse>('/chats/group', {
            method: 'POST',
            body: formData,
        });
    },

    getMessages: (
        slug: string,
        page = 1,
        date: string | null = null
    ): ApiRequestHandle<ChatMessagesResponse> => {
        const dateParam = date ? `&date=${encodeURIComponent(date)}` : '';
        return fetchClient<ChatMessagesResponse>(
            `/chats/${encodeURIComponent(slug)}/messages?page=${page}${dateParam}&_t=${Date.now()}`,
            {
                method: 'GET',
            }
        );
    },

    sendMessage: (
        slug: string,
        text: TipTapDoc | string | null,
        files: Array<UploadableChatFile | File> = [],
        shareable: ShareableInput | null = null,
        replyToUuid: string | null = null,
        sendAsGroup = false
    ): ApiRequestHandle<ChatMessageResponse> => {
        const formData = new FormData();
        if (text) {
            formData.append('text', typeof text === 'object' ? JSON.stringify(text) : text);
        }
        if (shareable?.type && shareable?.id !== undefined && shareable?.id !== null) {
            formData.append('shareable_type', shareable.type);
            formData.append('shareable_id', String(shareable.id));
        }
        if (replyToUuid) {
            formData.append('reply_to_uuid', replyToUuid);
        }
        if (sendAsGroup) {
            formData.append('send_as_group', 'true');
        }
        files.forEach((file) => {
            const raw = file instanceof File ? file : file.rawFile;
            if (raw) {
                formData.append('media[]', raw);
            }
        });

        return fetchClient<ChatMessageResponse>(`/chats/${encodeURIComponent(slug)}/message`, {
            method: 'POST',
            body: formData,
        });
    },

    updateMessage: (
        slug: string,
        messageUuid: string,
        text: TipTapDoc | string | null,
        newFiles: Array<UploadableChatFile | File> = [],
        deletedMedia: string[] = []
    ): ApiRequestHandle<ChatMessageResponse> => {
        const formData = new FormData();
        formData.append('_method', 'PUT');

        if (text) {
            formData.append('text', typeof text === 'object' ? JSON.stringify(text) : text);
        }
        newFiles.forEach((file) => {
            const raw = file instanceof File ? file : file.rawFile;
            if (raw) {
                formData.append('media[]', raw);
            }
        });
        deletedMedia.forEach((fileName) => formData.append('deleted_media[]', fileName));

        return fetchClient<ChatMessageResponse>(
            `/chats/${encodeURIComponent(slug)}/message/${encodeURIComponent(messageUuid)}/update`,
            {
                method: 'POST',
                body: formData,
            }
        );
    },

    deleteMessage: (slug: string, messageUuid: string, forBoth = false): ApiRequestHandle<ChatDeleteResponse> => {
        return fetchClient<ChatDeleteResponse>(
            `/chats/${encodeURIComponent(slug)}/message/${encodeURIComponent(messageUuid)}`,
            {
                method: 'DELETE',
                body: { for_both: forBoth },
            }
        );
    },

    deleteBulkMessages: (
        slug: string,
        messageUuids: string[] = [],
        forBoth = false
    ): ApiRequestHandle<{ code: string; slug: string; count: number }> => {
        return fetchClient<{ code: string; slug: string; count: number }>(
            `/chats/${encodeURIComponent(slug)}/messages/bulk-delete`,
            {
                method: 'POST',
                body: { message_uuids: messageUuids, for_both: forBoth },
            }
        );
    },

    forwardMessages: (
        sourceSlug: string,
        targetSlug: string,
        messageUuids: string[] = [],
        comment: TipTapDoc | string = ''
    ): ApiRequestHandle<ChatForwardResponse> => {
        return fetchClient<ChatForwardResponse>(`/chats/${encodeURIComponent(targetSlug)}/forward`, {
            method: 'POST',
            body: {
                source_slug: sourceSlug,
                message_uuids: messageUuids,
                comment: typeof comment === 'object' ? JSON.stringify(comment) : comment,
            },
        });
    },

    toggleImportantMessage: (
        slug: string,
        messageUuid: string
    ): ApiRequestHandle<ChatImportantMessageResponse> => {
        return fetchClient<ChatImportantMessageResponse>(
            `/chats/${encodeURIComponent(slug)}/message/${encodeURIComponent(messageUuid)}/important`,
            {
                method: 'POST',
            }
        );
    },

    toggleBulkImportantMessages: (
        slug: string,
        messageUuids: string[] = []
    ): ApiRequestHandle<{ code: string; slug: string }> => {
        return fetchClient<{ code: string; slug: string }>(
            `/chats/${encodeURIComponent(slug)}/messages/bulk-important`,
            {
                method: 'POST',
                body: { message_uuids: messageUuids },
            }
        );
    },

    togglePin: (slug: string, messageUuid: string): ApiRequestHandle<ChatPinMessageResponse> => {
        return fetchClient<ChatPinMessageResponse>(
            `/chats/${encodeURIComponent(slug)}/message/${encodeURIComponent(messageUuid)}/pin`,
            {
                method: 'POST',
            }
        );
    },

    reportMessage: (
        slug: string,
        messageUuid: string,
        reason: string
    ): ApiRequestHandle<Record<string, unknown>> => {
        return fetchClient(`/chats/${encodeURIComponent(slug)}/message/${encodeURIComponent(messageUuid)}/report`, {
            method: 'POST',
            body: { reason },
        });
    },

    markAsRead: (slug: string): ApiRequestHandle<{ code: string; slug: string }> => {
        return fetchClient<{ code: string; slug: string }>(`/chats/${encodeURIComponent(slug)}/read`, {
            method: 'POST',
        });
    },

    markAsUnread: (slug: string): ApiRequestHandle<{ code: string; slug: string }> => {
        return fetchClient<{ code: string; slug: string }>(`/chats/${encodeURIComponent(slug)}/unread`, {
            method: 'POST',
        });
    },

    markAllAsRead: (): ApiRequestHandle<{ code: string }> => {
        return fetchClient<{ code: string }>('/chats/read-all', {
            method: 'POST',
        });
    },

    togglePinChat: (
        slug: string,
        isPinned = true
    ): ApiRequestHandle<{ code: string; slug: string; is_pinned: boolean }> => {
        return fetchClient<{ code: string; slug: string; is_pinned: boolean }>(
            `/chats/${encodeURIComponent(slug)}/pin-chat`,
            {
                method: 'POST',
                body: { is_pinned: isPinned },
            }
        );
    },

    muteChat: (
        slug: string,
        duration: string | null = 'forever'
    ): ApiRequestHandle<{ code: string; slug: string; duration: string | null }> => {
        return fetchClient<{ code: string; slug: string; duration: string | null }>(
            `/chats/${encodeURIComponent(slug)}/mute`,
            {
                method: 'POST',
                body: { duration },
            }
        );
    },

    clearChatHistory: (slug: string): ApiRequestHandle<{ code: string; slug: string }> => {
        return fetchClient<{ code: string; slug: string }>(`/chats/${encodeURIComponent(slug)}/history`, {
            method: 'DELETE',
        });
    },

    deleteChat: (slug: string, forBoth = false): ApiRequestHandle<ChatDeleteResponse> => {
        return fetchClient<ChatDeleteResponse>(`/chats/${encodeURIComponent(slug)}`, {
            method: 'DELETE',
            body: { for_both: forBoth },
        });
    },

    deleteGroup: (slug: string): ApiRequestHandle<GroupDeletedResponse> => {
        return fetchClient<GroupDeletedResponse>(`/chats/${encodeURIComponent(slug)}/group`, {
            method: 'DELETE',
        });
    },

    updateGroupInfo: (
        slug: string,
        title: TipTapDoc | string | null,
        description: TipTapDoc | string | null
    ): ApiRequestHandle<GroupInfoUpdatedResponse> => {
        return fetchClient<GroupInfoUpdatedResponse>(`/chats/${encodeURIComponent(slug)}/group`, {
            method: 'PUT',
            body: {
                title: typeof title === 'object' && title !== null ? JSON.stringify(title) : title,
                description: typeof description === 'object' && description !== null ? JSON.stringify(description) : description,
            },
        });
    },

    inviteGroupMember: (slug: string, username: string): ApiRequestHandle<GroupMemberInvitedResponse> => {
        return fetchClient<GroupMemberInvitedResponse>(`/chats/${encodeURIComponent(slug)}/members`, {
            method: 'POST',
            body: { username },
        });
    },

    updateGroupMemberRole: (
        slug: string,
        username: string,
        role: ChatRoleValue
    ): ApiRequestHandle<GroupMemberRoleUpdatedResponse> => {
        return fetchClient<GroupMemberRoleUpdatedResponse>(
            `/chats/${encodeURIComponent(slug)}/members/${encodeURIComponent(username)}/role`,
            {
                method: 'PUT',
                body: { role },
            }
        );
    },

    updateGroupAvatar: (slug: string, avatarFile: File): ApiRequestHandle<GroupUpdatedResponse> => {
        const formData = new FormData();
        formData.append('avatar', avatarFile);

        return fetchClient<GroupUpdatedResponse>(`/chats/${encodeURIComponent(slug)}/group/avatar`, {
            method: 'POST',
            body: formData,
        });
    },

    deleteGroupAvatar: (slug: string): ApiRequestHandle<GroupUpdatedResponse> => {
        return fetchClient<GroupUpdatedResponse>(`/chats/${encodeURIComponent(slug)}/group/avatar`, {
            method: 'DELETE',
        });
    },

    updateGroupPermissions: (
        slug: string,
        permissions: ChatPermissionsData
    ): ApiRequestHandle<GroupUpdatedResponse> => {
        return fetchClient<GroupUpdatedResponse>(`/chats/${encodeURIComponent(slug)}/group/permissions`, {
            method: 'PUT',
            body: { permissions },
        });
    },

    updateGroupLock: (slug: string, isLocked: boolean): ApiRequestHandle<GroupUpdatedResponse> => {
        return fetchClient<GroupUpdatedResponse>(`/chats/${encodeURIComponent(slug)}/group/lock`, {
            method: 'PUT',
            body: { is_locked: isLocked },
        });
    },

    updateSlowMode: (slug: string, seconds: number): ApiRequestHandle<GroupUpdatedResponse> => {
        return fetchClient<GroupUpdatedResponse>(`/chats/${encodeURIComponent(slug)}/group/slow-mode`, {
            method: 'PUT',
            body: { slow_mode_seconds: seconds },
        });
    },

    transferOwnership: (slug: string, username: string): ApiRequestHandle<GroupUpdatedResponse> => {
        return fetchClient<GroupUpdatedResponse>(
            `/chats/${encodeURIComponent(slug)}/group/transfer-ownership`,
            {
                method: 'POST',
                body: { username },
            }
        );
    },

    updateMemberCustomTitle: (
        slug: string,
        username: string,
        customTitle: string | null
    ): ApiRequestHandle<GroupUpdatedResponse> => {
        return fetchClient<GroupUpdatedResponse>(
            `/chats/${encodeURIComponent(slug)}/members/${encodeURIComponent(username)}/title`,
            {
                method: 'PUT',
                body: { custom_title: customTitle },
            }
        );
    },

    restrictGroupMember: (
        slug: string,
        username: string,
        duration: string | null,
        permissionsOverride: ChatPermissionsOverride | null
    ): ApiRequestHandle<GroupUpdatedResponse> => {
        return fetchClient<GroupUpdatedResponse>(
            `/chats/${encodeURIComponent(slug)}/members/${encodeURIComponent(username)}/restrict`,
            {
                method: 'PUT',
                body: {
                    duration,
                    permissions_override: permissionsOverride,
                },
            }
        );
    },

    kickGroupMember: (slug: string, username: string): ApiRequestHandle<GroupMemberKickedResponse> => {
        return fetchClient<GroupMemberKickedResponse>(
            `/chats/${encodeURIComponent(slug)}/members/${encodeURIComponent(username)}`,
            {
                method: 'DELETE',
            }
        );
    },

    banGroupMember: (
        slug: string,
        username: string,
        reason: string | null = null
    ): ApiRequestHandle<GroupUpdatedResponse> => {
        return fetchClient<GroupUpdatedResponse>(
            `/chats/${encodeURIComponent(slug)}/members/${encodeURIComponent(username)}/ban`,
            {
                method: 'POST',
                body: { reason },
            }
        );
    },

    unbanGroupMember: (
        slug: string,
        username: string
    ): ApiRequestHandle<GroupMemberUnbannedResponse> => {
        return fetchClient<GroupMemberUnbannedResponse>(
            `/chats/${encodeURIComponent(slug)}/members/${encodeURIComponent(username)}/ban`,
            {
                method: 'DELETE',
            }
        );
    },

    getBannedGroupMembers: (slug: string): ApiRequestHandle<BannedMembersResponse> => {
        return fetchClient<BannedMembersResponse>(
            `/chats/${encodeURIComponent(slug)}/members/banned`,
            {
                method: 'GET',
            }
        );
    },

    getAuditLogs: (
        slug: string,
        page = 1,
        perPage?: number
    ): ApiRequestHandle<ChatAuditLogsResponse> => {
        const params = new URLSearchParams();
        params.set('page', String(page));
        if (perPage !== undefined) {
            params.set('per_page', String(perPage));
        }

        return fetchClient<ChatAuditLogsResponse>(
            `/chats/${encodeURIComponent(slug)}/logs?${params.toString()}`,
            {
                method: 'GET',
            }
        );
    },

    listRoles: (slug: string): ApiRequestHandle<ChatCustomRolesResponse> => {
        return fetchClient<ChatCustomRolesResponse>(
            `/chats/${encodeURIComponent(slug)}/roles`,
            {
                method: 'GET',
            }
        );
    },

    createRole: (
        slug: string,
        payload: SaveChatCustomRolePayload
    ): ApiRequestHandle<ChatCustomRoleResponse> => {
        return fetchClient<ChatCustomRoleResponse>(
            `/chats/${encodeURIComponent(slug)}/roles`,
            {
                method: 'POST',
                body: {
                    ...payload,
                    name: JSON.stringify(payload.name),
                },
            }
        );
    },

    updateRole: (
        slug: string,
        roleId: number,
        payload: SaveChatCustomRolePayload
    ): ApiRequestHandle<ChatCustomRoleResponse> => {
        return fetchClient<ChatCustomRoleResponse>(
            `/chats/${encodeURIComponent(slug)}/roles/${roleId}`,
            {
                method: 'PUT',
                body: {
                    ...payload,
                    name: JSON.stringify(payload.name),
                },
            }
        );
    },

    deleteRole: (
        slug: string,
        roleId: number
    ): ApiRequestHandle<ChatCustomRoleDeleteResponse> => {
        return fetchClient<ChatCustomRoleDeleteResponse>(
            `/chats/${encodeURIComponent(slug)}/roles/${roleId}`,
            {
                method: 'DELETE',
            }
        );
    },

    assignMemberCustomRole: (
        slug: string,
        username: string,
        customRoleId: number | null
    ): ApiRequestHandle<GroupMemberCustomRoleUpdatedResponse> => {
        return fetchClient<GroupMemberCustomRoleUpdatedResponse>(
            `/chats/${encodeURIComponent(slug)}/members/${encodeURIComponent(username)}/custom-role`,
            {
                method: 'PUT',
                body: { custom_role_id: customRoleId },
            }
        );
    },

    blockUser: (username: string): ApiRequestHandle<Record<string, unknown>> => {
        return fetchClient(`/users/${encodeURIComponent(username)}/block`, {
            method: 'POST',
        });
    },
};

export default ChatService;