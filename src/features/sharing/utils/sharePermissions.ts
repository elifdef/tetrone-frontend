import type { ChatData, ChatPermissionKey, SharedEntityType } from '@/types/chat';

export type SharePermissionKey = Extract<
    ChatPermissionKey,
    | 'send_share_users'
    | 'send_share_posts'
    | 'send_share_comments'
    | 'send_share_spaces'
    | 'send_share_sticker_packs'
    | 'send_share_chats'
>;

export const SHARE_PERMISSION_BY_TYPE: Record<SharedEntityType, SharePermissionKey> = {
    user: 'send_share_users',
    post: 'send_share_posts',
    comment: 'send_share_comments',
    space: 'send_share_spaces',
    sticker_pack: 'send_share_sticker_packs',
    chat: 'send_share_chats',
};

export const SHARE_PERMISSION_ERROR_CODE_BY_TYPE: Record<SharedEntityType, string> = {
    user: 'ERR_PERMISSION_SHARE_USER',
    post: 'ERR_PERMISSION_SHARE_POST',
    comment: 'ERR_PERMISSION_SHARE_COMMENT',
    space: 'ERR_PERMISSION_SHARE_SPACE',
    sticker_pack: 'ERR_PERMISSION_SHARE_STICKER_PACK',
    chat: 'ERR_PERMISSION_SHARE_CHAT',
};

export const SHARE_CHAT_TITLE_KEY_BY_TYPE: Record<SharedEntityType, string> = {
    post: 'chat.share.type_post',
    comment: 'chat.share.type_comment',
    user: 'chat.share.type_user',
    space: 'chat.share.type_space',
    sticker_pack: 'chat.share.type_sticker_pack',
    chat: 'chat.share.type_chat',
};

export const SHARE_DELETED_KEY_BY_TYPE: Record<SharedEntityType, string> = {
    post: 'post.original_deleted',
    comment: 'chat.share.deleted_comment',
    user: 'chat.deleted_user',
    space: 'chat.share.deleted_space',
    sticker_pack: 'chat.share.deleted_sticker_pack',
    chat: 'chat.share.deleted_chat',
};

export function getShareChatTitleKey(type: SharedEntityType): string {
    return SHARE_CHAT_TITLE_KEY_BY_TYPE[type];
}

export function getShareDeletedKey(type: SharedEntityType): string {
    return SHARE_DELETED_KEY_BY_TYPE[type];
}

export function getChatShareDisabledReasonKey(
    chat: ChatData,
    shareableType: SharedEntityType
): string | null {
    if (chat.is_saved || !chat.is_group || !chat.my_permissions) {
        return null;
    }

    const permissionKey = SHARE_PERMISSION_BY_TYPE[shareableType];
    if (chat.my_permissions[permissionKey] === false) {
        return `code.${SHARE_PERMISSION_ERROR_CODE_BY_TYPE[shareableType]}`;
    }

    return null;
}