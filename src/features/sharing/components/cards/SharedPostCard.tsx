import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import PostItem from '@features/post/components/PostItem';
import type { PostEntity } from '@features/post/types/post';

export interface SharedPostCardProps {
    post: PostEntity;
    currentUsername?: string | null;
    interactive?: boolean;
    className?: string;
}

export default function SharedPostCard({
    post,
    currentUsername,
    interactive = true,
    className = '',
}: SharedPostCardProps) {
    const { t } = useTranslation();
    const hasPostId = post.id !== undefined && post.id !== null && post.id !== '';

    return (
        <div
            className={`bg-bg-box border border-input-border border-t-[3px] border-t-theme-brand max-w-[540px] overflow-hidden ${className}`}
        >
            <div className="flex items-center justify-between gap-[8px] px-[10px] py-[5px] bg-section-bg border-b border-border">
                <span className="text-[10px] font-bold text-section-text uppercase tracking-[0.4px] truncate">
                    {t('chat.badges.forwarded_post')}
                </span>
                {interactive && hasPostId && (
                    <Link
                        to={`/post/${post.id}`}
                        className="px-[7px] py-[2px] bg-bg-box border border-input-border text-[10px] font-bold text-theme-link hover:bg-nav-hover no-underline shrink-0 leading-tight transition-colors"
                    >
                        {t('chat.badges.open_post')}
                    </Link>
                )}
            </div>

            <div className="p-[7px] bg-bg-page">
                <PostItem
                    post={post}
                    isInner={true}
                    readonly={true}
                    depth={2}
                    currentUsername={currentUsername}
                    isOwner={false}
                />
            </div>
        </div>
    );
}