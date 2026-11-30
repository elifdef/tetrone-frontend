import { useState, useRef, type Dispatch, type SetStateAction } from 'react';
import { useTranslation } from 'react-i18next';
import { notifyError } from '@common/Notify';
import { usePostMedia, type ExternalMediaGroups } from './usePostMedia';
import {
    usePostForm,
    type MediaFlagType,
    type PostFormFile,
    type UsePostFormReturn,
} from './usePostForm';
import { isEditorEmpty } from '@utils/editorHelpers';
import type { TipTapDoc } from '@/types/user';
import type { CreatePostPayload, PollDraftData, PollDraftOption } from '@features/post/types/post';

export type { PollDraftData, PollDraftOption };
export type PostEditorContent = TipTapDoc | Record<string, unknown> | string | null;

export interface UseCreatePostOptions {
    author_username?: string | null;
    target_username?: string | null;
}

export interface CreatePostContentPayload {
    text?: PostEditorContent;
    poll?: PollDraftData;
    youtube?: {
        removed_previews: string[];
    };
}

export interface CreatePostMeta {
    hasText: boolean;
    hasPoll: boolean;
    files: Array<{
        name: string;
        type: string;
        size: number;
    }>;
}

export interface CreatePostSubmitData extends CreatePostPayload {
    payload: CreatePostContentPayload | null;
    author_username?: string;
    target_username?: string;
    published_at: string | Date | null;
    can_comment: boolean;
    images: PostFormFile[];
    _meta: CreatePostMeta;
}

export type SubmitPostResult =
    | boolean
    | {
          ok?: boolean;
          error?: unknown;
          [key: string]: unknown;
      }
    | null
    | undefined
    | void;

export type ParsedExternalMedia = ExternalMediaGroups;

export interface UseCreatePostReturn extends UsePostFormReturn {
    content: PostEditorContent;
    setContent: Dispatch<SetStateAction<PostEditorContent>>;
    pollData: PollDraftData | null;
    setPollData: Dispatch<SetStateAction<PollDraftData | null>>;
    showPollCreator: boolean;
    setShowPollCreator: Dispatch<SetStateAction<boolean>>;
    removedPreviews: string[];
    toggleYouTubePreview: (videoId: string) => void;
    toggleMediaFlag: (id: number | string, flagType: MediaFlagType, isExisting?: boolean) => void;
    external: ExternalMediaGroups;
    handleSubmit: (publishedAt?: string | Date | null, canComment?: boolean) => Promise<boolean>;
    isSubmitting: boolean;
}

const isSuccessfulSubmitResult = (res: SubmitPostResult): boolean => {
    if (res === true) return true;
    if (typeof res === 'object' && res !== null) {
        return res.ok !== false && !res.error;
    }
    return false;
};

export const useCreatePost = (
    onSubmitSuccess: (data: CreatePostSubmitData) => SubmitPostResult | Promise<SubmitPostResult>,
    options: UseCreatePostOptions = {}
): UseCreatePostReturn => {
    const { t } = useTranslation();
    const [content, setContent] = useState<PostEditorContent>('');
    const [removedPreviews, setRemovedPreviews] = useState<string[]>([]);
    const [pollData, setPollData] = useState<PollDraftData | null>(null);
    const [showPollCreator, setShowPollCreator] = useState<boolean>(false);
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    const submitLockRef = useRef<boolean>(false);

    const formTools = usePostForm(0);
    const { external } = usePostMedia(content, [], {
        removed_previews: removedPreviews,
    });

    const toggleYouTubePreview = (videoId: string) => {
        setRemovedPreviews((prev) =>
            prev.includes(videoId) ? prev.filter((id) => id !== videoId) : [...prev, videoId]
        );
    };

    const toggleMediaFlag = (
        id: number | string,
        flagType: MediaFlagType,
        isExisting = false
    ) => {
        if (isExisting || typeof id !== 'number') return;

        formTools.setPreviews((prev) =>
            prev.map((m, index) => (index === id ? { ...m, [flagType]: !m[flagType] } : m))
        );
        formTools.setFiles((prev) => {
            const newFiles = [...prev];
            if (newFiles[id]) {
                newFiles[id][flagType] = !newFiles[id][flagType];
            }
            return newFiles;
        });
    };

    const handleSubmit = async (
        publishedAt: string | Date | null = null,
        canComment = true
    ): Promise<boolean> => {
        if (submitLockRef.current || isSubmitting) {
            return false;
        }

        const emptyEditor = isEditorEmpty(content);

        if (emptyEditor && formTools.files.length === 0 && !pollData) {
            notifyError(t('codes.ERR_POST_EMPTY'));
            return false;
        }

        submitLockRef.current = true;
        setIsSubmitting(true);

        try {
            const contentPayload: CreatePostContentPayload = {};
            if (!emptyEditor) contentPayload.text = content;
            if (pollData) contentPayload.poll = pollData;
            if (removedPreviews.length > 0) {
                contentPayload.youtube = { removed_previews: removedPreviews };
            }

            const finalData: CreatePostSubmitData = {
                payload: Object.keys(contentPayload).length > 0 ? contentPayload : null,
                author_username: options.author_username || undefined,
                target_username: options.target_username || undefined,
                published_at: publishedAt || null,
                can_comment: canComment,
                images: formTools.files,
                _meta: {
                    hasText: !emptyEditor,
                    hasPoll: Boolean(pollData),
                    files: formTools.files.map((f) => ({
                        name: f.name,
                        type: f.type,
                        size: f.size,
                    })),
                },
            };

            const res = await onSubmitSuccess(finalData);
            if (isSuccessfulSubmitResult(res)) {
                setContent('');
                setRemovedPreviews([]);
                setPollData(null);
                formTools.clearFiles();
                return true;
            }
            return false;
        } finally {
            submitLockRef.current = false;
            setIsSubmitting(false);
        }
    };

    return {
        content,
        setContent,
        pollData,
        setPollData,
        showPollCreator,
        setShowPollCreator,
        removedPreviews,
        toggleYouTubePreview,
        toggleMediaFlag,
        external,
        handleSubmit,
        isSubmitting,
        ...formTools,
    };
};