import { memo, useState, useRef } from 'react';
import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useDateFormatter } from '@hooks/useDateFormatter';
import useOnClickOutside from '@components/editor/hooks/useOnClickOutside';
import {
    EditIcon,
    DeleteIcon,
    ReportIcon,
    DotsIcon,
    PinIcon,
    UnpinIcon,
    RocketIcon,
} from '@ui/Icons';
import Avatar from '@ui/Avatar';
import UserDisplayName from '@ui/UserDisplayName';
import { openFeedDebugModal, useTetroneDebug } from '@utils/debug';
import type { PostFeedDebug } from '@features/post/types/post';

export interface PostHeaderEntity {
    id?: number | string;
    username: string;
    name?: string;
    first_name?: string | null;
    last_name?: string | null;
    avatar?: string | null;
    avatar_url?: string | null;
    gender?: number | null;
    personalization?: Record<string, unknown> | null;
}

export interface PostHeaderPost {
    id: number | string;
    author?: PostHeaderEntity | null;
    author_type?: 'user' | 'space' | string;
    target?: PostHeaderEntity | null;
    target_type?: 'user' | 'space' | string | null;
    creator?: PostHeaderEntity | null;
    is_avatar_update?: boolean;
    created_at?: string | null;
    updated_at?: string | null;
    is_published?: boolean;
    is_pinned?: boolean;
    [key: string]: unknown;
}

export interface PostHeaderProps<TPost extends PostHeaderPost = PostHeaderPost> {
    post?: TPost | null;
    isOwner?: boolean;
    onEdit?: (post: TPost) => void;
    onDelete?: (postId: number | string) => void;
    onReport?: (postId: number | string) => void;
    currentUsername?: string | null;
    readonly?: boolean;
    isAdmin?: boolean;
    onPublishNow?: (postId: number | string) => void;
    onPinToggle?: (postId: number | string) => void;
}

const PostHeader = <TPost extends PostHeaderPost = PostHeaderPost>({
    post,
    isOwner = false,
    onEdit,
    onDelete,
    onReport,
    currentUsername,
    readonly = false,
    isAdmin = false,
    onPublishNow,
    onPinToggle,
}: PostHeaderProps<TPost>) => {
    const { t } = useTranslation();
    const formatDate = useDateFormatter();
    const { username: currentProfileUsername } = useParams<{ username?: string }>();

    const [showMenu, setShowMenu] = useState<boolean>(false);
    const menuRef = useRef<HTMLDivElement | null>(null);

    useOnClickOutside(menuRef, () => setShowMenu(false));

    if (!post || !post.author) return null;

    const authorIsSpace = post.author_type === 'space';
    const targetIsSpace = post.target_type === 'space';
    const targetIsUser = post.target_type === 'user';

    const author = post.author;
    const target = post.target;
    const isAvatarUpdate = post.is_avatar_update === true;

    const isEdited = Boolean(post.updated_at && post.updated_at !== post.created_at);
    const isScheduled = post.is_published === false;
    const isPinned = post.is_pinned === true;

    const isRealCreator = Boolean(currentUsername && post.creator?.username === currentUsername);
    const isAuthor = Boolean(
        currentUsername && (currentUsername === author.username || isRealCreator)
    );

    const wallOwnerUsername = target ? target.username : author.username;
    const isWallOwner = Boolean(currentUsername && currentUsername === wallOwnerUsername);

    const canEdit = Boolean(onEdit && (isAdmin || (isAuthor && !isAvatarUpdate && !readonly)));
    const canDelete = Boolean(onDelete && (isAdmin || ((isAuthor || isOwner) && !readonly)));
    const canReport = Boolean(onReport && !isAuthor && !readonly);
    const canPin = Boolean(onPinToggle && (isWallOwner || ((authorIsSpace || targetIsSpace) && isOwner)));

    const isDebug = useTetroneDebug();
    const feedDebug = (post?.feed_debug as PostFeedDebug | null | undefined) ?? null;
    const canInspectFeedDebug = Boolean(isDebug && feedDebug);

    const showActions =
        canEdit ||
        canDelete ||
        canReport ||
        Boolean(isScheduled && onPublishNow) ||
        canPin ||
        canInspectFeedDebug;

    const authorLink = `/${author.username}`;

    const isPostedOnOwnWall = target?.username === author.username;
    const isViewingTargetWall = Boolean(
        currentProfileUsername && target?.username === currentProfileUsername
    );
    const showTarget = Boolean(
        target && !isPostedOnOwnWall && !isViewingTargetWall && !isAvatarUpdate
    );

    const avatarUpdateText =
        author.gender === 2 ? t('post.updated_avatar_female') : t('post.updated_avatar_male');

    const menuItemClass =
        'w-full text-left px-[8px] py-[6px] flex items-center gap-[6px] text-text-main hover:bg-bg-page hover:text-theme-link hover:underline cursor-pointer border-none bg-transparent outline-none text-[11px] font-normal transition-none';
    const dangerItemClass =
        'w-full text-left px-[8px] py-[6px] flex items-center gap-[6px] text-theme-error hover:bg-[rgba(255,51,71,0.1)] hover:text-theme-error hover:underline cursor-pointer border-none bg-transparent outline-none text-[11px] font-normal transition-none';

    return (
        <div className="flex flex-col pt-[5px]">
            <div className="border-t border-border pt-[5px] flex items-start max-md:px-[10px] max-md:items-center">
                <Link to={authorLink} className="shrink-0 mr-[10px]">
                    <Avatar
                        entity={author}
                        type={authorIsSpace ? 'space' : 'user'}
                        className="w-[50px] h-[50px] object-cover block"
                    />
                </Link>

                <div className="flex flex-col text-[11px] flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-[5px] leading-[1.4]">
                        {authorIsSpace ? (
                            <Link
                                to={authorLink}
                                className="font-bold text-[12px] no-underline hover:underline text-theme-link"
                            >
                                {author.name}
                            </Link>
                        ) : (
                            <Link
                                to={authorLink}
                                className="no-underline hover:underline text-theme-link"
                            >
                                <UserDisplayName
                                    user={author}
                                    showUsername={false}
                                    className="text-[12px]"
                                />
                            </Link>
                        )}

                        {isAvatarUpdate && !authorIsSpace && (
                            <span className="text-text-main">{avatarUpdateText}</span>
                        )}

                        {showTarget && target && (targetIsUser || targetIsSpace) && (
                            <span className="text-text-main flex items-center gap-[5px]">
                                <span className="text-[9px] text-text-muted">▶</span>
                                {targetIsSpace ? (
                                    <Link
                                        to={`/${target.username}`}
                                        className="text-theme-link font-bold text-[12px] no-underline hover:underline"
                                    >
                                        {target.name}
                                    </Link>
                                ) : (
                                    <Link
                                        to={`/${target.username}`}
                                        className="no-underline hover:underline text-theme-link"
                                    >
                                        <UserDisplayName
                                            user={target}
                                            showUsername={false}
                                            className="text-[12px]"
                                        />
                                    </Link>
                                )}
                            </span>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-[5px] mt-[2px] text-[10px] text-text-muted">
                        <Link
                            to={`/post/${post.id}`}
                            className="text-text-muted hover:underline no-underline"
                        >
                            {formatDate(post.created_at)}
                        </Link>

                        {authorIsSpace && post.creator && (
                            <span className="flex items-center gap-[3px]">
                                <span>·</span>
                                <span>{t('post.posted_by')}</span>
                                <Link
                                    to={`/${post.creator.username}`}
                                    className="text-text-muted hover:text-theme-link hover:underline no-underline"
                                >
                                    <UserDisplayName
                                        user={post.creator}
                                        showUsername={false}
                                        className="text-[10px]"
                                    />
                                </Link>
                            </span>
                        )}

                        {isEdited && !isScheduled && (
                            <span
                                className="italic text-text-muted cursor-help"
                                title={`${t('common.edited')} ${formatDate(post.updated_at)}`}
                            >
                                ({t('common.edited')})
                            </span>
                        )}
                    </div>
                </div>

                {showActions && (
                    <div className="relative ml-auto" ref={menuRef}>
                        <button
                            type="button"
                            aria-expanded={showMenu}
                            aria-haspopup="menu"
                            className={`bg-transparent border-none text-text-muted cursor-pointer p-[6px] flex items-center justify-center outline-none transition-none ${
                                showMenu
                                    ? 'text-theme-link bg-bg-page'
                                    : 'hover:bg-bg-page hover:text-text-main'
                            }`}
                            onClick={() => setShowMenu((prev) => !prev)}
                        >
                            <DotsIcon width={16} height={16} />
                        </button>

                        {showMenu && (
                            <div
                                role="menu"
                                className="absolute right-0 top-full mt-[2px] bg-bg-box border border-border shadow-sm flex flex-col min-w-[150px] py-[2px] z-[100]"
                            >
                                {isScheduled && onPublishNow && (
                                    <button
                                        type="button"
                                        role="menuitem"
                                        className={menuItemClass}
                                        onClick={() => {
                                            onPublishNow(post.id);
                                            setShowMenu(false);
                                        }}
                                    >
                                        <RocketIcon width={14} height={14} /> {t('post.publish_now')}
                                    </button>
                                )}

                                {canPin && !isScheduled && onPinToggle && (
                                    <button
                                        type="button"
                                        role="menuitem"
                                        className={menuItemClass}
                                        onClick={() => {
                                            onPinToggle(post.id);
                                            setShowMenu(false);
                                        }}
                                    >
                                        {isPinned ? (
                                            <UnpinIcon width={14} height={14} />
                                        ) : (
                                            <PinIcon width={14} height={14} />
                                        )}
                                        {isPinned ? t('common.unpin') : t('common.pin')}
                                    </button>
                                )}

                                {canEdit && onEdit && (
                                    <button
                                        type="button"
                                        role="menuitem"
                                        className={menuItemClass}
                                        onClick={() => {
                                            onEdit(post);
                                            setShowMenu(false);
                                        }}
                                    >
                                        <EditIcon width={14} height={14} /> {t('action.edit')}
                                    </button>
                                )}

                                {canDelete && onDelete && (
                                    <button
                                        type="button"
                                        role="menuitem"
                                        className={dangerItemClass}
                                        onClick={() => {
                                            onDelete(post.id);
                                            setShowMenu(false);
                                        }}
                                    >
                                        <DeleteIcon width={14} height={14} /> {t('action.delete')}
                                    </button>
                                )}

                                {canReport && onReport && (
                                    <button
                                        type="button"
                                        role="menuitem"
                                        className={menuItemClass}
                                        onClick={() => {
                                            onReport(post.id);
                                            setShowMenu(false);
                                        }}
                                    >
                                        <ReportIcon width={14} height={14} /> {t('reports.title')}
                                    </button>
                                )}
                                {canInspectFeedDebug && feedDebug && (
                                    <button
                                        type="button"
                                        role="menuitem"
                                        className={menuItemClass}
                                        onClick={() => {
                                            openFeedDebugModal({
                                                postId: post.id,
                                                feedDebug,
                                                authorUsername: post.author?.username,
                                            });
                                            setShowMenu(false);
                                        }}
                                    >
                                        <span className="font-mono text-[9px] px-[3px] bg-theme-brand text-white font-bold">
                                            DBG
                                        </span>
                                        {t('debug.feed_open_modal')}
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default memo(
    PostHeader,
    (prev, next) =>
        prev.post?.id === next.post?.id &&
        prev.post?.is_pinned === next.post?.is_pinned &&
        prev.post?.updated_at === next.post?.updated_at &&
        prev.post?.feed_debug === next.post?.feed_debug &&
        prev.isOwner === next.isOwner &&
        prev.isAdmin === next.isAdmin &&
        prev.readonly === next.readonly &&
        prev.currentUsername === next.currentUsername
);