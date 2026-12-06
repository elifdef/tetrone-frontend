import fetchClient from '../api/client';
import type { PaginationMeta } from '@/types/api';
import type { PostEntity } from '@features/post/types/post';

export interface FeedResponse {
    code?: string;
    posts?: PostEntity[];
    meta?: PaginationMeta;
    view_token?: string | null;
    feed_debug?: Record<string, unknown> | null;
}

const FeedService = {
    getFeed: async (
        tab: string,
        pageNumber = 1,
        signal?: AbortSignal | null,
        hashtag: string | null = null
    ) => {
        let url = tab === 'global' ? `/feed/global?page=${pageNumber}` : `/feed?page=${pageNumber}`;

        if (hashtag) {
            url += `&hashtag=${encodeURIComponent(hashtag)}`;
        }

        return fetchClient<FeedResponse>(url, { signal });
    },
};

export default FeedService;