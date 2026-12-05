import fetchClient from '@/api/client';
import type {
    ActivityCommentsResponse,
    ActivityCountsResponse,
    ActivityPostsResponse,
    ScreenTimeResponse,
    ScreenTimeSyncResponse,
} from '@/types/activity';

function buildQuery(params: Record<string, string | number | null | undefined>): string {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
        if (value !== null && value !== undefined && value !== '') {
            search.set(key, String(value));
        }
    }
    const queryString = search.toString();
    return queryString ? `?${queryString}` : '';
}

const ActivityService = {
    getCounts: (date?: string | null, tz?: string) =>
        fetchClient<ActivityCountsResponse>(
            `/activity/counts${buildQuery(date ? { date, tz } : {})}`
        ),

    getLikedPosts: (page = 1, date?: string | null, tz?: string) =>
        fetchClient<ActivityPostsResponse>(
            `/activity/liked${buildQuery({ page, ...(date ? { date, tz } : {}) })}`
        ),

    getViewedPosts: (page = 1, date?: string | null, tz?: string) =>
        fetchClient<ActivityPostsResponse>(
            `/activity/viewed${buildQuery({ page, ...(date ? { date, tz } : {}) })}`
        ),

    getMyComments: (page = 1, date?: string | null, tz?: string) =>
        fetchClient<ActivityCommentsResponse>(
            `/activity/comments${buildQuery({ page, ...(date ? { date, tz } : {}) })}`
        ),

    getMyReposts: (page = 1, date?: string | null, tz?: string) =>
        fetchClient<ActivityPostsResponse>(
            `/activity/reposts${buildQuery({ page, ...(date ? { date, tz } : {}) })}`
        ),

    getVotedPolls: (page = 1, date?: string | null, tz?: string) =>
        fetchClient<ActivityPostsResponse>(
            `/activity/voted-polls${buildQuery({ page, ...(date ? { date, tz } : {}) })}`
        ),

    getScreenTime: () => fetchClient<ScreenTimeResponse>('/activity/screen-time'),

    getScreenTimeLikedPosts: (date: string, tz: string, page = 1) =>
        fetchClient<ActivityPostsResponse>(
            `/activity/screen-time/liked${buildQuery({ date, tz, page })}`
        ),

    getScreenTimeViewedPosts: (date: string, tz: string, page = 1) =>
        fetchClient<ActivityPostsResponse>(
            `/activity/screen-time/viewed${buildQuery({ date, tz, page })}`
        ),

    syncScreenTime: (seconds: number) =>
        fetchClient<ScreenTimeSyncResponse>('/activity/screen-time/sync', {
            method: 'POST',
            body: { seconds },
            silentAuth: true,
        }),
};

export default ActivityService;