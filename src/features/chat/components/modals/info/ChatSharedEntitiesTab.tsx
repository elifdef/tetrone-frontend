import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import Avatar from '@ui/Avatar';
import RichText from '@common/RichText';
import { useDateFormatter } from '@hooks/useDateFormatter';
import { parseRichText } from '../../utils/messageParser';
import {
    isSafeUrl,
    SHARED_ENTITY_TYPES,
    type ExtractedSharedEntity,
} from '../../utils/chatMediaExtractor';
import type { SharedEntityType } from '@/types/chat';
import type { TipTapDoc, UserData } from '@/types/user';

type FilterValue = 'all' | SharedEntityType;

export interface ChatSharedEntitiesTabProps {
    items?: ExtractedSharedEntity[];
    onJumpToMessage: (messageId: string) => void;
    onClose?: () => void;
    onOpenSpace?: (username: string) => void;
    onOpenStickerPack?: (shortName: string) => void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isTipTapDoc(value: unknown): value is TipTapDoc {
    return isRecord(value) && value.type === 'doc';
}

function isUserData(value: unknown): value is UserData {
    return isRecord(value) && typeof value.username === 'string';
}

interface SafePostSummary {
    id: string | number | null;
    title: string | null;
    content: TipTapDoc | string | null;
    author: UserData | null;
}

function extractPostSummary(rawPost: unknown): SafePostSummary {
    if (!isRecord(rawPost)) {
        return { id: null, title: null, content: null, author: null };
    }
    const id =
        typeof rawPost.id === 'string' || typeof rawPost.id === 'number'
            ? rawPost.id
            : null;
    const title =
        typeof rawPost.title === 'string' && rawPost.title.trim()
            ? rawPost.title.trim()
            : null;
    const content = isTipTapDoc(rawPost.content)
        ? rawPost.content
        : typeof rawPost.content === 'string'
          ? rawPost.content
          : null;
    const author = isUserData(rawPost.user) ? rawPost.user : null;

    return { id, title, content, author };
}

const StickerSvg = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h9l7-7V5a2 2 0 0 0-2-2z" />
        <polyline points="14 21 14 14 21 14" />
    </svg>
);

const PostSvg = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="3" y="4" width="18" height="16" />
        <line x1="7" y1="9" x2="17" y2="9" />
        <line x1="7" y1="13" x2="17" y2="13" />
        <line x1="7" y1="17" x2="12" y2="17" />
    </svg>
);

const CommentSvg = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
);

const ArrowJumpSvg = () => (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <line x1="5" y1="12" x2="19" y2="12" />
        <polyline points="12 5 19 12 12 19" />
    </svg>
);

export default function ChatSharedEntitiesTab({
    items = [],
    onJumpToMessage,
    onClose,
    onOpenSpace,
    onOpenStickerPack,
}: ChatSharedEntitiesTabProps) {
    const { t } = useTranslation();
    const formatDate = useDateFormatter();
    const [selectedFilter, setSelectedFilter] = useState<FilterValue>('all');

    const counts = useMemo(() => {
        const map: Record<SharedEntityType, number> = {
            post: 0,
            comment: 0,
            user: 0,
            space: 0,
            sticker_pack: 0,
            chat: 0,
        };
        items.forEach((item) => {
            map[item.entityType] += 1;
        });
        return map;
    }, [items]);

    const effectiveFilter: FilterValue =
        selectedFilter !== 'all' && counts[selectedFilter] === 0
            ? 'all'
            : selectedFilter;

    const filteredItems = useMemo(() => {
        if (effectiveFilter === 'all') return items;
        return items.filter((item) => item.entityType === effectiveFilter);
    }, [items, effectiveFilter]);

    const getTypeLabel = (type: SharedEntityType): string => {
        switch (type) {
            case 'post':
                return t('chat.shared_tab.type_post');
            case 'comment':
                return t('chat.shared_tab.type_comment');
            case 'user':
                return t('chat.shared_tab.type_user');
            case 'space':
                return t('chat.shared_tab.type_space');
            case 'sticker_pack':
                return t('chat.shared_tab.type_sticker_pack');
            case 'chat':
                return t('chat.shared_tab.type_chat');
        }
    };

    const getDeletedKey = (type: SharedEntityType): string => {
        switch (type) {
            case 'comment':
                return 'chat.share.deleted_comment';
            case 'user':
                return 'chat.deleted_user';
            case 'space':
                return 'chat.share.deleted_space';
            case 'sticker_pack':
                return 'chat.share.deleted_sticker_pack';
            case 'chat':
                return 'chat.share.deleted_chat';
            case 'post':
                return 'post.original_deleted';
        }
    };

    if (items.length === 0) {
        return (
            <div className="border border-border bg-bg-page p-[22px] text-center text-[11px] text-text-muted">
                {t('chat.shared_tab.empty')}
            </div>
        );
    }

    const availableTypes = SHARED_ENTITY_TYPES.filter((type) => counts[type] > 0);

    return (
        <div className="flex flex-col gap-[8px]">
            <div className="flex flex-wrap items-center gap-[4px] bg-bg-page border border-border p-[5px_8px]">
                <button
                    type="button"
                    onClick={() => setSelectedFilter('all')}
                    className={`px-[7px] py-[2px] text-[10px] border cursor-pointer transition-colors ${
                        effectiveFilter === 'all'
                            ? 'bg-theme-brand text-white border-theme-brand font-bold'
                            : 'bg-bg-box text-theme-link border-border hover:bg-nav-hover'
                    }`}
                >
                    {t('chat.shared_tab.filter_all')} ({items.length})
                </button>

                {availableTypes.map((type) => (
                    <button
                        key={type}
                        type="button"
                        onClick={() => setSelectedFilter(type)}
                        className={`px-[7px] py-[2px] text-[10px] border cursor-pointer transition-colors ${
                            effectiveFilter === type
                                ? 'bg-theme-brand text-white border-theme-brand font-bold'
                                : 'bg-bg-box text-theme-link border-border hover:bg-nav-hover'
                        }`}
                    >
                        {getTypeLabel(type)} ({counts[type]})
                    </button>
                ))}
            </div>

            <div className="border border-border bg-bg-box max-h-[300px] overflow-y-auto divide-y divide-border">
                {filteredItems.map((entry) => {
                    const { shareable } = entry;
                    const typeLabel = getTypeLabel(entry.entityType);

                    const renderBody = () => {
                        if (shareable.is_deleted) {
                            return (
                                <div className="flex items-center gap-[8px] min-w-0">
                                    <span className="w-[34px] h-[34px] border border-dashed border-border bg-bg-page flex items-center justify-center text-text-muted shrink-0">
                                        {entry.entityType === 'comment' ? (
                                            <CommentSvg />
                                        ) : entry.entityType === 'sticker_pack' ? (
                                            <StickerSvg />
                                        ) : entry.entityType === 'space' ? (
                                            <Avatar
                                                type="space"
                                                entity={null}
                                                alt=""
                                                className="w-full h-full object-cover opacity-60 block"
                                            />
                                        ) : entry.entityType === 'chat' ? (
                                            <Avatar
                                                type="conversation"
                                                entity={null}
                                                alt=""
                                                className="w-full h-full object-cover opacity-60 block"
                                            />
                                        ) : (
                                            <PostSvg />
                                        )}
                                    </span>
                                    <div className="min-w-0 flex flex-col">
                                        <span className="text-[10px] text-text-muted font-bold uppercase">
                                            {typeLabel}
                                        </span>
                                        <span className="text-[11px] text-text-muted italic truncate">
                                            {t(getDeletedKey(entry.entityType))}
                                        </span>
                                    </div>
                                </div>
                            );
                        }

                        if (entry.entityType === 'post') {
                            const postSummary = extractPostSummary(shareable.post);
                            const postAuthorName = postSummary.author
                                ? `${postSummary.author.first_name || ''} ${postSummary.author.last_name || ''}`.trim() ||
                                  postSummary.author.username
                                : null;

                            return (
                                <div className="flex items-start gap-[8px] min-w-0">
                                    <span className="w-[34px] h-[34px] p-[2px] border border-border bg-bg-page flex items-center justify-center text-theme-link shrink-0">
                                        {postSummary.author ? (
                                            <Avatar
                                                user={postSummary.author}
                                                className="w-full h-full object-cover block"
                                            />
                                        ) : (
                                            <PostSvg />
                                        )}
                                    </span>
                                    <div className="min-w-0 flex-1 flex flex-col gap-[2px]">
                                        <div className="flex items-center gap-[6px] flex-wrap">
                                            <span className="text-[10px] font-bold text-section-text bg-section-bg border border-border px-[4px] py-[0px]">
                                                {typeLabel}
                                            </span>
                                            {postSummary.id !== null && (
                                                <Link
                                                    to={`/post/${postSummary.id}`}
                                                    onClick={() => onClose?.()}
                                                    className="text-[11px] font-bold text-theme-link hover:underline truncate"
                                                >
                                                    {postSummary.title ||
                                                        postAuthorName ||
                                                        t('chat.badges.open_post')}
                                                </Link>
                                            )}
                                        </div>
                                        {postSummary.content && (
                                            <div className="text-[11px] text-text-main line-clamp-2">
                                                <RichText
                                                    text={parseRichText(postSummary.content)}
                                                    className="post-text [&_p]:inline [&_p]:m-0"
                                                    limit={140}
                                                />
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        }

                        if (entry.entityType === 'comment' && shareable.comment) {
                            const comment = shareable.comment;
                            const hasPostId =
                                comment.post_id !== undefined &&
                                comment.post_id !== null &&
                                comment.post_id !== '';
                            const commentLink = hasPostId
                                ? comment.id !== undefined && comment.id !== null && comment.id !== ''
                                    ? `/post/${comment.post_id}?comment=${comment.id}`
                                    : `/post/${comment.post_id}`
                                : null;
                            const authorName = comment.user
                                ? `${comment.user.first_name || ''} ${comment.user.last_name || ''}`.trim() ||
                                  comment.user.username
                                : '';

                            return (
                                <div className="flex items-start gap-[8px] min-w-0">
                                    <span className="w-[34px] h-[34px] p-[2px] border border-border bg-bg-page flex items-center justify-center text-theme-link shrink-0">
                                        {comment.user ? (
                                            <Avatar
                                                user={comment.user}
                                                className="w-full h-full object-cover block"
                                            />
                                        ) : (
                                            <CommentSvg />
                                        )}
                                    </span>
                                    <div className="min-w-0 flex-1 flex flex-col gap-[2px]">
                                        <div className="flex items-center gap-[6px] flex-wrap">
                                            <span className="text-[10px] font-bold text-section-text bg-section-bg border border-border px-[4px] py-[0px]">
                                                {typeLabel}
                                            </span>
                                            {commentLink ? (
                                                <Link
                                                    to={commentLink}
                                                    onClick={() => onClose?.()}
                                                    className="text-[11px] font-bold text-theme-link hover:underline truncate"
                                                >
                                                    {authorName || t('chat.badges.go_to_comment')}
                                                </Link>
                                            ) : (
                                                authorName && (
                                                    <span className="text-[11px] font-bold text-text-main truncate">
                                                        {authorName}
                                                    </span>
                                                )
                                            )}
                                        </div>
                                        {comment.content && (
                                            <div className="text-[11px] text-text-main line-clamp-2">
                                                <RichText
                                                    text={parseRichText(comment.content)}
                                                    className="comment-text [&_p]:inline [&_p]:m-0"
                                                    limit={140}
                                                />
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        }

                        if (entry.entityType === 'user' && shareable.user) {
                            const targetUser = shareable.user;
                            const isHidden = Boolean(targetUser.is_deleted || targetUser.is_banned);
                            const fullName = isHidden
                                ? t('chat.deleted_user')
                                : `${targetUser.first_name || ''} ${targetUser.last_name || ''}`.trim() ||
                                  targetUser.username;

                            return (
                                <div className="flex items-center gap-[8px] min-w-0">
                                    <span className="w-[34px] h-[34px] p-[2px] border border-border bg-bg-page shrink-0 block">
                                        <Avatar
                                            user={targetUser}
                                            className="w-full h-full object-cover block"
                                        />
                                    </span>
                                    <div className="min-w-0 flex-1 flex flex-col gap-[2px]">
                                        <div className="flex items-center gap-[6px] flex-wrap">
                                            <span className="text-[10px] font-bold text-section-text bg-section-bg border border-border px-[4px] py-[0px]">
                                                {typeLabel}
                                            </span>
                                            {!isHidden && targetUser.username ? (
                                                <Link
                                                    to={`/${targetUser.username}`}
                                                    onClick={() => onClose?.()}
                                                    className="text-[11px] font-bold text-theme-link hover:underline truncate"
                                                >
                                                    {fullName}
                                                </Link>
                                            ) : (
                                                <span className="text-[11px] font-bold text-text-muted truncate">
                                                    {fullName}
                                                </span>
                                            )}
                                        </div>
                                        {!isHidden && targetUser.username && (
                                            <span className="text-[10px] text-text-muted truncate">
                                                @{targetUser.username}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            );
                        }

                        if (entry.entityType === 'space' && shareable.space) {
                            const space = shareable.space;
                            const safeAvatar = isSafeUrl(space.avatar) ? space.avatar : null;
                            const privacyLabel =
                                space.privacy_type === 'private'
                                    ? t('chat.shared_tab.privacy_private')
                                    : space.privacy_type === 'closed'
                                      ? t('chat.shared_tab.privacy_closed')
                                      : t('chat.shared_tab.privacy_public');

                            return (
                                <div className="flex items-center gap-[8px] min-w-0">
                                    <span className="w-[34px] h-[34px] p-[2px] border border-border bg-bg-page flex items-center justify-center text-text-muted shrink-0 overflow-hidden">
                                        <Avatar
                                            type="space"
                                            entity={{
                                                avatar: safeAvatar,
                                                name: space.name,
                                                username: space.username,
                                            }}
                                            alt={space.name}
                                            className="w-full h-full object-cover block"
                                        />
                                    </span>
                                    <div className="min-w-0 flex-1 flex flex-col gap-[2px]">
                                        <div className="flex items-center gap-[6px] flex-wrap">
                                            <span className="text-[10px] font-bold text-section-text bg-section-bg border border-border px-[4px] py-[0px]">
                                                {typeLabel}
                                            </span>
                                            {onOpenSpace && space.username ? (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        onClose?.();
                                                        onOpenSpace(space.username);
                                                    }}
                                                    className="bg-transparent border-none p-0 text-[11px] font-bold text-theme-link hover:underline cursor-pointer truncate"
                                                >
                                                    {space.name}
                                                </button>
                                            ) : (
                                                <span className="text-[11px] font-bold text-text-main truncate">
                                                    {space.name}
                                                </span>
                                            )}
                                        </div>
                                        <span className="text-[10px] text-text-muted truncate">
                                            {privacyLabel} ·{' '}
                                            {t('chat.shared_tab.members_count', {
                                                count: space.members_count,
                                            })}
                                        </span>
                                    </div>
                                </div>
                            );
                        }

                        if (entry.entityType === 'sticker_pack' && shareable.sticker_pack) {
                            const pack = shareable.sticker_pack;
                            const safeCover = isSafeUrl(pack.cover_url) ? pack.cover_url : null;

                            return (
                                <div className="flex items-center gap-[8px] min-w-0">
                                    <span className="w-[34px] h-[34px] p-[2px] border border-border bg-bg-page flex items-center justify-center text-theme-link shrink-0 overflow-hidden">
                                        {safeCover ? (
                                            <img
                                                src={safeCover}
                                                alt={pack.title}
                                                className="w-full h-full object-contain block"
                                            />
                                        ) : (
                                            <StickerSvg />
                                        )}
                                    </span>
                                    <div className="min-w-0 flex-1 flex flex-col gap-[2px]">
                                        <div className="flex items-center gap-[6px] flex-wrap">
                                            <span className="text-[10px] font-bold text-section-text bg-section-bg border border-border px-[4px] py-[0px]">
                                                {typeLabel}
                                            </span>
                                            {onOpenStickerPack && pack.short_name ? (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        onClose?.();
                                                        onOpenStickerPack(pack.short_name);
                                                    }}
                                                    className="bg-transparent border-none p-0 text-[11px] font-bold text-theme-link hover:underline cursor-pointer truncate"
                                                >
                                                    {pack.title}
                                                </button>
                                            ) : (
                                                <span className="text-[11px] font-bold text-text-main truncate">
                                                    {pack.title}
                                                </span>
                                            )}
                                        </div>
                                        <span className="text-[10px] text-text-muted truncate">
                                            @{pack.author} ·{' '}
                                            {t('chat.shared_tab.stickers_count', {
                                                count: pack.stickers_count,
                                            })}
                                        </span>
                                    </div>
                                </div>
                            );
                        }

                        if (entry.entityType === 'chat' && shareable.chat) {
                            const sharedChat = shareable.chat;
                            const safeChatAvatar = isSafeUrl(sharedChat.avatar)
                                ? sharedChat.avatar
                                : null;

                            return (
                                <div className="flex items-center gap-[8px] min-w-0">
                                    <span className="w-[34px] h-[34px] p-[2px] border border-border bg-bg-page flex items-center justify-center text-text-muted shrink-0 overflow-hidden">
                                        <Avatar
                                            type="conversation"
                                            entity={{ avatar: safeChatAvatar }}
                                            alt=""
                                            className="w-full h-full object-cover block"
                                        />
                                    </span>
                                    <div className="min-w-0 flex-1 flex flex-col gap-[2px]">
                                        <div className="flex items-center gap-[6px] flex-wrap">
                                            <span className="text-[10px] font-bold text-section-text bg-section-bg border border-border px-[4px] py-[0px]">
                                                {typeLabel}
                                            </span>
                                            <span className="text-[11px] font-bold text-text-main truncate">
                                                <RichText
                                                    text={parseRichText(sharedChat.title)}
                                                    className="post-text [&_p]:inline [&_p]:m-0"
                                                    limit={100000}
                                                />
                                            </span>
                                        </div>
                                        <span className="text-[10px] text-text-muted truncate">
                                            {t('chat.shared_tab.members_count', {
                                                count: sharedChat.participants_count,
                                            })}
                                        </span>
                                    </div>
                                </div>
                            );
                        }

                        return null;
                    };

                    const body = renderBody();
                    if (!body) return null;

                    return (
                        <div
                            key={entry.key}
                            className="odd:bg-bg-box even:bg-bg-page hover:bg-nav-hover px-[10px] py-[8px] flex items-center justify-between gap-[10px] transition-colors"
                        >
                            <div className="min-w-0 flex-1">{body}</div>

                            <div className="flex items-center gap-[8px] shrink-0">
                                <span className="text-[10px] text-text-muted whitespace-nowrap">
                                    {formatDate(entry.createdAt)}
                                </span>
                                <button
                                    type="button"
                                    title={t('chat.info_modal.jump_to_message')}
                                    aria-label={t('chat.info_modal.jump_to_message')}
                                    onClick={() => onJumpToMessage(entry.messageId)}
                                    className="w-[22px] h-[22px] border border-border bg-bg-box text-theme-link hover:bg-theme-brand hover:text-white cursor-pointer flex items-center justify-center p-0 transition-colors"
                                >
                                    <ArrowJumpSvg />
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}