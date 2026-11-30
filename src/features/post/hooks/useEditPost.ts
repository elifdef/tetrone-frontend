import { useState, useEffect, type Dispatch, type SetStateAction } from 'react';
import { useTranslation } from 'react-i18next';
import { notifyError } from '@common/Notify';
import { usePostMedia, type ExternalMediaGroups } from './usePostMedia';
import { usePostForm, type PostFormFile, type UsePostFormReturn } from './usePostForm';
import { isEditorEmpty } from '@utils/editorHelpers';
import type { PostEditorContent } from './useCreatePost';

export interface EditablePostAttachment {
    id: number | string;
    type?: string;
    url?: string;
    file_url?: string;
    name?: string;
    original_name?: string;
    file_name?: string;
    size?: number;
    file_size?: number;
    cover_url?: string | null;
    is_spoiler?: boolean;
    is_nsfw?: boolean;
    [key: string]: unknown;
}

export interface EditablePost {
    id: number | string;
    content?: PostEditorContent;
    attachments?: EditablePostAttachment[] | null;
    youtube_settings?: {
        removed_previews?: string[] | null;
    } | null;
    poll?: unknown;
    [key: string]: unknown;
}

export interface EditPostPayload {
    text: PostEditorContent;
    youtube?: {
        removed_previews: string[];
    };
}

export interface EditPostSaveData {
    payload: EditPostPayload;
    images: PostFormFile[];
    deletedMedia: Array<number | string>;
}

export interface UseEditPostReturn extends UsePostFormReturn {
    editContent: PostEditorContent;
    setEditContent: Dispatch<SetStateAction<PostEditorContent>>;
    existingMedia: EditablePostAttachment[];
    removeExistingMedia: (mediaId: number | string) => void;
    removedPreviews: string[];
    toggleYouTubePreview: (videoId: string) => void;
    external: ExternalMediaGroups;
    handleSave: () => void;
}

export const useEditPost = (
    post: EditablePost | null | undefined,
    saveEdit: (postId: number | string, data: EditPostSaveData) => void | Promise<void>
): UseEditPostReturn => {
    const { t } = useTranslation();

    const [editContent, setEditContent] = useState<PostEditorContent>(post?.content || '');
    const [existingMedia, setExistingMedia] = useState<EditablePostAttachment[]>(
        post?.attachments || []
    );
    const [deletedMediaIds, setDeletedMediaIds] = useState<Array<number | string>>([]);
    const [removedPreviews, setRemovedPreviews] = useState<string[]>(
        post?.youtube_settings?.removed_previews || []
    );

    useEffect(() => {
        if (post) {
            setEditContent(post.content || '');
            setExistingMedia(post.attachments || []);
            setRemovedPreviews(post.youtube_settings?.removed_previews || []);
            setDeletedMediaIds([]);
        }
    }, [post]);

    const { external } = usePostMedia(editContent, [], {
        removed_previews: removedPreviews,
    });
    const formTools = usePostForm(existingMedia.length);

    const removeExistingMedia = (mediaId: number | string) => {
        setExistingMedia((prev) => prev.filter((media) => media.id !== mediaId));
        setDeletedMediaIds((prev) => [...prev, mediaId]);
    };

    const toggleYouTubePreview = (videoId: string) => {
        setRemovedPreviews((prev) =>
            prev.includes(videoId) ? prev.filter((id) => id !== videoId) : [...prev, videoId]
        );
    };

    const handleSave = () => {
        if (!post || post.id === undefined || post.id === null) return;

        const emptyEditor = isEditorEmpty(editContent);
        const hasPoll = Boolean(post.poll);

        if (
            emptyEditor &&
            existingMedia.length === 0 &&
            formTools.files.length === 0 &&
            !hasPoll
        ) {
            notifyError(t('code.ERR_POST_EMPTY'));
            return;
        }

        const payload: EditPostPayload = {
            text: emptyEditor ? null : editContent,
        };
        if (removedPreviews.length > 0) {
            payload.youtube = { removed_previews: removedPreviews };
        }

        saveEdit(post.id, {
            payload,
            images: formTools.files,
            deletedMedia: deletedMediaIds,
        });
    };

    return {
        editContent,
        setEditContent,
        existingMedia,
        removeExistingMedia,
        removedPreviews,
        toggleYouTubePreview,
        external,
        handleSave,
        ...formTools,
    };
};