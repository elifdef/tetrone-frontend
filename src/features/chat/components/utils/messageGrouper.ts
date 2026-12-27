import type { ChatData, ChatMessageItem } from '@/types/chat';
import type { UserData } from '@/types/user';

export interface GroupedChatMessage extends ChatMessageItem {
    isForwardBundle: boolean;
    forwardedItems?: ChatMessageItem[];
    bundleUuids: string[];
    last_created_at?: string;
    isSameAuthor: boolean;
}

export interface MessageDayGroup {
    dateKey: string;
    label: string;
    items: GroupedChatMessage[];
}

const getSenderKey = (
    m: ChatMessageItem | null | undefined,
    currentUser: UserData | null | undefined,
    activeChat: ChatData | null | undefined
): string | null => {
    if (!m) return null;
    if (m.author_type === 'group') return `group_${activeChat?.slug ?? ''}`;
    return (m.isMine ? currentUser?.username : m.author?.username) ?? null;
};

export const groupMessagesByDay = (
    messages: ChatMessageItem[],
    currentUser: UserData | null | undefined,
    activeChat: ChatData | null | undefined,
    language = 'uk-UA'
): MessageDayGroup[] => {
    const groups: MessageDayGroup[] = [];

    messages.forEach((msg) => {
        const d = new Date(msg.created_at);
        const pad = (n: number) => String(n).padStart(2, '0');
        const dateKey = Number.isNaN(d.getTime())
            ? 'unknown'
            : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        const label = Number.isNaN(d.getTime())
            ? ''
            : d.toLocaleDateString(language, {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
              });

        let currentGroup = groups[groups.length - 1];
        if (!currentGroup || currentGroup.dateKey !== dateKey) {
            currentGroup = { dateKey, label, items: [] };
            groups.push(currentGroup);
        }

        if (msg.is_system) {
            currentGroup.items.push({
                ...msg,
                isForwardBundle: false,
                bundleUuids: [msg.uuid],
                isSameAuthor: false,
            });
            return;
        }

        const prevItem = currentGroup.items[currentGroup.items.length - 1];
        const canGroupWithPrev = Boolean(prevItem && !prevItem.is_system);
        const currSenderKey = getSenderKey(msg, currentUser, activeChat);
        const prevSenderKey = canGroupWithPrev ? getSenderKey(prevItem, currentUser, activeChat) : null;
        const isForwarded = Boolean(msg.forwarded_from);

        if (isForwarded) {
            const prevTime = prevItem?.last_created_at || prevItem?.created_at;
            const timeDiffMs = prevTime ? Math.abs(d.getTime() - new Date(prevTime).getTime()) : Infinity;

            if (canGroupWithPrev && prevItem?.isForwardBundle && prevSenderKey === currSenderKey && timeDiffMs <= 5000) {
                if (!prevItem.forwardedItems) {
                    prevItem.forwardedItems = [];
                }
                prevItem.forwardedItems.push(msg);
                prevItem.bundleUuids.push(msg.uuid);
                prevItem.last_created_at = msg.created_at;
                prevItem.is_important = Boolean(prevItem.is_important || msg.is_important);
                prevItem.is_pinned = Boolean(prevItem.is_pinned || msg.is_pinned);
                prevItem.is_edited = Boolean(prevItem.is_edited || msg.is_edited);
                return;
            }

            const isSameAuthor = Boolean(canGroupWithPrev && prevSenderKey === currSenderKey);
            currentGroup.items.push({
                ...msg,
                isForwardBundle: true,
                forwardedItems: [msg],
                bundleUuids: [msg.uuid],
                last_created_at: msg.created_at,
                isSameAuthor,
            });
            return;
        }

        const isSameAuthor = Boolean(canGroupWithPrev && prevSenderKey === currSenderKey && !msg.shared_post);

        currentGroup.items.push({
            ...msg,
            isForwardBundle: false,
            bundleUuids: [msg.uuid],
            isSameAuthor,
        });
    });

    return groups;
};