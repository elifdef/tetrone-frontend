import type { UserData } from '@/types/user';
import type { SpaceData } from '@/types/space';

/**
 * Тип сутності для вибору дефолтного аватара:
 * - 'user' — користувач
 * - 'space' — простір (група)
 * - 'conversation' — групова бесіда (заготовка на майбутнє)
 */
export type AvatarEntityType = 'user' | 'space' | 'conversation';

export type AvatarEntityInput =
    | Partial<Pick<UserData, 'avatar' | 'username' | 'is_deleted' | 'is_banned'>>
    | Partial<Pick<SpaceData, 'avatar' | 'username' | 'name'>>
    | {
          avatar?: string | null;
          username?: string | null;
          name?: string | null;
          is_deleted?: boolean;
          is_banned?: boolean;
      }
    | null
    | undefined;

/** Зворотна сумісність зі старою назвою типу */
export type AvatarUserInput = AvatarEntityInput;

/**
 * Шляхи до дефолтних аватарів (можна змінити назви файлів тут)
 */
export const DEFAULT_AVATARS = {
    user: '/default.jpg',
    userDeleted: '/deleted.jpg',
    userBanned: '/blocked.jpg',
    space: '/default-space.jpeg',
    conversation: '/default-conversation.jpg',
} as const;

export const avatar = (
    entity: AvatarEntityInput,
    type: AvatarEntityType = 'user'
): string => {
    // 1. Логіка для просторів (груп)
    if (type === 'space') {
        if (entity?.avatar) return entity.avatar;
        return DEFAULT_AVATARS.space;
    }

    // 2. Заготовка для групових бесід (чатів)
    // Використовується при передачі type === 'conversation' (наприклад, для групових діалогів без власної аватарки)
    if (type === 'conversation') {
        if (entity?.avatar) return entity.avatar;
        return DEFAULT_AVATARS.conversation;
    }

    // 3. Стандартна логіка для користувачів (type === 'user')
    if (!entity) return DEFAULT_AVATARS.user;
    if ('is_deleted' in entity && entity.is_deleted) return DEFAULT_AVATARS.userDeleted;
    if ('is_banned' in entity && entity.is_banned) return DEFAULT_AVATARS.userBanned;
    if (entity.avatar) return entity.avatar;

    return DEFAULT_AVATARS.user;
};