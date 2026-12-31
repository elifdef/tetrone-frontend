import type { TipTapDoc, UserData } from './user';
import type { PostEntity } from '@features/post/types/post';
import type { SpaceData } from './space';
import type { StickerPackItem } from './sticker';

export type ChatTypeValue = 'private' | 'group' | 'saved';

export type ChatRoleValue = 'owner' | 'admin' | 'moderator' | 'member';

export type ChatAccessModeValue = 'open' | 'invite' | 'closed';

export type SharedEntityType =
    | 'post'
    | 'comment'
    | 'user'
    | 'space'
    | 'sticker_pack'
    | 'chat';

export type ChatGroupPermissionKey =
    | 'send_messages'
    | 'send_photos'
    | 'send_videos'
    | 'send_documents'
    | 'send_stickers'
    | 'send_links'
    | 'send_share_users'
    | 'send_share_posts'
    | 'send_share_comments'
    | 'send_share_spaces'
    | 'send_share_sticker_packs'
    | 'send_share_chats'
    | 'add_members'
    | 'pin_messages'
    | 'edit_own_tags'
    | 'change_info';

export type ChatModerationPermissionKey =
    | 'delete_messages'
    | 'restrict_members'
    | 'kick_members'
    | 'ban_members'
    | 'manage_roles';

export type ChatPermissionKey = ChatGroupPermissionKey | ChatModerationPermissionKey;

export interface ChatPermissionsData {
    send_messages: boolean;
    send_photos: boolean;
    send_videos: boolean;
    send_documents: boolean;
    send_stickers: boolean;
    send_links: boolean;
    send_share_users: boolean;
    send_share_posts: boolean;
    send_share_comments: boolean;
    send_share_spaces: boolean;
    send_share_sticker_packs: boolean;
    send_share_chats: boolean;
    add_members: boolean;
    pin_messages: boolean;
    edit_own_tags: boolean;
    change_info: boolean;
    delete_messages: boolean;
    restrict_members: boolean;
    kick_members: boolean;
    ban_members: boolean;
    manage_roles: boolean;
}

export type ChatPermissionsOverride = Partial<ChatPermissionsData>;

export interface ChatCustomRoleData {
    id: number;
    name: TipTapDoc;
    name_plain: string;
    color: string | null;
    priority: number;
    permissions: ChatPermissionsData;
    members_count: number;
    created_at: string | null;
    updated_at: string | null;
}

export interface SaveChatCustomRolePayload {
    name: TipTapDoc;
    color: string | null;
    priority: number;
    permissions: Partial<ChatPermissionsData>;
}

export interface ChatCustomRolesResponse {
    code: string;
    slug?: string;
    roles: ChatCustomRoleData[];
}

export interface ChatCustomRoleResponse {
    code: string;
    slug?: string;
    role: ChatCustomRoleData;
    chat?: ChatData;
}

export interface ChatCustomRoleDeleteResponse {
    code: string;
    slug?: string;
    role_id?: number;
    chat?: ChatData;
}

export interface GroupMemberCustomRoleUpdatedResponse {
    code: string;
    slug?: string;
    username?: string;
    custom_role_id?: number | null;
    chat?: ChatData;
}

export interface ChatParticipantData {
    user: UserData | null;
    role: ChatRoleValue;
    custom_role_id?: number | null;
    custom_role?: ChatCustomRoleData | null;
    custom_title?: string | null;
    restricted_until?: string | null;
    permissions_override?: ChatPermissionsOverride | null;
    is_banned?: boolean;
    banned_at?: string | null;
    ban_reason?: string | null;
    joined_at?: string | null;
    banned_by?: UserData | null;
}

export interface ChatAttachmentPreview {
    id?: number;
    name: string;
    type: string;
    file_size?: number;
    status?: string;
    url: string | null;
    meta?: Record<string, unknown> | null;
    size?: number;
    rawFile?: File;
    previewUrl?: string;
}

export interface SharedCommentData {
    id?: string | number;
    post_id?: string | number;
    content?: TipTapDoc | string | null;
    user?: UserData | null;
    created_at?: string | null;
}

export interface ChatShareSummaryData {
    slug?: string | null;
    is_group: boolean;
    title: TipTapDoc | string | null;
    description?: TipTapDoc | string | null;
    avatar?: string | null;
    participants_count?: number | null;
}

export interface SharedEntityData {
    type: SharedEntityType;
    is_deleted?: boolean;
    post?: PostEntity | null;
    comment?: SharedCommentData | null;
    user?: UserData | null;
    space?: SpaceData | null;
    sticker_pack?: StickerPackItem | null;
    chat?: ChatShareSummaryData | null;
    id?: number | string | null;
    exists?: boolean;
    data?: Record<string, unknown> | null;
}

export interface ForwardedMessageData {
    uuid: string;
    author_type?: 'user' | 'group';
    author?: UserData | null;
    author_username?: string | null;
    sender_name: string;
    group_title?: TipTapDoc | string | null;
    group_avatar?: string | null;
    date: string;
    forwarded_from?: ForwardedMessageData | null;
}

export interface MessageReplyData {
    uuid: string;
    author_type?: 'user' | 'group';
    author?: UserData | null;
    author_username?: string | null;
    sender_name: string;
    group_title?: TipTapDoc | string | null;
    group_avatar?: string | null;
    date: string;
    text: TipTapDoc | string | null;
    files?: ChatAttachmentPreview[];
    shareable?: SharedEntityData | null;
    reply_to?: MessageReplyData | null;
}

export interface ChatMessageItem {
    uuid: string;
    text: TipTapDoc | string | null;
    reply_to?: MessageReplyData | null;
    files?: ChatAttachmentPreview[];
    shareable?: SharedEntityData | null;
    author?: UserData | null;
    author_type?: 'user' | 'group';
    is_edited?: boolean;
    is_pinned?: boolean;
    is_important?: boolean;
    can_delete?: boolean;
    can_edit?: boolean;
    can_pin?: boolean;
    is_system?: boolean;
    system_type?: string | null;
    has_forward?: boolean;
    author_role?: ChatRoleValue | null;
    author_custom_title?: string | null;
    author_custom_role?: ChatCustomRoleData | null;
    status?: 'sending' | 'sent' | 'read';
    read_at?: string | null;
    created_at: string;
    forwarded_from?: ForwardedMessageData | null;
    shared_post?: unknown;
    bundleUuids?: string[];
    isForwardBundle?: boolean;
    forwardedItems?: ChatMessageItem[];
    last_created_at?: string;
    isSameAuthor?: boolean;
    author_username?: string | null;
    isMine?: boolean;
    is_mine?: boolean;
}

export interface PendingForwardState {
    sourceChatSlug: string;
    messageUuids: string[];
    items: ChatMessageItem[];
}

export interface TypingUserInfo {
    username: string;
    first_name?: string | null;
    last_name?: string | null;
    avatar?: string | null;
}

export interface ChatUserSummaryData {
    username: string;
    first_name: string | null;
    last_name: string | null;
    avatar: string | null;
    gender?: number | null;
    is_banned?: boolean;
    is_deleted?: boolean;
    is_private?: boolean;
    is_verified?: boolean;
    verification_badge?: UserData['verification_badge'];
    username_color?: string | null;
    last_seen?: string | null;
}

export interface ChatHeaderData {
    slug: string;
    type: ChatTypeValue;
    is_pinned: boolean;
    can_send_message: boolean;
    can_pin: boolean;
    peer_username?: string;
    muted_until?: string;
    unread_count?: number;
    title?: TipTapDoc | null;
    description?: TipTapDoc | null;
    avatar?: string | null;
    participants_count?: number;
    is_locked?: boolean;
    locked_at?: string | null;
    slow_mode_seconds?: number;
    permissions?: ChatPermissionsData | null;
    my_permissions?: ChatPermissionsData | null;
    my_role?: ChatRoleValue | null;
    my_custom_role?: ChatCustomRoleData | null;
    my_custom_title?: string | null;
    my_restricted_until?: string | null;
    access_mode?: ChatAccessModeValue | null;
    can_manage_invites?: boolean;
    can_change_access_mode?: boolean;
    can_delete_group?: boolean;
}

export interface ChatData {
    slug: string;
    is_saved: boolean;
    is_group: boolean;
    is_pinned: boolean;
    is_typing: boolean;
    typing_users: TypingUserInfo[];
    muted_until: string | null;
    initiator_username: string;
    target_user: UserData | null;
    title: TipTapDoc | null;
    description: TipTapDoc | null;
    avatar: string | null;
    participants_count: number;
    owner_username: string | null;
    participants: ChatParticipantData[];
    last_message: TipTapDoc | null;
    last_message_files: ChatAttachmentPreview[];
    last_message_shareable: SharedEntityData | null;
    last_message_is_forward: boolean;
    last_message_source_uuid?: string | null;
    last_message_reply_to?: MessageReplyData | null;
    last_message_sender_username: string | null;
    last_message_author_type: 'user' | 'group';
    last_message_author: UserData | null;
    is_last_unread: boolean;
    unread_count: number;
    can_send_message: boolean;
    can_pin?: boolean;
    is_blocked?: boolean;
    created_at: string | null;
    updated_at: string | null;
    is_locked?: boolean;
    locked_at?: string | null;
    slow_mode_seconds?: number;
    permissions?: ChatPermissionsData | null;
    my_permissions?: ChatPermissionsData | null;
    my_role?: ChatRoleValue | null;
    my_custom_role?: ChatCustomRoleData | null;
    my_custom_title?: string | null;
    my_restricted_until?: string | null;
    roles?: ChatCustomRoleData[];
    access_mode?: ChatAccessModeValue | null;
    can_manage_invites?: boolean;
    can_change_access_mode?: boolean;
    can_delete_group?: boolean;
}

export interface ChatListResponse {
    code: string;
    chats: ChatData[];
}

export interface ChatInitResponse {
    code: string;
    slug: string;
    chat: ChatData;
}

export interface ChatMessagesResponse {
    code: string;
    slug?: string;
    chat?: ChatHeaderData;
    messages: ChatMessageItem[];
    authors?: Record<string, ChatUserSummaryData>;
    meta?: {
        current_page: number;
        has_more: boolean;
    };
}

export interface ChatMessageResponse {
    code: string;
    slug: string;
    uuid?: string;
    message: ChatMessageItem;
}

export interface ChatForwardResponse {
    code: string;
    target_slug: string;
    messages: ChatMessageItem[];
    message?: ChatMessageItem;
}

export interface ChatDeleteResponse {
    code: string;
    slug?: string;
    uuid?: string;
}

export interface ChatPinMessageResponse {
    code: string;
    slug: string;
    uuid: string;
    is_pinned: boolean;
}

export interface ChatImportantMessageResponse {
    code: string;
    slug: string;
    uuid: string;
    is_important: boolean;
}

export interface GroupInfoUpdatedResponse {
    code: string;
    slug: string;
    chat: ChatData;
}

export interface GroupDeletedResponse {
    code: string;
    slug: string;
}

export interface GroupMemberInvitedResponse {
    code: string;
    slug: string;
    username: string;
    chat?: ChatData;
}

export interface GroupMemberRoleUpdatedResponse {
    code: string;
    slug: string;
    username: string;
    role: ChatRoleValue;
    chat?: ChatData;
}

export interface GroupMemberKickedResponse {
    code: string;
    slug: string;
    username: string;
}

export interface GroupUpdatedResponse {
    code: string;
    slug?: string;
    username?: string;
    chat?: ChatData;
}

export interface GroupMemberUnbannedResponse {
    code: string;
    slug?: string;
    username?: string;
}

export interface BannedMembersResponse {
    code: string;
    slug?: string;
    members: ChatParticipantData[];
}

export type ChatAuditActionValue =
    | 'chat_created'
    | 'chat_deleted'
    | 'info_updated'
    | 'avatar_updated'
    | 'avatar_deleted'
    | 'access_mode_changed'
    | 'lock_changed'
    | 'slow_mode_changed'
    | 'permissions_updated'
    | 'role_created'
    | 'role_updated'
    | 'role_deleted'
    | 'member_roles_updated'
    | 'member_base_role_changed'
    | 'member_custom_title_updated'
    | 'member_added'
    | 'member_joined'
    | 'member_joined_by_invite'
    | 'member_left'
    | 'member_kicked'
    | 'member_banned'
    | 'member_unbanned'
    | 'member_restricted'
    | 'ownership_transferred'
    | 'message_pinned'
    | 'message_unpinned'
    | 'message_deleted'
    | 'messages_bulk_deleted'
    | 'invite_created'
    | 'invite_revoked'
    | 'invites_revoked_all';

export interface ChatAuditDeletedMessagePreview {
    is_expired?: boolean;
    created_at?: string | null;
    author?: UserData | null;
    text?: TipTapDoc | string | null;
    attachments_count: number;
}

export interface ChatAuditLogItem {
    id: number;
    action: ChatAuditActionValue;
    actor: UserData | null;
    target_user: UserData | null;
    metadata: Record<string, unknown> | null;
    created_at: string;
    deleted_message_preview?: ChatAuditDeletedMessagePreview | null;
}

export interface ChatAuditLogsMeta {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
}

export interface ChatAuditLogsResponse {
    code: string;
    logs: ChatAuditLogItem[];
    meta: ChatAuditLogsMeta;
}