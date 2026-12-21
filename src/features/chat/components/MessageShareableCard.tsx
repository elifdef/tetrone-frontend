import {
    SharedCardDeleted,
    SharedChatCard,
    SharedCommentCard,
    SharedPostCard,
    SharedSpaceCard,
    SharedStickerPackCard,
    SharedUserCard,
} from '@features/sharing/components/cards';
import type { SharedEntityData } from '@/types/chat';

export interface MessageShareableCardProps {
    shareable?: SharedEntityData | null;
    currentUsername?: string | null;
    interactive?: boolean;
    className?: string;
}

export default function MessageShareableCard({
    shareable,
    currentUsername,
    interactive = true,
    className = '',
}: MessageShareableCardProps) {
    if (!shareable) return null;

    const spacingClass = className || 'mt-[6px]';

    if (shareable.is_deleted) {
        return <SharedCardDeleted type={shareable.type} className={spacingClass} />;
    }

    switch (shareable.type) {
        case 'post':
            return shareable.post ? (
                <SharedPostCard
                    post={shareable.post}
                    currentUsername={currentUsername}
                    interactive={interactive}
                    className={spacingClass}
                />
            ) : null;

        case 'comment':
            return shareable.comment ? (
                <SharedCommentCard
                    comment={shareable.comment}
                    interactive={interactive}
                    className={spacingClass}
                />
            ) : null;

        case 'user':
            return shareable.user ? (
                <SharedUserCard
                    user={shareable.user}
                    interactive={interactive}
                    className={spacingClass}
                />
            ) : null;

        case 'space':
            return shareable.space ? (
                <SharedSpaceCard
                    space={shareable.space}
                    interactive={interactive}
                    className={spacingClass}
                />
            ) : null;

        case 'sticker_pack':
            return shareable.sticker_pack ? (
                <SharedStickerPackCard
                    pack={shareable.sticker_pack}
                    interactive={interactive}
                    className={spacingClass}
                />
            ) : null;

        case 'chat':
            return shareable.chat ? (
                <SharedChatCard
                    chat={shareable.chat}
                    interactive={interactive}
                    className={spacingClass}
                />
            ) : null;

        default:
            return null;
    }
}