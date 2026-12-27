import type { TFunction } from 'i18next';
import { getPlainText } from './messageParser';
import type {
    ChatCustomRoleData,
    ChatData,
    ChatGroupPermissionKey,
    ChatModerationPermissionKey,
    ChatParticipantData,
    ChatPermissionKey,
    ChatPermissionsData,
    ChatRoleValue,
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
