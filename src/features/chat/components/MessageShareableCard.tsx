import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import Avatar from '@ui/Avatar';
import RichText from '@common/RichText';
import UserMiniCard from '@common/UserMiniCard';
import { GroupIcon } from '@ui/Icons';
import PostItem from '@features/post/components/PostItem';
import { getPlainText, parseRichText } from './utils/messageParser';
import { getUsernameColorStyle } from './utils/usernameColor';
import type { SharedEntityData } from '@/types/chat';
import type { TipTapDoc } from '@/types/tiptap';
import type { UserData } from '@/types/user';

interface ShareableCommentView {
    id?: string | number;
    post_id?: string | number;
    content?: TipTapDoc | string | null;
    user?: UserData | null;
}

interface ShareableSpaceView {
    id?: string | number;
    username?: string;
    name?: string;
    avatar?: string | null;
    description?: TipTapDoc | string | null;
    privacy?: string;
    members_count?: number;
}

interface ShareableStickerPackView {
    id?: string | number;
    slug?: string;
    title?: string;
    cover_url?: string | null;
    stickers_count?: number;
}

interface ShareableChatView {
    slug?: string;
    title?: TipTapDoc | string | null;
    avatar?: string | null;
    participants_count?: number;
}

export interface MessageShareableCardProps {
    shareable?: SharedEntityData | null;
    currentUsername?: string;
}

export default function MessageShareableCard({ shareable, currentUsername }: MessageShareableCardProps) {
    const { t } = useTranslation();

    if (!shareable) return null;

    if (shareable.is_deleted) {
        const deletedKey =
            shareable.type === 'comment'
                ? 'chat.share.deleted_comment'
                : shareable.type === 'user'
                  ? 'chat.deleted_user'
                  : shareable.type === 'space'
                    ? 'chat.share.deleted_space'
                    : shareable.type === 'sticker_pack'
                      ? 'chat.share.deleted_sticker_pack'
                      : shareable.type === 'chat'
                        ? 'chat.share.deleted_chat'
                        : 'post.original_deleted';

        return (
            <div className="mt-[6px] p-[10px] bg-bg-page border border-dashed border-border max-w-[420px] text-[11px] text-text-muted italic">
                {t(deletedKey)}
            </div>
        );
    }

    if (shareable.type === 'post' && shareable.post) {
        const postId = shareable.post.id as string | number | undefined;
        const hasPostId = postId !== undefined && postId !== null && postId !== '';

        return (
            <div className="mt-[6px] p-[8px] bg-bg-page border border-border max-w-[540px]">
                <div className="flex items-center justify-between text-[10px] font-bold text-theme-link uppercase tracking-wider mb-[4px]">
                    <span>{t('chat.badges.forwarded_post')}</span>
                    {hasPostId && (
                        <Link
                            to={`/post/${postId}`}
                            className="text-[10px] font-normal text-theme-link hover:underline normal-case"
                        >
                            {t('chat.badges.open_post')}
                        </Link>
                    )}
                </div>
                <PostItem
                    post={shareable.post}
                    isInner={true}
                    readonly={true}
                    currentUsername={currentUsername}
                    onEdit={undefined}
                    onDelete={undefined}
                    isOwner={false}
                    onLikeToggle={undefined}
                    onRepostSuccess={undefined}
                    onPublishNow={undefined}
                    onPinToggle={undefined}
                />
            </div>
        );
    }

    if (shareable.type === 'comment' && shareable.comment) {
        const comment = shareable.comment as ShareableCommentView;
        const hasPostId = comment.post_id !== undefined && comment.post_id !== null && comment.post_id !== '';
        const commentLink = hasPostId
            ? comment.id !== undefined && comment.id !== null && comment.id !== ''
                ? `/post/${comment.post_id}?comment=${comment.id}`
                : `/post/${comment.post_id}`
            : null;

        return (
            <div className="mt-[6px] p-[8px] bg-bg-page border-l-[3px] border border-border border-l-theme-link max-w-[480px]">
                <div className="flex items-center justify-between gap-[8px] mb-[6px]">
                    <span className="text-[10px] font-bold text-theme-link uppercase tracking-wider">
                        {t('chat.badges.forwarded_comment')}
                    </span>
                    {commentLink && (
                        <Link
                            to={commentLink}
                            className="text-[10px] text-theme-link hover:underline"
                        >
                            {t('chat.badges.go_to_comment')}
                        </Link>
                    )}
                </div>

                {comment.user && (
                    <div className="flex items-center gap-[6px] mb-[4px]">
                        <Link to={`/${comment.user.username}`}>
                            <Avatar
                                user={comment.user}
                                className="w-[22px] h-[22px] object-cover border border-border block"
                            />
                        </Link>
                        <Link
                            to={`/${comment.user.username}`}
                            className="text-[11px] font-bold text-theme-link hover:underline"
                            style={getUsernameColorStyle(comment.user.personalization?.username_color)}
                        >
                            {comment.user.first_name} {comment.user.last_name}
                        </Link>
                    </div>
                )}

                <div className="text-[11px] text-text-main leading-[1.35]">
                    <RichText
                        text={parseRichText(comment.content)}
                        className="comment-text"
                    />
                </div>
            </div>
        );
    }

    if (shareable.type === 'user' && shareable.user) {
        return (
            <UserMiniCard
                user={shareable.user}
                headerLabel={t('chat.badges.shared_profile')}
                className="mt-[6px] max-w-[340px]"
            />
        );
    }

    if (shareable.type === 'space' && (shareable as Record<string, unknown>).space) {
        const space = (shareable as Record<string, unknown>).space as ShareableSpaceView;
        const spaceLink = space.username ? `/${space.username}` : '/spaces';
        return (
            <div className="mt-[6px] p-[8px] bg-bg-page border border-border max-w-[360px]">
                <div className="text-[10px] font-bold text-theme-link uppercase tracking-wider mb-[6px]">
                    {t('chat.badges.shared_space')}
                </div>
                <div className="flex items-center gap-[8px]">
                    <Link to={spaceLink} className="shrink-0">
                        <img
                            src={space.avatar || '/default-space.jpeg'}
                            alt=""
                            className="w-[34px] h-[34px] object-cover border border-border block"
                        />
                    </Link>
                    <div className="min-w-0 flex-1">
                        <Link to={spaceLink} className="text-[12px] font-bold text-theme-link hover:underline truncate block">
                            {space.name || space.username}
                        </Link>
                        {space.members_count !== undefined && (
                            <div className="text-[10px] text-text-muted">
                                {t('chat.shared_tab.members_count', { count: space.members_count })}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    if (shareable.type === 'sticker_pack' && (shareable as Record<string, unknown>).sticker_pack) {
        const pack = (shareable as Record<string, unknown>).sticker_pack as ShareableStickerPackView;
        return (
            <div className="mt-[6px] p-[8px] bg-bg-page border border-border max-w-[360px]">
                <div className="text-[10px] font-bold text-theme-link uppercase tracking-wider mb-[6px]">
                    {t('chat.badges.shared_sticker_pack')}
                </div>
                <div className="flex items-center gap-[8px]">
                    {pack.cover_url ? (
                        <img
                            src={pack.cover_url}
                            alt=""
                            className="w-[34px] h-[34px] object-cover border border-border shrink-0"
                        />
                    ) : (
                        <div className="w-[34px] h-[34px] bg-bg-box border border-border shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                        <Link to="/stickers-shop" className="text-[12px] font-bold text-theme-link hover:underline truncate block">
                            {pack.title || pack.slug}
                        </Link>
                        {pack.stickers_count !== undefined && (
                            <div className="text-[10px] text-text-muted">
                                {t('chat.shared_tab.stickers_count', { count: pack.stickers_count })}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    if (shareable.type === 'chat' && (shareable as Record<string, unknown>).chat) {
        const chat = (shareable as Record<string, unknown>).chat as ShareableChatView;
        const titleText = getPlainText(chat.title);
        return (
            <div className="mt-[6px] p-[8px] bg-bg-page border border-border max-w-[360px]">
                <div className="text-[10px] font-bold text-theme-link uppercase tracking-wider mb-[6px]">
                    {t('chat.badges.shared_chat')}
                </div>
                <div className="flex items-center gap-[8px]">
                    {chat.avatar ? (
                        <img
                            src={chat.avatar}
                            alt=""
                            className="w-[34px] h-[34px] object-cover border border-border shrink-0"
                        />
                    ) : (
                        <div className="w-[34px] h-[34px] bg-bg-box border border-border flex items-center justify-center text-text-muted shrink-0">
                            <GroupIcon size={16} />
                        </div>
                    )}
                    <div className="min-w-0 flex-1">
                        <div className="text-[12px] font-bold text-text-main truncate">
                            {titleText}
                        </div>
                        {chat.participants_count !== undefined && (
                            <div className="text-[10px] text-text-muted">
                                {t('chat.shared_tab.members_count', { count: chat.participants_count })}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    return null;
}