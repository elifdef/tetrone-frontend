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

const ArticleIcon = () => (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
        <rect x="3" y="4" width="18" height="16" />
        <line x1="7" y1="9" x2="17" y2="9" />
        <line x1="7" y1="13" x2="17" y2="13" />
        <line x1="7" y1="17" x2="12" y2="17" />
    </svg>
);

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
            className={`bg-bg-box border border-border border-t-[2px] border-t-theme-link max-w-[540px] overflow-hidden ${className}`}
        >
            <div className="flex items-center justify-between gap-[8px] px-[10px] py-[5px] bg-theme-header-bg border-b border-border">
                <span className="inline-flex items-center gap-[5px] text-[10px] font-bold text-theme-link uppercase tracking-wider">
                    <ArticleIcon />
                    <span>{t('chat.badges.forwarded_post')}</span>
                </span>
                {interactive && hasPostId && (
                    <Link
                        to={`/post/${post.id}`}
                        className="text-[10px] text-theme-link hover:underline no-underline shrink-0"
                    >
                        {t('chat.badges.open_post')}
                    </Link>
                )}
            </div>

            <div className="p-[8px] bg-bg-page">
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