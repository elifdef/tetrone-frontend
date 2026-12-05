import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import ActivityPage from '@/pages/ActivityPage';
import ActivityService from '@features/activity/service/activity.service';
import CommentService from '@/services/comment.service';
import PostService from '@features/post/services/post.service';
import { formatScreenTime } from '@features/activity/utils/formatScreenTime';
import { ModalContext, type ModalContextValue } from '@/app/providers/modal-context';
import type { ApiErrorResponse, ApiRequestHandle, ApiResponse } from '@/types/api';

const mockT = (key: string, opts?: Record<string, unknown>) => {
    if (opts && 'count' in opts) {
        return `${opts.count} ${key}`;
    }
    if (opts && 'date' in opts) {
        return `${key}:${opts.date}`;
    }
    return key;
};
const mockI18n = { language: 'uk' };

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: mockT,
        i18n: mockI18n,
    }),
    initReactI18next: { type: '3rdParty', init: () => {} },
}));

vi.mock('@/hooks/usePageTitle', () => ({
    usePageTitle: vi.fn(),
}));

vi.mock('@/hooks/useDateFormatter', () => ({
    useDateFormatter: () => (date: string) => date,
}));

vi.mock('@/hooks/useIntersectionObserver', () => ({
    useIntersectionObserver: () => ({ current: null }),
}));

vi.mock('@/components/common/Notify', () => ({
    notifyError: vi.fn(),
    notifySuccess: vi.fn(),
}));

vi.mock('@features/post/components/PostItem', () => ({
    default: ({
        post,
        onLikeToggle,
        onDelete,
    }: {
        post: { id: string | number; title?: string };
        onLikeToggle?: (postId: string | number, isLiked?: boolean) => void;
        onDelete?: (postId: string | number) => void;
    }) => (
        <div data-testid={`post-item-${post.id}`}>
            <span>{post.title || `Post #${post.id}`}</span>
            {onLikeToggle && (
                <button type="button" onClick={() => onLikeToggle(post.id, false)}>
                    unlike-{post.id}
                </button>
            )}
            {onDelete && (
                <button type="button" onClick={() => onDelete(post.id)}>
                    delete-post-{post.id}
                </button>
            )}
        </div>
    ),
}));

function LocationSpy() {
    const location = useLocation();
    return <div data-testid="router-search">{location.search}</div>;
}

function mockHandle<T extends object>(data: T, isError = false): ApiRequestHandle<T> {
    const response = {
        ...data,
        status: isError ? 400 : 200,
        ok: !isError,
    } as ApiResponse<T>;

    const handle: ApiRequestHandle<T> = {
        onSuccess(cb) {
            if (!isError) cb(response);
            return handle;
        },
        onError(cb) {
            if (isError) cb(response as unknown as ApiErrorResponse);
            return handle;
        },
        onFinally(cb) {
            cb();
            return handle;
        },
        then(onfulfilled, onrejected) {
            return Promise.resolve(response).then(onfulfilled, onrejected);
        },
        catch(onrejected) {
            return Promise.resolve(response).catch(onrejected);
        },
        finally(onfinally) {
            return Promise.resolve(response).finally(onfinally);
        },
        [Symbol.toStringTag]: 'Promise',
    };

    return handle;
}

const defaultModalValue: ModalContextValue = {
    openConfirm: vi.fn().mockResolvedValue(true),
    openPrompt: vi.fn().mockResolvedValue(null),
    openPassword: vi.fn().mockResolvedValue(null),
    openCustom: vi.fn().mockResolvedValue(undefined),
    closeModal: vi.fn(),
};

function renderActivityPage(initialEntry = '/activity', modalOverride?: Partial<ModalContextValue>) {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    return render(
        <QueryClientProvider client={queryClient}>
            <ModalContext.Provider value={{ ...defaultModalValue, ...modalOverride }}>
                <MemoryRouter initialEntries={[initialEntry]}>
                    <Routes>
                        <Route
                            path="/activity"
                            element={
                                <>
                                    <ActivityPage />
                                    <LocationSpy />
                                </>
                            }
                        />
                    </Routes>
                </MemoryRouter>
            </ModalContext.Provider>
        </QueryClientProvider>
    );
}

describe('Activity Module', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        vi.spyOn(ActivityService, 'getCounts').mockReturnValue(
            mockHandle({
                code: 'ACTIVITY_COUNTS_RETRIEVED',
                counts: {
                    likes: 2,
                    viewed: 3,
                    comments: 1,
                    reposts: 1,
                    voted_polls: 1,
                },
            })
        );

        vi.spyOn(ActivityService, 'getLikedPosts').mockReturnValue(
            mockHandle({
                code: 'LIKED_POSTS_RETRIEVED',
                posts: [
                    { id: 'post-1', title: 'First Liked Post' },
                    { id: 'post-2', title: 'Second Liked Post' },
                ],
                meta: { current_page: 1, last_page: 1, per_page: 10, total: 2 },
            })
        );

        vi.spyOn(ActivityService, 'getViewedPosts').mockReturnValue(
            mockHandle({
                code: 'VIEWED_POSTS_RETRIEVED',
                posts: [{ id: 'viewed-1', title: 'Viewed History Post' }],
                meta: { current_page: 1, last_page: 1, per_page: 10, total: 1 },
            })
        );

        vi.spyOn(ActivityService, 'getMyComments').mockReturnValue(
            mockHandle({
                code: 'COMMENTS_RETRIEVED',
                comments: [
                    {
                        id: 'comment-uuid-1',
                        post_id: 'post-99',
                        parent_id: null,
                        content: 'My test comment text',
                        created_at: '2026-11-24T12:00:00Z',
                        likes_count: 0,
                        is_liked: false,
                        post: {
                            id: 'post-99',
                            author: {
                                username: 'space_dev',
                                name: 'Dev Space',
                                avatar: null,
                            },
                        },
                    },
                ],
                meta: { current_page: 1, last_page: 1, per_page: 10, total: 1 },
            })
        );

        vi.spyOn(ActivityService, 'getMyReposts').mockReturnValue(
            mockHandle({
                code: 'REPOSTS_RETRIEVED',
                posts: [{ id: 'repost-1', title: 'My Reposted Post' }],
                meta: { current_page: 1, last_page: 1, per_page: 10, total: 1 },
            })
        );

        vi.spyOn(ActivityService, 'getVotedPolls').mockReturnValue(
            mockHandle({
                code: 'VOTED_POLLS_RETRIEVED',
                posts: [{ id: 'poll-post-1', title: 'Poll Question Post' }],
                meta: { current_page: 1, last_page: 1, per_page: 10, total: 1 },
            })
        );

        vi.spyOn(ActivityService, 'getScreenTime').mockReturnValue(
            mockHandle({
                code: 'SCREEN_TIME_RETRIEVED',
                time: {
                    total_active_seconds: 9500,
                    history: [
                        { date: '2026-11-24', seconds: 3725 },
                        { date: '2026-11-23', seconds: 5775 },
                    ],
                },
            })
        );
    });

    it('renders liked posts by default and decrements counter on unlike', async () => {
        renderActivityPage();

        expect(await screen.findByText('First Liked Post')).toBeInTheDocument();
        expect(screen.getByText('Second Liked Post')).toBeInTheDocument();
        expect(screen.getByText('(2)')).toBeInTheDocument();

        fireEvent.click(screen.getByText('unlike-post-1'));

        await waitFor(() => {
            expect(screen.queryByText('First Liked Post')).not.toBeInTheDocument();
        });
        expect(screen.getAllByText('(1)').length).toBeGreaterThan(0);
    });

    it('renders viewed posts tab', async () => {
        renderActivityPage('/activity?tab=viewed');

        expect(await screen.findByText('Viewed History Post')).toBeInTheDocument();
        expect(ActivityService.getViewedPosts).toHaveBeenCalledWith(1, null, expect.any(String));
    });

    it('redirects from stats date click to likes tab with date in URL and preserves date across tabs', async () => {
        renderActivityPage('/activity?tab=stats');

        const dateButton = await screen.findByText('2026-11-24');
        fireEvent.click(dateButton);

        await waitFor(() => {
            expect(screen.getByTestId('router-search')).toHaveTextContent(
                '?tab=likes&date=2026-11-24'
            );
        });
        expect(ActivityService.getLikedPosts).toHaveBeenLastCalledWith(
            1,
            '2026-11-24',
            expect.any(String)
        );

        fireEvent.click(screen.getByText('common.viewed'));
        await waitFor(() => {
            expect(screen.getByTestId('router-search')).toHaveTextContent(
                '?tab=viewed&date=2026-11-24'
            );
        });
        expect(ActivityService.getViewedPosts).toHaveBeenLastCalledWith(
            1,
            '2026-11-24',
            expect.any(String)
        );

        fireEvent.click(screen.getByText('activity.stats.title'));
        await waitFor(() => {
            expect(screen.getByTestId('router-search')).toHaveTextContent(
                '?tab=stats&date=2026-11-24'
            );
        });
        expect(screen.getByText('activity.stats.date_time:2026-11-24')).toBeInTheDocument();
        expect(
            screen.getAllByText(
                '1 common.hours_short 2 common.minutes_short 5 common.seconds_short'
            )
        ).toHaveLength(2);
    });

    it('deletes a comment using comment.id on the comments tab', async () => {
        const deleteSpy = vi
            .spyOn(CommentService, 'delete')
            .mockReturnValue(mockHandle({ code: 'COMMENT_DELETED' }));

        renderActivityPage('/activity?tab=comments');

        expect(await screen.findByText('My test comment text')).toBeInTheDocument();
        expect(screen.getByText('Dev Space')).toBeInTheDocument();

        fireEvent.click(screen.getByTitle('action.delete'));

        await waitFor(() => {
            expect(deleteSpy).toHaveBeenCalledWith('comment-uuid-1');
            expect(screen.queryByText('My test comment text')).not.toBeInTheDocument();
        });
    });

    it('deletes a repost via PostService.delete on the reposts tab', async () => {
        const deletePostSpy = vi
            .spyOn(PostService, 'delete')
            .mockReturnValue(mockHandle({ code: 'POST_DELETED' }));

        renderActivityPage('/activity?tab=reposts');

        expect(await screen.findByText('My Reposted Post')).toBeInTheDocument();

        fireEvent.click(screen.getByText('delete-post-repost-1'));

        await waitFor(() => {
            expect(deletePostSpy).toHaveBeenCalledWith('repost-1');
            expect(screen.queryByText('My Reposted Post')).not.toBeInTheDocument();
        });
    });

    it('formats durations spanning days and years', () => {
        expect(formatScreenTime(172800 + 3600 + 120 + 5, mockT as never)).toBe(
            '2 entities.day 1 common.hours_short 2 common.minutes_short 5 common.seconds_short'
        );
        expect(formatScreenTime(31536000 + 86400 * 3, mockT as never)).toBe(
            '1 entities.year 3 entities.day 0 common.hours_short 0 common.minutes_short 0 common.seconds_short'
        );
    });
});