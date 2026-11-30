import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { notifyError } from '@common/Notify';
import PostService from '@features/post/services/post.service';
import type { SpacePost } from '@/types/space';

export interface ActionablePost extends SpacePost {
    is_liked?: boolean;
    likes_count?: number;
    reposts_count?: number;
    comments_count?: number;
}

export const usePostActions = <T extends ActionablePost>(
    initialPost: T,
    readonly = false,
    onLikeToggle?: ((postId: number | string, isLiked?: boolean) => void) | null,
    onRepostSuccess?: ((createdPost?: SpacePost) => void) | null
) => {
    const { t } = useTranslation();

    const [postData, setPostData] = useState<T>(initialPost);
    const [isRepostModalOpen, setIsRepostModalOpen] = useState<boolean>(false);
    const [isReportModalOpen, setIsReportModalOpen] = useState<boolean>(false);
    const [isLiking, setIsLiking] = useState<boolean>(false);

    useEffect(() => {
        setPostData(initialPost);
    }, [initialPost]);

    const updateLocalPost = useCallback(
        (updates: Partial<T>) => {
            if (readonly) return;
            setPostData((prev) => ({ ...prev, ...updates }));
        },
        [readonly]
    );

    const toggleLike = useCallback(async () => {
        if (readonly || isLiking) return;

        setIsLiking(true);
        const originalLiked = Boolean(postData.is_liked);
        const originalCount = postData.likes_count ?? 0;

        setPostData((prev) => ({
            ...prev,
            is_liked: !originalLiked,
            likes_count: originalLiked
                ? Math.max(0, (prev.likes_count ?? 0) - 1)
                : (prev.likes_count ?? 0) + 1,
        }));

        try {
            const res = await PostService.toggleLike(postData.id);

            if (res && res.like_info) {
                onLikeToggle?.(postData.id, res.like_info.liked);
            } else {
                throw new Error(res?.message || t('code.ERR_NETWORK'));
            }
        } catch (err) {
            setPostData((prev) => ({
                ...prev,
                is_liked: originalLiked,
                likes_count: originalCount,
            }));
            const message = err instanceof Error ? err.message : t('code.ERR_NETWORK');
            notifyError(message || t('code.ERR_NETWORK'));
        } finally {
            setIsLiking(false);
        }
    }, [readonly, isLiking, postData.id, postData.is_liked, postData.likes_count, onLikeToggle, t]);

    const openRepostModal = useCallback(() => {
        if (readonly) return;
        setIsRepostModalOpen(true);
    }, [readonly]);

    const closeRepostModal = useCallback(() => {
        setIsRepostModalOpen(false);
    }, []);

    const handleRepostCreated = useCallback(
        (createdPost?: SpacePost) => {
            setPostData((prev) => ({
                ...prev,
                reposts_count: (prev.reposts_count || 0) + 1,
            }));
            onRepostSuccess?.(createdPost);
        },
        [onRepostSuccess]
    );

    return {
        postData,
        isReposting: isRepostModalOpen,
        isRepostModalOpen,
        openRepostModal,
        closeRepostModal,
        handleRepostCreated,
        isReportModalOpen,
        setIsReportModalOpen,
        updateLocalPost,
        toggleLike,
        createRepost: openRepostModal,
    };
};