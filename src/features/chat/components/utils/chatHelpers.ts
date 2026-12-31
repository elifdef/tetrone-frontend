import type { TFunction } from 'i18next';
import { getPlainText } from './messageParser';
import type {
    ChatCustomRoleData,
    ChatData,
    ChatGroupPermissionKey,
    ChatHeaderData,
    ChatMessageItem,
    ChatModerationPermissionKey,
    ChatParticipantData,
    ChatPermissionKey,
    ChatPermissionsData,
    ChatRoleValue,
    ChatUserSummaryData,
    ForwardedMessageData,
    MessageReplyData,
    TypingUserInfo,
} from '@/types/chat';
import type { UserData } from '@/types/user';

export const CHAT_ROLE_RANK: Record<ChatRoleValue, number> = {
    owner: 4,
    admin: 3,
    moderator: 2,
    member: 1,
};

export type TriStateCheck = 'none' | 'some' | 'all';

export type PermissionBlockId = 'content' | 'sharing' | 'management' | 'moderation';

export interface PermissionBlockDefinition {
    id: PermissionBlockId;
    keys: readonly ChatPermissionKey[];
}

export const CHAT_GROUP_PERMISSION_KEYS: readonly ChatGroupPermissionKey[] = [
    'send_messages',
    'send_photos',
    'send_videos',
    'send_documents',
    'send_stickers',
    'send_links',
    'send_share_users',
    'send_share_posts',
    'send_share_comments',
    'send_share_spaces',
    'send_share_sticker_packs',
    'send_share_chats',
    'add_members',
    'pin_messages',
    'edit_own_tags',
    'change_info',
];

export const CHAT_MODERATION_PERMISSION_KEYS: readonly ChatModerationPermissionKey[] = [
    'delete_messages',
    'restrict_members',
    'kick_members',
    'ban_members',
    'manage_roles',
];

export const CHAT_ALL_PERMISSION_KEYS: readonly ChatPermissionKey[] = [
    ...CHAT_GROUP_PERMISSION_KEYS,
    ...CHAT_MODERATION_PERMISSION_KEYS,
];

export const CHAT_GROUP_PERMISSION_BLOCKS: readonly PermissionBlockDefinition[] = [
    {
        id: 'content',
        keys: [
            'send_messages',
            'send_photos',
            'send_videos',
            'send_documents',
            'send_stickers',
            'send_links',
        ],
    },
    {
        id: 'sharing',
        keys: [
            'send_share_users',
            'send_share_posts',
            'send_share_comments',
            'send_share_spaces',
            'send_share_sticker_packs',
            'send_share_chats',
        ],
    },
    {
        id: 'management',
        keys: ['add_members', 'pin_messages', 'edit_own_tags', 'change_info'],
    },
];

export const CHAT_ROLE_PERMISSION_BLOCKS: readonly PermissionBlockDefinition[] = [
    ...CHAT_GROUP_PERMISSION_BLOCKS,
    {
        id: 'moderation',
        keys: CHAT_MODERATION_PERMISSION_KEYS,
    },
];

export const DEFAULT_GROUP_PERMISSIONS: ChatPermissionsData = {
    send_messages: true,
    send_photos: true,
    send_videos: true,
    send_documents: true,
    send_stickers: true,
    send_links: true,
    send_share_users: true,
    send_share_posts: true,
    send_share_comments: true,
    send_share_spaces: true,
    send_share_sticker_packs: true,
    send_share_chats: true,
    add_members: true,
    pin_messages: false,
    edit_own_tags: false,
    change_info: false,
    delete_messages: false,
    restrict_members: false,
    kick_members: false,
    ban_members: false,
    manage_roles: false,
};

export const ALL_DENIED_CHAT_PERMISSIONS: ChatPermissionsData = {
    send_messages: false,
    send_photos: false,
    send_videos: false,
    send_documents: false,
    send_stickers: false,
    send_links: false,
    send_share_users: false,
    send_share_posts: false,
    send_share_comments: false,
    send_share_spaces: false,
    send_share_sticker_packs: false,
    send_share_chats: false,
    add_members: false,
    pin_messages: false,
    edit_own_tags: false,
    change_info: false,
    delete_messages: false,
    restrict_members: false,
    kick_members: false,
    ban_members: false,
    manage_roles: false,
};

export const buildDefaultAllowedPermissions = (
    isOwner: boolean,
    myPermissions?: ChatPermissionsData | null
): ChatPermissionsData => {
    const result: ChatPermissionsData = { ...ALL_DENIED_CHAT_PERMISSIONS };
    for (const key of CHAT_ALL_PERMISSION_KEYS) {
        result[key] = isOwner ? true : Boolean(myPermissions?.[key]);
    }
    return result;
};

export const getPermissionTriState = <K extends string>(
    keys: readonly K[],
    values: Record<K, boolean>
): TriStateCheck => {
    if (keys.length === 0) return 'none';
    let checkedCount = 0;
    for (const key of keys) {
        if (values[key]) {
            checkedCount += 1;
        }
    }
    if (checkedCount === 0) return 'none';
    if (checkedCount === keys.length) return 'all';
    return 'some';
};

export const countGrantedPermissions = <K extends string>(
    keys: readonly K[],
    values: Record<K, boolean>
): number => {
    let count = 0;
    for (const key of keys) {
        if (values[key]) {
            count += 1;
        }
    }
    return count;
};

export const getUserDisplayName = (user: Partial<UserData> | null | undefined): string => {
    if (!user) return '';
    const full = `${user.first_name || ''} ${user.last_name || ''}`.trim();
    return full || user.username || '';
};

export interface BuildInviteCandidateGroupsParams {
    allChats: ChatData[];
    friendsList: UserData[];
    currentUsername: string | null;
    excludeUsernames?: Set<string>;
    query?: string;
}

export interface InviteCandidateGroups {
    directUsers: UserData[];
    otherFriends: UserData[];
}

export const buildInviteCandidateGroups = ({
    allChats,
    friendsList,
    currentUsername,
    excludeUsernames,
    query = '',
}: BuildInviteCandidateGroupsParams): InviteCandidateGroups => {
    const normalizedQuery = query.trim().toLowerCase();
    const isExcluded = (user: UserData | null | undefined): boolean => {
        if (!user?.username) return true;
        if (currentUsername && user.username === currentUsername) return true;
        if (user.is_deleted || user.is_banned) return true;
        if (excludeUsernames?.has(user.username)) return true;
        return false;
    };

    const matchesQuery = (user: UserData): boolean => {
        if (!normalizedQuery) return true;
        const fullName = `${user.first_name || ''} ${user.last_name || ''}`.toLowerCase();
        return fullName.includes(normalizedQuery) || user.username.toLowerCase().includes(normalizedQuery);
    };

    const directMap = new Map<string, { user: UserData; updatedAt: number }>();
    for (const chat of allChats) {
        if (chat.is_group || chat.is_saved || chat.is_blocked) continue;
        const target = chat.target_user;
        if (!target || isExcluded(target)) continue;
        const parsedTime = chat.updated_at ? Date.parse(chat.updated_at) : 0;
        const updatedAt = Number.isNaN(parsedTime) ? 0 : parsedTime;
        const prev = directMap.get(target.username);
        if (!prev || updatedAt > prev.updatedAt) {
            directMap.set(target.username, { user: target, updatedAt });
        }
    }

    const directUsers = Array.from(directMap.values())
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map((entry) => entry.user)
        .filter(matchesQuery);

    const directUsernames = new Set(directMap.keys());
    const otherFriendsMap = new Map<string, UserData>();
    for (const friend of friendsList) {
        if (isExcluded(friend)) continue;
        if (directUsernames.has(friend.username)) continue;
        if (!otherFriendsMap.has(friend.username)) {
            otherFriendsMap.set(friend.username, friend);
        }
    }

    const otherFriends = Array.from(otherFriendsMap.values())
        .sort((a, b) => getUserDisplayName(a).localeCompare(getUserDisplayName(b)))
        .filter(matchesQuery);

    return { directUsers, otherFriends };
};

export const isFutureIsoDate = (value?: string | null): boolean => {
    if (!value) return false;
    const timestamp = Date.parse(value);
    return !Number.isNaN(timestamp) && timestamp > Date.now();
};

export const getEffectiveChatRole = (
    participant: ChatParticipantData,
    ownerUsername: string | null
): ChatRoleValue => {
    if (
        participant.role === 'owner' ||
        (ownerUsername !== null && participant.user?.username === ownerUsername)
    ) {
        return 'owner';
    }
    return participant.role;
};

export const resolveParticipantCustomRole = (
    participant: ChatParticipantData | null | undefined,
    roles: ChatCustomRoleData[] = []
): ChatCustomRoleData | null => {
    if (!participant) return null;
    if (participant.custom_role) return participant.custom_role;
    if (participant.custom_role_id != null) {
        return roles.find((role) => role.id === participant.custom_role_id) ?? null;
    }
    return null;
};

export const sortGroupParticipants = (
    participants: ChatParticipantData[],
    ownerUsername: string | null,
    roles: ChatCustomRoleData[] = []
): ChatParticipantData[] => {
    return [...participants].sort((a, b) => {
        const roleDiff =
            CHAT_ROLE_RANK[getEffectiveChatRole(b, ownerUsername)] -
            CHAT_ROLE_RANK[getEffectiveChatRole(a, ownerUsername)];
        if (roleDiff !== 0) return roleDiff;

        const roleA = resolveParticipantCustomRole(a, roles);
        const roleB = resolveParticipantCustomRole(b, roles);
        const priorityA = roleA ? roleA.priority : -1;
        const priorityB = roleB ? roleB.priority : -1;
        if (priorityB !== priorityA) return priorityB - priorityA;

        const usernameA = (a.user?.username ?? '').toLowerCase();
        const usernameB = (b.user?.username ?? '').toLowerCase();
        return usernameA.localeCompare(usernameB);
    });
};

export interface BadgeEligibilityParams {
    isSystem?: boolean;
    isGroupSender?: boolean;
    author?: Partial<UserData> | null;
    participant?: ChatParticipantData | null;
}

export const isAuthorEligibleForBadges = ({
    isSystem = false,
    isGroupSender = false,
    author,
    participant,
}: BadgeEligibilityParams): boolean => {
    if (isSystem || isGroupSender) return false;
    if (!author?.username) return false;
    if (author.is_deleted || author.is_banned) return false;
    if (participant?.is_banned) return false;
    return true;
};

export const getChatPlainShortTitle = (chat: ChatData | null | undefined, t: TFunction): string => {
    if (!chat) return '';
    if (chat.is_saved) return t('chat.saved_messages');
    if (chat.is_group) return getPlainText(chat.title);
    if (chat.target_user?.is_deleted) return t('chat.deleted_user');
    return chat.target_user?.first_name || chat.target_user?.username || '';
};

export type RawCompactMessage = Omit<ChatMessageItem, 'text'> & {
    text?: ChatMessageItem['text'];
};

export const hydrateUserSummary = (
    summary: ChatUserSummaryData,
    existing?: UserData | null
): UserData => {
    const nextPersonalization = {
        ...(existing?.personalization ?? {}),
        username_color: summary.username_color ?? null,
    };

    return {
        ...(existing ?? {}),
        username: summary.username,
        first_name: summary.first_name ?? null,
        last_name: summary.last_name ?? null,
        avatar: summary.avatar ?? null,
        ...(summary.gender !== undefined ? { gender: summary.gender } : {}),
        ...(summary.last_seen !== undefined ? { last_seen: summary.last_seen } : {}),
        is_banned: Boolean(summary.is_banned),
        is_deleted: Boolean(summary.is_deleted),
        is_private: Boolean(summary.is_private),
        is_verified: Boolean(summary.is_verified),
        verification_badge: summary.is_verified ? (summary.verification_badge ?? null) : null,
        personalization: nextPersonalization,
    } as UserData;
};

const hydrateReplyTo = (
    reply: MessageReplyData | null | undefined,
    authors: Record<string, ChatUserSummaryData>
): MessageReplyData | null => {
    if (!reply) return null;
    const summary = reply.author_username ? authors[reply.author_username] : undefined;
    return {
        ...reply,
        text: reply.text ?? null,
        author: reply.author ?? (summary ? hydrateUserSummary(summary) : null),
        reply_to: hydrateReplyTo(reply.reply_to, authors),
    };
};

const hydrateForwardedFrom = (
    forwarded: ForwardedMessageData | null | undefined,
    authors: Record<string, ChatUserSummaryData>
): ForwardedMessageData | null => {
    if (!forwarded) return null;
    const summary = forwarded.author_username ? authors[forwarded.author_username] : undefined;
    return {
        ...forwarded,
        author: forwarded.author ?? (summary ? hydrateUserSummary(summary) : null),
        forwarded_from: hydrateForwardedFrom(forwarded.forwarded_from, authors),
    };
};

export const hydrateCompactMessage = (
    raw: RawCompactMessage,
    authors: Record<string, ChatUserSummaryData>
): ChatMessageItem => {
    const isMine = Boolean(raw.isMine ?? raw.is_mine);
    const summary =
        raw.author_type !== 'group' && raw.author_username
            ? authors[raw.author_username]
            : undefined;

    return {
        ...raw,
        isMine,
        is_mine: isMine,
        author: raw.author ?? (summary ? hydrateUserSummary(summary) : null),
        text: raw.text ?? null,
        files: raw.files ?? [],
        shareable: raw.shareable ?? null,
        read_at: raw.read_at ?? null,
        reply_to: hydrateReplyTo(raw.reply_to, authors),
        forwarded_from: hydrateForwardedFrom(raw.forwarded_from, authors),
        is_edited: Boolean(raw.is_edited),
        is_pinned: Boolean(raw.is_pinned),
        is_important: Boolean(raw.is_important),
        is_system: Boolean(raw.is_system),
        system_type: raw.system_type ?? null,
        has_forward: Boolean(raw.has_forward || raw.forwarded_from),
        can_edit: Boolean(raw.can_edit),
        can_delete: Boolean(raw.can_delete),
        author_custom_title: raw.author_custom_title ?? null,
        author_custom_role: raw.author_custom_role ?? null,
    };
};

export const mergeChatHeader = (
    header: ChatHeaderData,
    authors: Record<string, ChatUserSummaryData>,
    existing: ChatData | null = null
): ChatData => {
    const isSaved = header.type === 'saved';
    const isGroup = header.type === 'group';
    const peerSummary =
        !isGroup && header.peer_username ? authors[header.peer_username] : undefined;
    const nextTargetUser = isGroup
        ? null
        : peerSummary
          ? hydrateUserSummary(peerSummary, existing?.target_user)
          : (existing?.target_user ?? null);

    // Якщо ChatRepository::findForMessagesBySlug не рахує unread_count,
    // ChatHeaderData опускає поле — зберігаємо попереднє значення до успішного markAsRead.
    const unreadCount =
        header.unread_count !== undefined ? header.unread_count : (existing?.unread_count ?? 0);

    return {
        slug: header.slug,
        is_saved: isSaved,
        is_group: isGroup,
        is_pinned: header.is_pinned,
        is_typing: existing?.is_typing ?? false,
        typing_users: existing?.typing_users ?? [],
        muted_until: header.muted_until ?? null,
        initiator_username: existing?.initiator_username ?? '',
        target_user: nextTargetUser,
        title: isGroup
            ? header.title !== undefined
                ? header.title
                : (existing?.title ?? null)
            : null,
        description: isGroup
            ? header.description !== undefined
                ? header.description
                : (existing?.description ?? null)
            : null,
        avatar: isGroup
            ? header.avatar !== undefined
                ? header.avatar
                : (existing?.avatar ?? null)
            : null,
        participants_count: isGroup
            ? (header.participants_count ?? existing?.participants_count ?? 0)
            : (existing?.participants_count ?? 0),
        owner_username: existing?.owner_username ?? null,
        participants: existing?.participants ?? [],
        last_message: existing?.last_message ?? null,
        last_message_files: existing?.last_message_files ?? [],
        last_message_shareable: existing?.last_message_shareable ?? null,
        last_message_is_forward: existing?.last_message_is_forward ?? false,
        last_message_source_uuid: existing?.last_message_source_uuid ?? null,
        last_message_reply_to: existing?.last_message_reply_to ?? null,
        last_message_sender_username: existing?.last_message_sender_username ?? null,
        last_message_author_type: existing?.last_message_author_type ?? 'user',
        last_message_author: existing?.last_message_author ?? null,
        is_last_unread: existing?.is_last_unread ?? unreadCount > 0,
        unread_count: unreadCount,
        can_send_message: header.can_send_message,
        can_pin: header.can_pin,
        is_blocked: existing?.is_blocked,
        created_at: existing?.created_at ?? null,
        updated_at: existing?.updated_at ?? null,
        ...(isGroup
            ? {
                  is_locked: Boolean(header.is_locked),
                  locked_at: header.locked_at ?? null,
                  slow_mode_seconds: header.slow_mode_seconds ?? 0,
                  permissions:
                      header.permissions !== undefined
                          ? header.permissions
                          : (existing?.permissions ?? null),
                  my_permissions:
                      header.my_permissions !== undefined
                          ? header.my_permissions
                          : (existing?.my_permissions ?? null),
                  my_role:
                      header.my_role !== undefined
                          ? header.my_role
                          : (existing?.my_role ?? null),
                  my_custom_role: header.my_custom_role ?? null,
                  my_custom_title: header.my_custom_title ?? null,
                  my_restricted_until: header.my_restricted_until ?? null,
                  roles: existing?.roles ?? [],
                  access_mode:
                      header.access_mode !== undefined
                          ? header.access_mode
                          : (existing?.access_mode ?? null),
                  can_manage_invites: Boolean(header.can_manage_invites),
                  can_change_access_mode: Boolean(header.can_change_access_mode),
                  can_delete_group: Boolean(header.can_delete_group),
              }
            : {}),
    };
};

export const getTypingText = (
    chat: ChatData | null | undefined,
    currentUser: UserData | null | undefined,
    t: TFunction,
    forceTyping = false
): string => {
    if (!chat) return '';
    let typers: TypingUserInfo[] = Array.isArray(chat.typing_users) ? [...chat.typing_users] : [];

    // Фільтруємо поточного користувача про всяк випадок
    if (currentUser?.username) {
        typers = typers.filter((u) => u.username !== currentUser.username);
    }

    if (typers.length === 0 && (chat.is_typing || forceTyping)) {
        if (!chat.is_group && chat.target_user) {
            typers = [chat.target_user];
        }
    }

    if (typers.length === 0) return '';
    if (!chat.is_group) return t('chat.typing');

    const getName = (u: TypingUserInfo): string => u.first_name || u.username || '';

    if (typers.length === 1) {
        return t('chat.typing_one', { user: getName(typers[0]) });
    }
    if (typers.length === 2) {
        return t('chat.typing_two', {
            user1: getName(typers[0]),
            user2: getName(typers[1]),
        });
    }
    if (typers.length === 3) {
        return t('chat.typing_three', {
            user1: getName(typers[0]),
            user2: getName(typers[1]),
            user3: getName(typers[2]),
        });
    }
    return t('chat.typing_many_count', { count: typers.length });
};
