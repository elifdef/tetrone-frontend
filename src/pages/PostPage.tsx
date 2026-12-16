import { useContext, useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import PostItem from '@features/post/components/PostItem';
import EditPostModal from '@/features/post/components/modals/EditPostModal';
import { usePageTitle } from '@hooks/usePageTitle';
import { AuthContext } from '@context/AuthContext';
import CommentsSection from '@components/comments/CommentsSection';
import postService from '@features/post/services/post.service';
import ErrorState from '@ui/ErrorState';
import type { PostEntity, UpdatePostPayload } from '@features/post/types/post';
import { PostSkeleton, CommentListSkeleton } from '@ui/Skeleton'

interface AuthContextValue {
    user?: {
        id?: number | string;
        username?: string;
    } | null;
}

export default function PostPage() {
    const { t } = useTranslation();
    const authContext = useContext(AuthContext) as unknown as AuthContextValue | null;
    const user = authContext?.user ?? null;
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();

    const [post, setPost] = useState<PostEntity | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    const [isEditing, setIsEditing] = useState<boolean>(false);

    usePageTitle(t('common.post'));

    const loadPost = useCallback(() => {
        if (!id) {
            setLoading(false);
            setError(t('post.not_found'));
            return;
        }

        setLoading(true);
        setError(null);

        postService
            .get(id)
            .then((res) => {
                if (res?.post) {
                    setPost(res.post);
                }
            })
            .catch(() => {
                setError(t('error.load_failed'));
            })
            .finally(() => {
                setLoading(false);
            });
    }, [id, t]);

    useEffect(() => {
        loadPost();
    }, [loadPost]);

    const handleCommentCountChange = (amount: number) => {
        setPost((prev) => {
            if (!prev) return prev;
            return {
                ...prev,
                comments_count: (prev.comments_count ?? 0) + amount,
            };
        });
    };

    const handleSaveEdit = async (
        postId?: number | string,
        editData?: UpdatePostPayload
    ): Promise<void> => {
        if (postId === undefined || !editData) return;
        try {
            const res = await postService.update(postId, editData);
            if (res?.post) {
                setPost(res.post);
            }
        } catch {
            loadPost();
        }
    };

    if (loading) {
    return (
        <div className="flex flex-col w-full max-w-[800px] mx-auto my-[15px] px-[10px] md:px-0 font-tahoma text-[11px] text-text-main gap-[10px]">
            <button
                type="button"
                onClick={() => navigate(-1)}
                className="self-start flex items-center gap-[5px] bg-transparent border-none text-theme-link cursor-pointer hover:underline p-0 font-bold outline-none mb-[5px]"
            >
                <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                >
                    <line x1="19" y1="12" x2="5" y2="12" />
                    <polyline points="12 19 5 12 12 5" />
                </svg>
                {t('action.go_back')}
            </button>

            <div className="bg-bg-box border border-border shadow-[0_1px_3px_rgba(0,0,0,0.05)] p-[15px] rounded-[2px]">
                <PostSkeleton withMedia />
            </div>

            <div className="bg-bg-box border border-border shadow-[0_1px_3px_rgba(0,0,0,0.05)] p-[15px] rounded-[2px]">
                <CommentListSkeleton count={3} />
            </div>
        </div>
    );
}

    if (error || !post) {
        return (
            <div className="max-w-[800px] mx-auto my-[20px]">
                <ErrorState
                    title={error || t('post.not_found')}
                    description={t('error.load_failed')}
                    onRetry={() => window.location.reload()}
                />
            </div>
        );
    }

    const isOwner = Boolean(user?.username && post.author?.username === user.username);

    return (
        <div className="flex flex-col w-full max-w-[800px] mx-auto my-[15px] px-[10px] md:px-0 font-tahoma text-[11px] text-text-main gap-[10px]">
            <button
                type="button"
                onClick={() => navigate(-1)}
                className="self-start flex items-center gap-[5px] bg-transparent border-none text-theme-link cursor-pointer hover:underline p-0 font-bold outline-none mb-[5px]"
            >
                <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                >
                    <line x1="19" y1="12" x2="5" y2="12" />
                    <polyline points="12 19 5 12 12 5" />
                </svg>
                {t('action.go_back')}
            </button>

            <div className="bg-bg-box border border-border shadow-[0_1px_3px_rgba(0,0,0,0.05)] p-[15px] rounded-[2px]">
                <PostItem
                    post={post}
                    isOwner={isOwner}
                    currentUsername={user?.username}
                    onEdit={() => setIsEditing(true)}
                    onDelete={() => navigate('/')}
                    isInner={false}
                    readonly={false}
                />
            </div>

            <div className="bg-bg-box border border-border shadow-[0_1px_3px_rgba(0,0,0,0.05)] p-[15px] rounded-[2px]">
                <CommentsSection postId={post.id} onCountChange={handleCommentCountChange} />
            </div>

            <EditPostModal
                isOpen={isEditing}
                post={post}
                onClose={() => setIsEditing(false)}
                onSaveSuccess={handleSaveEdit}
            />
        </div>
    );
}