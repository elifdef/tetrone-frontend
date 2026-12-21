import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import Avatar from '@ui/Avatar';
import RichText from '@common/RichText';
import { useDateFormatter } from '@hooks/useDateFormatter';
import { parseRichText } from '@/features/chat/components/utils/messageParser';
import { getUsernameColorStyle } from '@/features/chat/components/utils/usernameColor';
import type { SharedCommentData } from '@/types/chat';

export interface SharedCommentCardProps {
    comment: SharedCommentData;
    interactive?: boolean;
    className?: string;
}

const CommentBadgeIcon = () => (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
);

export default function SharedCommentCard({
    comment,
    interactive = true,
    className = '',
}: SharedCommentCardProps) {
    const { t } = useTranslation();
    const formatDate = useDateFormatter();

    const hasPostId =
        comment.post_id !== undefined && comment.post_id !== null && comment.post_id !== '';
    const hasCommentId =
        comment.id !== undefined && comment.id !== null && comment.id !== '';
    const commentLink = hasPostId
        ? hasCommentId
            ? `/post/${comment.post_id}?comment=${comment.id}`
            : `/post/${comment.post_id}`
        : null;

    const author = comment.user ?? null;
    const isHiddenAuthor = Boolean(!author || author.is_deleted || author.is_banned);
    const authorName = isHiddenAuthor
        ? t('chat.deleted_user')
        : `${author?.first_name ?? ''} ${author?.last_name ?? ''}`.trim() ||
          author?.username ||
          '';
    const canLinkAuthor = Boolean(interactive && !isHiddenAuthor && author?.username);

    return (
        <div
            className={`relative overflow-hidden bg-bg-page border border-border border-l-[3px] border-l-theme-link p-[9px_11px] max-w-[480px] ${className}`}
        >
            <span
                aria-hidden="true"
                className="pointer-events-none select-none absolute top-[2px] right-[10px] text-[44px] leading-none font-serif text-theme-link/15"
            >
                &ldquo;
            </span>

            <div className="relative flex items-center justify-between gap-[8px] mb-[7px]">
                <span className="inline-flex items-center gap-[5px] text-[10px] font-bold text-theme-link uppercase tracking-wider">
                    <CommentBadgeIcon />
                    <span>{t('chat.badges.forwarded_comment')}</span>
                </span>
                {interactive && commentLink && (
                    <Link
                        to={commentLink}
                        className="text-[10px] text-theme-link hover:underline no-underline shrink-0"
                    >
                        {t('chat.badges.go_to_comment')}
                    </Link>
                )}
            </div>

            {author && (
                <div className="relative flex items-center gap-[7px] mb-[6px]">
                    {canLinkAuthor && author.username ? (
                        <Link to={`/${author.username}`} className="shrink-0">
                            <Avatar
                                user={author}
                                className="w-[24px] h-[24px] object-cover border border-border block"
                            />
                        </Link>
                    ) : (
                        <Avatar
                            user={author}
                            className="w-[24px] h-[24px] object-cover border border-border block shrink-0"
                        />
                    )}

                    <div className="min-w-0 flex items-baseline gap-[6px] flex-wrap">
                        {canLinkAuthor && author.username ? (
                            <Link
                                to={`/${author.username}`}
                                className="text-[11px] font-bold text-theme-link hover:underline no-underline truncate"
                                style={getUsernameColorStyle(
                                    author.personalization?.username_color
                                )}
                            >
                                {authorName}
                            </Link>
                        ) : (
                            <span
                                className={`text-[11px] font-bold truncate ${
                                    isHiddenAuthor ? 'text-text-muted' : 'text-text-main'
                                }`}
                                style={
                                    !isHiddenAuthor
                                        ? getUsernameColorStyle(
                                              author.personalization?.username_color
                                          )
                                        : undefined
                                }
                            >
                                {authorName}
                            </span>
                        )}

                        {comment.created_at && (
                            <span className="text-[9px] text-text-muted whitespace-nowrap">
                                {formatDate(comment.created_at)}
                            </span>
                        )}
                    </div>
                </div>
            )}

            <div className="relative text-[11px] text-text-main leading-[1.4] pr-[18px]">
                <RichText
                    text={parseRichText(comment.content)}
                    className="comment-text"
                />
            </div>
        </div>
    );
}