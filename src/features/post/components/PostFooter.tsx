import { Link } from 'react-router';
import {
    useState,
    useRef,
    useEffect,
    useMemo,
    type MouseEvent,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useDateFormatter } from '@hooks/useDateFormatter';
import { buildCommentTree } from '@components/comments/hooks/commentTree';
import StickerPicker from '@components/editor/StickerPicker';
import PostAttachmentsDebugList from '@components/debug/PostAttachmentsDebugList';
import Avatar from '@ui/Avatar';
import RichText from '@common/RichText';
import PostService from '@features/post/services/post.service';
import PostReactionsModal from '@/features/post/components/modals/PostReactionsModal';
import type { PostInteractionUser } from '@features/post/types/post';
import { LikeIcon, CommentIcon, RepostIcon } from '@ui/Icons';

export interface FooterCommentAuthor {
    id?: number | string;
    username?: string;
    first_name?: string;
    last_name?: string;
    avatar_url?: string | null;
    personalization?: {
        username_color?: string | null;
        [key: string]: unknown;
    } | null;
}

export interface FooterCommentItem {
    id: number | string;
    parent_id?: number | string | null;
    content?: Record<string, unknown> | string | null;
    created_at?: string | null;
    user?: FooterCommentAuthor | null;
}

export interface FooterCommentNode extends FooterCommentItem {
    children?: FooterCommentNode[];
}

export interface PostReactionItem {
    id: number | string;
    url?: string;
    count: number;
    me?: boolean;
}

export interface ReactionStickerPayload {
    id: number | string;
    url?: string;
}

export interface PostFooterAttachment {
    id?: number | string;
    type?: string;
    url?: string;
    file_url?: string;
    original_name?: string;
    file_name?: string;
    [key: string]: unknown;
}

export interface PostFooterProps {
    postId: number | string;
    attachments?: PostFooterAttachment[];
    isLiked?: boolean;
    likesCount?: number;
    commentsCount?: number;
    repostsCount?: number;
    viewsCount?: number;
    recentComments?: unknown[];
    onToggleReaction?: (
        reactionOrId: number | string | ReactionStickerPayload,
        event?: MouseEvent<HTMLButtonElement>
    ) => void;
    reactions?: PostReactionItem[];
    onLike?: () => void;
    onRepost?: () => void;
    onShareToChat?: () => void;
    isReposting?: boolean;
    className?: string;
    readonly?: boolean;
    isGuest?: boolean;
}

interface PreviewCommentNodeProps {
    comment: FooterCommentNode;
    formatDate: (date: string | Date | null | undefined) => string;
    depth?: number;
}

const EyeIcon = () => (
    <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="block shrink-0"
    >
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
    </svg>
);

function formatViewsCount(count: number): string {
    const safe = Math.max(0, Math.floor(count));
    if (safe >= 1_000_000) return `${(safe / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
    if (safe >= 10_000) return `${Math.floor(safe / 1_000)}K`;
    if (safe >= 1_000) return `${(safe / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
    return String(safe);
}

function PreviewCommentNode({ comment, formatDate, depth = 1 }: PreviewCommentNodeProps) {
    const hasChildren = Boolean(comment.children && comment.children.length > 0);
    const avatarSizeClass = depth === 1 ? 'w-[28px] h-[28px]' : 'w-[24px] h-[24px]';
    const usernameColor = comment.user?.personalization?.username_color;
    const username = comment.user?.username;

    return (
        <div className={`comment-thread depth-${depth}`}>
            <div className={`comment-item ${hasChildren ? 'has-children' : ''}`}>
                <div className="flex-shrink-0 mr-[6px]">
                    {username ? (
                        <Link to={`/${username}`}>
                            <Avatar
                                user={comment.user}
                                className={`${avatarSizeClass} border border-border object-cover rounded-none block`}
                            />
                        </Link>
                    ) : (
                        <Avatar
                            user={comment.user}
                            className={`${avatarSizeClass} border border-border object-cover rounded-none block`}
                        />
                    )}
                </div>

                <div className="flex-1 min-w-0 flex flex-col">
                    <div className="flex items-center gap-[6px] mb-[1px] min-h-[14px]">
                        {username ? (
                            <Link
                                to={`/${username}`}
                                className="text-theme-link font-bold text-[11px] leading-[1.2] no-underline hover:underline"
                                style={usernameColor ? { color: usernameColor } : undefined}
                            >
                                {comment.user?.first_name} {comment.user?.last_name}
                            </Link>
                        ) : (
                            <span
                                className="text-theme-link font-bold text-[11px] leading-[1.2]"
                                style={usernameColor ? { color: usernameColor } : undefined}
                            >
                                {comment.user?.first_name} {comment.user?.last_name}
                            </span>
                        )}
                        <span className="text-[10px] leading-[1.2] text-text-muted">
                            {formatDate(comment.created_at)}
                        </span>
                    </div>

                    <div className="text-[11px] leading-[1.25] text-text-main">
                        <RichText text={comment.content} className="comment-text" />
                    </div>
                </div>
            </div>

            {hasChildren && comment.children && (
                <div className="comment-children">
                    {comment.children.map((child) => (
                        <PreviewCommentNode
                            key={child.id}
                            comment={child}
                            formatDate={formatDate}
                            depth={depth < 3 ? depth + 1 : 3}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

export default function PostFooter({
    postId,
    attachments = [],
    isLiked = false,
    likesCount = 0,
    commentsCount = 0,
    repostsCount = 0,
    viewsCount = 0,
    recentComments = [],
    onToggleReaction,
    reactions = [],
    onLike,
    onRepost,
    onShareToChat,
    isReposting = false,
    className,
    readonly = false,
    isGuest = false,
}: PostFooterProps) {
    const { t } = useTranslation();
    const formatDate = useDateFormatter();
    const previewTree = useMemo<FooterCommentNode[]>(
        () =>
            Array.isArray(recentComments) && recentComments.length > 0
                ? (buildCommentTree(recentComments as FooterCommentItem[]) as FooterCommentNode[])
                : [],
        [recentComments]
    );
    const [showRepostMenu, setShowRepostMenu] = useState<boolean>(false);
    const repostMenuRef = useRef<HTMLDivElement | null>(null);

    const canViewLists = !isGuest;

    const [contextPickerPos, setContextPickerPos] = useState<{ x: number; y: number } | null>(null);

    const [showLikesPreview, setShowLikesPreview] = useState(false);
    const [likesPreviewUsers, setLikesPreviewUsers] = useState<PostInteractionUser[]>([]);
    const [likesPreviewLoading, setLikesPreviewLoading] = useState(false);
    const likesCacheRef = useRef<{ ts: number; users: PostInteractionUser[] } | null>(null);
    const likesHoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const likesLeaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const [hoveredStickerId, setHoveredStickerId] = useState<number | string | null>(null);
    const [reactorsPreviewMap, setReactorsPreviewMap] = useState<Record<string, PostInteractionUser[]>>({});
    const [reactorsPreviewLoading, setReactorsPreviewLoading] = useState(false);
    const reactorsCacheRef = useRef<{ ts: number; map: Record<string, PostInteractionUser[]> } | null>(null);
    const reactionHoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const reactionLeaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const [modalState, setModalState] = useState<{
        isOpen: boolean;
        mode: 'likes' | 'reactions';
        stickerId?: number | string | null;
    }>({ isOpen: false, mode: 'likes', stickerId: null });

    useEffect(() => {
        return () => {
            if (likesHoverTimer.current) clearTimeout(likesHoverTimer.current);
            if (likesLeaveTimer.current) clearTimeout(likesLeaveTimer.current);
            if (reactionHoverTimer.current) clearTimeout(reactionHoverTimer.current);
            if (reactionLeaveTimer.current) clearTimeout(reactionLeaveTimer.current);
        };
    }, []);

    useEffect(() => {
        if (!contextPickerPos) return;
        const close = () => setContextPickerPos(null);
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') close();
        };
        document.addEventListener('mousedown', close);
        window.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', close);
            window.removeEventListener('keydown', onKey);
        };
    }, [contextPickerPos]);

    useEffect(() => {
        likesCacheRef.current = null;
    }, [likesCount, isLiked]);

    useEffect(() => {
        reactorsCacheRef.current = null;
    }, [reactions]);

    useEffect(() => {
        const handleClickOutside = (e: globalThis.MouseEvent) => {
            if (
                repostMenuRef.current &&
                e.target instanceof Node &&
                !repostMenuRef.current.contains(e.target)
            ) {
                setShowRepostMenu(false);
            }
        };
        if (showRepostMenu) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [showRepostMenu]);

    const handleOpenReactionContextMenu = (e: MouseEvent<HTMLElement>) => {
        if (readonly || isGuest) return;
        e.preventDefault();
        e.stopPropagation();
        setShowLikesPreview(false);
        setHoveredStickerId(null);

        const pickerW = 244;
        const pickerH = 254;
        const x = Math.min(e.clientX, window.innerWidth - pickerW - 8);
        const y = Math.min(e.clientY, window.innerHeight - pickerH - 8);
        setContextPickerPos({ x: Math.max(8, x), y: Math.max(8, y) });
    };

    const handleLikeMouseEnter = () => {
        if (!canViewLists) return;
        if (likesLeaveTimer.current) clearTimeout(likesLeaveTimer.current);
        if (likesCount <= 0) return;

        likesHoverTimer.current = setTimeout(() => {
            setShowLikesPreview(true);
            const cached = likesCacheRef.current;
            if (cached && Date.now() - cached.ts < 15000) {
                setLikesPreviewUsers(cached.users);
                return;
            }
            setLikesPreviewLoading(true);
            PostService.getPostLikers(postId, 1, 6)
                .then((res) => {
                    const users = res?.users || [];
                    likesCacheRef.current = { ts: Date.now(), users };
                    setLikesPreviewUsers(users);
                })
                .finally(() => setLikesPreviewLoading(false));
        }, 250);
    };

    const handleLikeMouseLeave = () => {
        if (likesHoverTimer.current) clearTimeout(likesHoverTimer.current);
        likesLeaveTimer.current = setTimeout(() => setShowLikesPreview(false), 220);
    };

    const handleReactionMouseEnter = (stickerId: number | string) => {
        if (!canViewLists) return;
        if (reactionLeaveTimer.current) clearTimeout(reactionLeaveTimer.current);
        reactionHoverTimer.current = setTimeout(() => {
            setHoveredStickerId(stickerId);
            const cached = reactorsCacheRef.current;
            if (cached && Date.now() - cached.ts < 15000) {
                setReactorsPreviewMap(cached.map);
                return;
            }
            setReactorsPreviewLoading(true);
            PostService.getPostReactors(postId)
                .then((res) => {
                    const raw = res?.reactors || {};
                    const normalized: Record<string, PostInteractionUser[]> = {};
                    Object.keys(raw).forEach((k) => {
                        normalized[String(k)] = raw[k];
                    });
                    reactorsCacheRef.current = { ts: Date.now(), map: normalized };
                    setReactorsPreviewMap(normalized);
                })
                .finally(() => setReactorsPreviewLoading(false));
        }, 250);
    };

    const handleReactionMouseLeave = () => {
        if (reactionHoverTimer.current) clearTimeout(reactionHoverTimer.current);
        reactionLeaveTimer.current = setTimeout(() => setHoveredStickerId(null), 220);
    };

    const actionBtnClass = `flex items-center gap-[6px] bg-transparent border-none p-0 text-[11px] font-bold no-underline transition-opacity outline-none ${
        readonly
            ? 'opacity-70 cursor-default text-theme-link'
            : 'text-theme-link cursor-pointer hover:underline hover:opacity-85'
    }`;
    const dropItemClass =
        'bg-transparent border-none py-[6px] px-[12px] flex items-center gap-[6px] text-left cursor-pointer transition-colors whitespace-nowrap text-[11px] w-full outline-none text-text-main hover:bg-bg-page hover:text-theme-link';

    return (
        <div
            onContextMenu={handleOpenReactionContextMenu}
            className={`flex flex-col pb-[10px] px-[15px] pl-[60px] mt-0 max-md:px-[10px] ${
                className || ''
            }`}
        >
            {reactions && reactions.length > 0 && (
                <div
                    id={`post-reactions-${postId}`}
                    className="flex flex-wrap items-center gap-[4px] pt-[10px] m-0 p-0"
                >
                    {reactions.map((r) => {
                        const isHovered = canViewLists && String(hoveredStickerId) === String(r.id);
                        const previewUsers = (reactorsPreviewMap[String(r.id)] || []).slice(0, 6);

                        return (
                            <div
                                key={r.id}
                                className="relative inline-flex"
                                onMouseEnter={() => handleReactionMouseEnter(r.id)}
                                onMouseLeave={handleReactionMouseLeave}
                            >
                                <button
                                    type="button"
                                    data-sticker-id={r.id}
                                    className={`inline-flex items-center gap-[4px] px-[8px] h-[23px] border text-[11px] font-bold transition-colors outline-none select-none ${
                                        r.me
                                            ? 'bg-[var(--theme-btn-primary-bg)] border-[var(--theme-btn-primary-border)] text-[var(--theme-btn-primary-text)] hover:bg-[var(--theme-btn-primary-hover-bg)]'
                                            : 'bg-[var(--theme-btn-secondary-bg)] border-[var(--theme-btn-secondary-border)] text-[var(--theme-btn-secondary-text)] hover:bg-[var(--theme-btn-secondary-hover-bg)]'
                                    } ${readonly ? 'cursor-default' : 'cursor-pointer'}`}
                                    onClick={(e) => {
                                        if (!readonly) {
                                            onToggleReaction?.(r.id, e);
                                        }
                                    }}
                                    disabled={readonly}
                                >
                                    <img src={r.url} alt="" className="w-[14px] h-[14px] object-contain" />
                                    <span>{r.count}</span>
                                </button>

                                {isHovered && (
                                    <div
                                        onClick={(e) => e.stopPropagation()}
                                        className="absolute bottom-full left-0 mb-[6px] w-[210px] bg-bg-box border border-border shadow-[0_4px_15px_rgba(0,0,0,0.25)] z-[500] font-tahoma text-[11px]"
                                    >
                                        <div className="flex items-center gap-[6px] px-[8px] py-[5px] bg-bg-page border-b border-border font-bold">
                                            <img src={r.url} alt="" className="w-[16px] h-[16px] object-contain" />
                                            <span>{r.count}</span>
                                        </div>

                                        <div className="p-[6px] flex flex-col gap-[4px]">
                                            {reactorsPreviewLoading && previewUsers.length === 0 ? (
                                                <span className="text-text-muted italic">{t('common.loading')}</span>
                                            ) : (
                                                previewUsers.map((u) => (
                                                    <Link
                                                        key={u.username}
                                                        to={`/${u.username}`}
                                                        className="flex items-center gap-[6px] no-underline text-text-main hover:text-theme-link truncate"
                                                    >
                                                        <Avatar
                                                            user={u}
                                                            className="w-[18px] h-[18px] border border-border object-cover shrink-0"
                                                        />
                                                        <span className="truncate font-bold">
                                                            {u.first_name || u.username} {u.last_name || ''}
                                                        </span>
                                                    </Link>
                                                ))
                                            )}
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => {
                                                setHoveredStickerId(null);
                                                setModalState({
                                                    isOpen: true,
                                                    mode: 'reactions',
                                                    stickerId: r.id,
                                                });
                                            }}
                                            className="w-full py-[5px] px-[8px] bg-bg-page border-t border-border text-theme-link font-bold text-[10px] text-center cursor-pointer hover:underline border-x-0 border-b-0"
                                        >
                                            {t('post.see_more')}
                                        </button>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            <div className="flex gap-[15px] items-center pt-[10px] flex-wrap relative w-full">
                <div
                    className="relative flex items-center"
                    onMouseEnter={handleLikeMouseEnter}
                    onMouseLeave={handleLikeMouseLeave}
                >
                    <button
                        type="button"
                        className={`${actionBtnClass} ${isLiked ? '!text-theme-error' : ''}`}
                        onClick={readonly ? undefined : onLike}
                        disabled={readonly}
                    >
                        <LikeIcon
                            width={16}
                            height={16}
                            className={`block ${isLiked ? 'fill-current' : ''}`}
                        />
                        {likesCount}
                    </button>

                    {canViewLists && showLikesPreview && likesCount > 0 && (
                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute bottom-full left-0 mb-[6px] w-[210px] bg-bg-box border border-border shadow-[0_4px_15px_rgba(0,0,0,0.25)] z-[500] font-tahoma text-[11px]"
                        >
                            <div className="px-[8px] py-[4px] bg-bg-page border-b border-border font-bold text-text-muted text-[10px]">
                                {t('post.liked_by_title')} ({likesCount})
                            </div>

                            <div className="p-[6px] flex flex-col gap-[4px]">
                                {likesPreviewLoading && likesPreviewUsers.length === 0 ? (
                                    <span className="text-text-muted italic">{t('common.loading')}</span>
                                ) : (
                                    likesPreviewUsers.slice(0, 6).map((u) => (
                                        <Link
                                            key={u.username}
                                            to={`/${u.username}`}
                                            className="flex items-center gap-[6px] no-underline text-text-main hover:text-theme-link truncate"
                                        >
                                            <Avatar
                                                user={u}
                                                className="w-[18px] h-[18px] border border-border object-cover shrink-0"
                                            />
                                            <span className="truncate font-bold">
                                                {u.first_name || u.username} {u.last_name || ''}
                                            </span>
                                        </Link>
                                    ))
                                )}
                            </div>

                            <button
                                type="button"
                                onClick={() => {
                                    setShowLikesPreview(false);
                                    setModalState({ isOpen: true, mode: 'likes', stickerId: null });
                                }}
                                className="w-full py-[5px] px-[8px] bg-bg-page border-t border-border text-theme-link font-bold text-[10px] text-center cursor-pointer hover:underline border-x-0 border-b-0"
                            >
                                {t('post.see_more')}
                            </button>
                        </div>
                    )}
                </div>

                {readonly ? (
                    <button type="button" className={actionBtnClass} disabled>
                        <CommentIcon width={16} height={16} className="block" />
                        {commentsCount}
                    </button>
                ) : (
                    <Link to={`/post/${postId}`} className={actionBtnClass}>
                        <CommentIcon width={16} height={16} className="block" />
                        {commentsCount}
                    </Link>
                )}

                {(onRepost || onShareToChat || readonly) && (
                    <div className="relative flex items-center" ref={repostMenuRef}>
                        <button
                            type="button"
                            className={actionBtnClass}
                            onClick={() => {
                                if (readonly) return;
                                if (onShareToChat) {
                                    setShowRepostMenu((prev) => !prev);
                                } else if (onRepost) {
                                    onRepost();
                                }
                            }}
                            disabled={isReposting || readonly}
                        >
                            <RepostIcon width={16} height={16} className="block" />
                            {repostsCount}
                        </button>

                        {showRepostMenu && !readonly && (
                            <div className="absolute bottom-full left-0 mb-[6px] bg-bg-box border border-border shadow-[0_4px_15px_rgba(0,0,0,0.2)] flex flex-col min-w-[160px] py-[4px] z-[100]">
                                {onRepost && (
                                    <button
                                        type="button"
                                        className={dropItemClass}
                                        onClick={() => {
                                            setShowRepostMenu(false);
                                            onRepost();
                                        }}
                                    >
                                        {t('post.repost_to_wall')}
                                    </button>
                                )}
                                {onShareToChat && (
                                    <button
                                        type="button"
                                        className={dropItemClass}
                                        onClick={() => {
                                            setShowRepostMenu(false);
                                            onShareToChat();
                                        }}
                                    >
                                        {t('chat.share.to_message')}
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                )}

                <div
                    className="ml-auto flex items-center gap-[4px] text-[11px] text-text-muted select-none"
                    title={String(viewsCount)}
                >
                    <EyeIcon />
                    <span>{formatViewsCount(viewsCount)}</span>
                </div>
            </div>

            {!readonly && previewTree.length > 0 && (
                <div className="comment-preview flex flex-col pt-[4px] mt-[6px] border-t border-border">
                    {previewTree.map((commentNode) => (
                        <PreviewCommentNode
                            key={commentNode.id}
                            comment={commentNode}
                            formatDate={formatDate}
                            depth={1}
                        />
                    ))}
                </div>
            )}

            <PostAttachmentsDebugList attachments={attachments} />

            {canViewLists && contextPickerPos && !readonly && (
                <div
                    onMouseDown={(e) => e.stopPropagation()}
                    style={{ left: contextPickerPos.x, top: contextPickerPos.y }}
                    className="fixed z-[9999]"
                >
                    <StickerPicker
                        compact={true}
                        onSelect={(sticker: ReactionStickerPayload) => {
                            setContextPickerPos(null);
                            onToggleReaction?.(sticker);
                        }}
                    />
                </div>
            )}

            {canViewLists && (
                <PostReactionsModal
                    isOpen={modalState.isOpen}
                    onClose={() => setModalState((prev) => ({ ...prev, isOpen: false }))}
                    postId={postId}
                    mode={modalState.mode}
                    totalLikes={likesCount}
                    reactions={reactions}
                    initialStickerId={modalState.stickerId}
                />
            )}
        </div>
    );
}