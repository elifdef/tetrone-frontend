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
            className={`relative overflow-hidden bg-rt-quote-bg border border-rt-quote-border border-l-[3px] border-l-rt-quote-text px-[11px] py-[9px] max-w-[480px] ${className}`}
        >
            <span
                aria-hidden="true"
                className="pointer-events-none select-none absolute top-[2px] right-[10px] text-[34px] leading-none font-serif text-rt-quote-text/20"
            >
                &laquo;
            </span>

            {author && (
                <div className="relative flex items-center gap-[8px] pb-[6px] mb-[6px] pr-[20px] border-b border-dotted border-rt-quote-border">
                    <div className="w-[26px] h-[26px] p-[1px] bg-bg-box border border-input-border shrink-0">
                        {canLinkAuthor && author.username ? (
                            <Link to={`/${author.username}`} className="block w-full h-full">
                                <Avatar
                                    user={author}
                                    className="w-full h-full object-cover block"
                                />
                            </Link>
                        ) : (
                            <Avatar
                                user={author}
                                className="w-full h-full object-cover block"
                            />
                        )}
                    </div>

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

            <div className="relative text-[11px] text-text-main leading-[1.4] pr-[16px]">
                <RichText
                    text={parseRichText(comment.content)}
                    className="comment-text"
                />
            </div>

            <div className="relative flex items-center justify-between gap-[8px] mt-[7px] pt-[5px] border-t border-dotted border-rt-quote-border">
                <span className="text-[9px] font-bold uppercase tracking-[0.4px] text-rt-quote-text truncate">
                    {t('chat.badges.forwarded_comment')}
                </span>
                {interactive && commentLink && (
                    <Link
                        to={commentLink}
                        className="text-[10px] font-bold text-theme-link hover:underline no-underline shrink-0"
                    >
                        {t('chat.badges.go_to_comment')}
                    </Link>
                )}
            </div>
        </div>
    );
}