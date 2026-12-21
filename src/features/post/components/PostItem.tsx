import { memo, useRef, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { usePostActions } from '../hooks/usePostActions';
import { usePostViewTracker } from '../hooks/usePostViewTracker';
import { useShareEntity } from '@features/sharing/hooks/useShareEntity';
import PostHeader from './PostHeader';
import PostContent from './content/PostContent';
import PostFooter from './PostFooter';
import ReportModal from '@components/modals/ReportModal';
import { notifyError } from '@common/Notify';
import { triggerStickerConfetti } from '@utils/confetti';
import { PinIcon } from '@ui/Icons';
import MessageShareableCard from '@features/chat/components/MessageShareableCard';
import PostService from '@features/post/services/post.service';
import type { PostReactionItem, PostEntity, PostItemProps } from '@features/post/types/post';
import type { SharedEntityData } from '@/types/chat';
import PostFeedDebugBar from '@components/debug/PostFeedDebugBar';

export type { PostReactionItem, PostEntity as PostViewModel, PostItemProps };

function areShareablesEqual(
    prev?: SharedEntityData | null,
    next?: SharedEntityData | null
): boolean {
    if (prev === next) return true;
    if (!prev || !next) return false;
    if (prev.type !== next.type) return false;
    if (prev.is_deleted !== next.is_deleted) return false;
    if (prev.id !== next.id) return false;
    if (prev.exists !== next.exists) return false;
    if (prev.post?.id !== next.post?.id) return false;
    if (prev.comment?.id !== next.comment?.id) return false;
    if (prev.user?.username !== next.user?.username) return false;
    if (prev.space?.username !== next.space?.username) return false;
    if (prev.space?.name !== next.space?.name) return false;
    if (prev.space?.avatar !== next.space?.avatar) return false;
    if (prev.space?.members_count !== next.space?.members_count) return false;
    if (prev.sticker_pack?.short_name !== next.sticker_pack?.short_name) return false;
    if (prev.sticker_pack?.title !== next.sticker_pack?.title) return false;
    if (prev.sticker_pack?.stickers_count !== next.sticker_pack?.stickers_count) return false;
    if (prev.chat?.slug !== next.chat?.slug) return false;
    if (prev.chat?.title !== next.chat?.title) return false;
    if (prev.chat?.participants_count !== next.chat?.participants_count) return false;
    return true;
}

const PostItem = ({
    post,
    onEdit,
    onDelete,
    isOwner,
    currentUsername,
    onLikeToggle,
    onRepostSuccess,
    isInner = false,
    readonly = false,
    depth = 0,
    isAdmin = false,
    onPublishNow,
    onPinToggle,
    isFeed = false,
    viewToken,
}: PostItemProps) => {
    const { t } = useTranslation();
    const containerRef = useRef<HTMLDivElement | null>(null);

    const {
        postData,
        handleRepostCreated,
        isReportModalOpen,
        setIsReportModalOpen,
        updateLocalPost,
        toggleLike,
    } = usePostActions(post, readonly, onLikeToggle, onRepostSuccess);

    const { isShareOpen, openShareToChat, openShareToWall, shareModals } = useShareEntity();

    const isScheduled = postData.is_published === false;
    const showPinnedHighlight =
        Boolean(postData.is_pinned) && !isInner && !isFeed && !isScheduled;

    usePostViewTracker(
        containerRef,
        postData.id,
        viewToken ?? postData.view_token,
        !isInner && !isScheduled
    );

    const buildShareTarget = () => ({
        type: 'post' as const,
        id: postData.id,
        post: postData,
        titlePreview: `#${postData.id}`,
        onRepostSuccess: handleRepostCreated,
    });

    const handleToggleReaction = async (
        stickerPayload: number | string | { id: number | string; url?: string },
        event?: MouseEvent<HTMLButtonElement>
    ) => {
        if (readonly && !isAdmin) return;

        const currentReactions = postData.reactions || [];
        const previousReactions = [...currentReactions];

        const rawId = typeof stickerPayload === 'object' ? stickerPayload.id : stickerPayload;
        const stickerId = Number(rawId);
        const stickerUrl = typeof stickerPayload === 'object' ? stickerPayload.url : undefined;

        const existing = currentReactions.find((r) => Number(r.id) === stickerId);
        const isAdding = !existing || !existing.me;

        let updated: PostReactionItem[] = currentReactions
            .map((r) => {
                if (Number(r.id) === stickerId) {
                    return { ...r, count: r.me ? r.count - 1 : r.count + 1, me: !r.me };
                }
                return r;
            })
            .filter((r) => r.count > 0);

        if (!existing) {
            if (stickerUrl) {
                updated.push({ id: stickerId, url: stickerUrl, count: 1, me: true });
            } else {
                updated = previousReactions;
            }
        }

        updated.sort((a, b) => b.count - a.count);
        updateLocalPost({ reactions: updated });

        if (isAdding) {
            setTimeout(() => {
                let spawnX = event?.clientX || window.innerWidth / 2;
                let spawnY = event?.clientY || window.innerHeight / 2;

                const container = document.getElementById(`post-reactions-${postData.id}`);
                if (container) {
                    const badge = container.querySelector(`[data-sticker-id="${stickerId}"]`);
                    if (badge) {
                        const rect = badge.getBoundingClientRect();
                        spawnX = rect.left + rect.width / 2;
                        spawnY = rect.top + rect.height / 2;
                    }
                }

                const urlToAnimate = existing ? existing.url : stickerUrl;
                if (urlToAnimate) triggerStickerConfetti(urlToAnimate, spawnX, spawnY);
            }, 10);
        }

        try {
            const res = await PostService.toggleReaction(postData.id, stickerId);
            if (res && res.code && res.code.startsWith('ERR_')) {
                updateLocalPost({ reactions: previousReactions });
                notifyError(t(`code.${res.code}`));
                return;
            }
            if (res) {
                updateLocalPost({
                    reactions: res.reactions || (res.post ? res.post.reactions : []),
                });
            } else {
                updateLocalPost({ reactions: previousReactions });
                notifyError(t('code.ERR_NETWORK'));
            }
        } catch (error) {
            updateLocalPost({ reactions: previousReactions });
            console.error(error);
        }
    };

    const originalAuthorColor =
        postData.original_post?.author?.personalization?.username_color ||
        postData.original_post?.user?.personalization?.username_color ||
        undefined;

    const baseClasses = isInner
        ? 'mt-[8px] ml-[10px] pl-[10px] border-l-[2px] border-border'
        : 'mt-[10px] first:border-t-0 first:pt-[5px] max-md:mx-[-10px] max-md:border-x-0';
    const scheduledClasses = isScheduled
        ? 'opacity-70 bg-bg-page border border-dashed border-theme-warning/40 p-[10px]'
        : '';
    const pinnedClasses = showPinnedHighlight
        ? 'border-l-[3px] border-theme-link bg-[rgba(91,155,213,0.03)] p-[12px] mb-[15px]'
        : '';

    return (
        <div ref={containerRef} className={`${baseClasses} ${scheduledClasses} ${pinnedClasses}`}>
            {showPinnedHighlight && (
                <div className="flex items-center gap-[6px] text-theme-link text-[10px] font-bold uppercase tracking-wider mb-[10px]">
                    <PinIcon width={12} height={12} /> {t('post.pinned')}
                </div>
            )}

            {isScheduled && (
                <div className="bg-[rgba(255,153,0,0.1)] border border-[rgba(255,153,0,0.3)] text-[#ff9900] text-[11px] px-[10px] py-[6px] mb-[5px]">
                    {t('post.will_be_published')}: <strong>{postData.published_at}</strong>
                </div>
            )}

            <PostHeader
                post={{ ...postData, is_pinned: isFeed ? false : postData.is_pinned }}
                isOwner={isOwner}
                currentUsername={currentUsername}
                onEdit={onEdit}
                onDelete={onDelete}
                onReport={
                    !isInner && !readonly && !isScheduled
                        ? () => setIsReportModalOpen(true)
                        : undefined
                }
                readonly={readonly}
                isAdmin={isAdmin}
                onPublishNow={onPublishNow}
                onPinToggle={onPinToggle}
            />

            <div
                className={`text-[11px] leading-[1.4] pl-[60px] mt-[5px] mb-[5px] max-md:pl-[10px] max-md:mt-[10px] post-text ${
                    isScheduled ? 'pointer-events-none' : ''
                }`}
            >
                <PostContent
                    content={postData.content}
                    post={postData}
                    onUpdate={(updated) => {
                        if (updated) updateLocalPost(updated);
                    }}
                    isOwner={isOwner}
                />
            </div>

            {postData.shareable && (
                <div className="pl-[60px] max-md:pl-[10px] mb-[5px]">
                    <MessageShareableCard
                        shareable={postData.shareable}
                        currentUsername={currentUsername}
                    />
                </div>
            )}

            {postData.is_repost && (
                <div
                    className="ml-[60px] pl-[10px] border-l-[2px]"
                    style={
                        originalAuthorColor
                            ? { borderLeftColor: originalAuthorColor }
                            : undefined
                    }
                >
                    {postData.original_post_id && postData.original_post && depth < 3 ? (
                        <PostItem
                            post={postData.original_post}
                            isInner={true}
                            readonly={true}
                            depth={depth + 1}
                        />
                    ) : postData.original_post_id && depth >= 3 ? (
                        <div className="p-[12px] bg-bg-page text-text-muted italic text-[11px] text-center mt-[10px]">
                            {t('post.nested_too_deep')}
                        </div>
                    ) : (
                        <div className="p-[15px] mt-[10px] bg-bg-page text-text-muted text-[13px] text-center italic">
                            {t('post.original_deleted')}
                        </div>
                    )}
                </div>
            )}
            {isFeed && !isInner && !isScheduled && postData.feed_debug && (
                <div className="pl-[60px] max-md:pl-[10px]">
                    <PostFeedDebugBar
                        feedDebug={postData.feed_debug}
                        postId={postData.id}
                        authorUsername={postData.author?.username}
                    />
                </div>
            )}

            {!isInner && !isScheduled && (
                <PostFooter
                    postId={postData.id}
                    attachments={postData.attachments}
                    isLiked={postData.is_liked}
                    likesCount={postData.likes_count}
                    commentsCount={postData.comments_count}
                    repostsCount={postData.reposts_count}
                    viewsCount={postData.views_count}
                    recentComments={postData.recent_comments}
                    onToggleReaction={handleToggleReaction}
                    reactions={postData.reactions}
                    onLike={toggleLike}
                    onRepost={() => openShareToWall(buildShareTarget())}
                    onShareToChat={() => openShareToChat(buildShareTarget())}
                    isReposting={isShareOpen}
                    readonly={readonly}
                    isGuest={!currentUsername}
                />
            )}

            {!isInner && !readonly && !isScheduled && (
                <>
                    <ReportModal
                        isOpen={isReportModalOpen}
                        onClose={() => setIsReportModalOpen(false)}
                        targetType="post"
                        targetId={postData.id}
                    />
                    {shareModals}
                </>
            )}
        </div>
    );
};

export default memo(PostItem, (prevProps, nextProps) => {
    if (prevProps.post.id !== nextProps.post.id) return false;
    if (prevProps.post.likes_count !== nextProps.post.likes_count) return false;
    if (prevProps.post.comments_count !== nextProps.post.comments_count) return false;
    if (prevProps.post.reposts_count !== nextProps.post.reposts_count) return false;
    if (prevProps.post.shareable_type !== nextProps.post.shareable_type) return false;
    if (prevProps.post.shareable_id !== nextProps.post.shareable_id) return false;
    if (!areShareablesEqual(prevProps.post.shareable, nextProps.post.shareable)) return false;
    if (prevProps.post.is_liked !== nextProps.post.is_liked) return false;
    if (prevProps.post.is_published !== nextProps.post.is_published) return false;
    if (prevProps.post.is_pinned !== nextProps.post.is_pinned) return false;
    if (JSON.stringify(prevProps.post.reactions) !== JSON.stringify(nextProps.post.reactions))
        return false;
    if (JSON.stringify(prevProps.post.content) !== JSON.stringify(nextProps.post.content))
        return false;
    if (prevProps.post.attachments !== nextProps.post.attachments) return false;
    if (prevProps.post.recent_comments !== nextProps.post.recent_comments) return false;
    if (prevProps.currentUsername !== nextProps.currentUsername) return false;
    if (prevProps.readonly !== nextProps.readonly) return false;
    if (prevProps.post.views_count !== nextProps.post.views_count) return false;
    if (prevProps.viewToken !== nextProps.viewToken) return false;
    if (prevProps.post.view_token !== nextProps.post.view_token) return false;
    if (JSON.stringify(prevProps.post.feed_debug) !== JSON.stringify(nextProps.post.feed_debug))
        return false;
    if (prevProps.isFeed !== nextProps.isFeed) return false;
    return true;
});