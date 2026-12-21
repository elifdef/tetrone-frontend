import fetchClient from '@/api/client';
import type {
    CreatePostPayload,
    UpdatePostPayload,
    PostUploadFile,
    ReactionConfig,
    PostEntity,
    PostReactionItem,
    PollOption,
    PollVoter,
    PostInteractionUser
} from '@features/post/types/post';

export type { PostUploadFile, CreatePostPayload, UpdatePostPayload };

export interface PostMutationResponse {
    code?: string;
    message?: string;
    post?: PostEntity;
}

export interface UserPostsResponse {
    code?: string;
    posts?: PostEntity[];
    view_token?: string | null;
    meta?: {
        current_page: number;
        last_page: number;
        per_page?: number;
        total?: number;
    };
}

export interface ToggleLikeResponse {
    code?: string;
    message?: string;
    like_info?: {
        liked: boolean;
        likes_count?: number;
    };
}

export interface ToggleReactionResponse {
    code?: string;
    message?: string;
    reactions?: PostReactionItem[];
    post?: {
        reactions?: PostReactionItem[];
    };
}

export interface VotePollResponse {
    code?: string;
    message?: string;
    poll: {
        results: Record<string | number, number>;
        total_voters_count?: number;
        voted_option_ids: Array<number | string>;
        quiz_data?: {
            options: PollOption[];
            explanation: string | null;
        };
    };
}

export interface PollVotersResponse {
    code?: string;
    voters: Record<string | number, PollVoter[]>;
}

export interface PollStatsResponse {
    code?: string;
    chart?: Array<{
        date: string;
        [key: string]: string | number;
    }>;
}

function appendMediaFiles(formData: FormData, files: PostUploadFile[]) {
    files.forEach((file, index) => {
        formData.append('media[]', file);
        formData.append(`media_spoiler[${index}]`, file.is_spoiler ? '1' : '0');
        formData.append(`media_nsfw[${index}]`, file.is_nsfw ? '1' : '0');

        if (file.custom_title && file.custom_title.trim() !== '') {
            formData.append(`media_titles[${index}]`, file.custom_title.trim());
        }

        if (file.custom_cover instanceof File || file.custom_cover instanceof Blob) {
            const coverName = file.custom_cover instanceof File ? file.custom_cover.name : 'cover.jpg';
            formData.append(`media_covers[${index}]`, file.custom_cover, coverName || 'cover.jpg');
        }
    });
}

class PostService {
    create(data: CreatePostPayload) {
        const hasFiles = Boolean(data.images && data.images.length > 0);

        const requestData = {
            payload: data.payload || null,
            space_username: data.space_username || null,
            is_posted_as_space: data.is_posted_as_space || false,
            target_username: data.target_username || null,
            author_username: data.author_username || null,
            original_post_id: data.original_post_id || null,
            shareable_type: data.shareable_type ?? null,
            shareable_id:
                data.shareable_id !== undefined && data.shareable_id !== null
                    ? String(data.shareable_id)
                    : null,
            published_at:
                data.published_at instanceof Date
                    ? data.published_at.toISOString()
                    : data.published_at || null,
            can_comment: data.can_comment !== undefined ? data.can_comment : true,
        };

        if (hasFiles && data.images) {
            const formData = new FormData();

            if (requestData.payload) formData.append('payload', JSON.stringify(requestData.payload));
            if (requestData.space_username) formData.append('space_username', requestData.space_username);
            if (requestData.is_posted_as_space) formData.append('is_posted_as_space', '1');
            if (requestData.target_username) formData.append('target_username', requestData.target_username);
            if (requestData.author_username) formData.append('author_username', requestData.author_username);
            if (requestData.original_post_id) formData.append('original_post_id', String(requestData.original_post_id));
            if (requestData.shareable_type && requestData.shareable_id !== null) {
                formData.append('shareable_type', requestData.shareable_type);
                formData.append('shareable_id', requestData.shareable_id);
            }
            if (requestData.published_at) formData.append('published_at', requestData.published_at);

            formData.append('can_comment', requestData.can_comment ? '1' : '0');
            appendMediaFiles(formData, data.images);

            return fetchClient<PostMutationResponse>('/posts', { method: 'POST', body: formData });
        }

        return fetchClient<PostMutationResponse>('/posts', {
            method: 'POST',
            body: requestData,
        });
    }

    update(id: number | string, data: UpdatePostPayload) {
        const formData = new FormData();
        formData.append('_method', 'PUT');

        if (data.payload) {
            formData.append('payload', JSON.stringify(data.payload));
        }

        if (data.published_at) {
            formData.append('published_at', data.published_at);
        }

        if (data.images && data.images.length > 0) {
            appendMediaFiles(formData, data.images);
        }

        if (data.deletedMedia && data.deletedMedia.length > 0) {
            data.deletedMedia.forEach((mediaId) => formData.append('deleted_media[]', String(mediaId)));
        }

        return fetchClient<PostMutationResponse>(`/posts/${id}`, { method: 'POST', body: formData });
    }

    get(id: number | string) {
        return fetchClient<PostMutationResponse>(`/posts/${id}`);
    }

    delete(id: number | string) {
        return fetchClient<PostMutationResponse>(`/posts/${id}`, { method: 'DELETE' });
    }

    publishNow(id: number | string) {
        const formData = new FormData();
        formData.append('_method', 'PUT');
        formData.append('is_published', '1');
        formData.append('published_at', '');

        return fetchClient<PostMutationResponse>(`/posts/${id}`, { method: 'POST', body: formData });
    }

    togglePin(id: number | string) {
        return fetchClient<{ code?: string; is_pinned?: boolean }>(`/posts/${id}/pin`, { method: 'POST' });
    }

    toggleLike(postId: number | string) {
        return fetchClient<ToggleLikeResponse>(`/posts/${postId}/like`, { method: 'POST' });
    }

    getUserPosts(username: string, pageNumber = 1, tab = 'all') {
        return fetchClient<UserPostsResponse>(
            `/users/${encodeURIComponent(username)}/posts?page=${pageNumber}&tab=${tab}`
        );
    }

    getUserAvatars(username: string) {
        return fetchClient(`/users/${encodeURIComponent(username)}/avatars`);
    }

    toggleReaction(postId: number | string, stickerId: number | string) {
        return fetchClient<ToggleReactionResponse>(`/posts/${postId}/reactions`, {
            method: 'POST',
            body: { sticker_id: stickerId },
        });
    }

    updateReactionConfig(postId: number | string, configData: ReactionConfig) {
        return fetchClient(`/posts/${postId}/reaction-config`, {
            method: 'PUT',
            body: configData,
        });
    }

    votePoll(postId: number | string, optionIds: Array<number | string>) {
        return fetchClient<VotePollResponse>(`/posts/${postId}/poll/vote`, {
            method: 'POST',
            body: { option_ids: optionIds },
        });
    }

    getPollVoters(postId: number | string) {
        return fetchClient<PollVotersResponse>(`/posts/${postId}/poll/voters`);
    }

    closePoll(postId: number | string) {
        return fetchClient(`/posts/${postId}/poll/close`, { method: 'POST' });
    }

    getPollStats(postId: number | string) {
        return fetchClient<PollStatsResponse>(`/posts/${postId}/poll/stats`);
    }

    getPostLikers(postId: number | string, page = 1, perPage = 30) {
        return fetchClient<{
            code?: string;
            users?: PostInteractionUser[];
            meta?: {
                current_page: number;
                last_page: number;
                per_page: number;
                total: number;
            };
        }>(`/posts/${postId}/likes?page=${page}&per_page=${perPage}`);
    }

    getPostReactors(postId: number | string, stickerId?: number | string) {
        const query = stickerId !== undefined ? `?sticker_id=${stickerId}` : '';
        return fetchClient<{
            code?: string;
            reactors?: Record<string | number, PostInteractionUser[]>;
        }>(`/posts/${postId}/reactions/users${query}`);
    }
}

export default new PostService();