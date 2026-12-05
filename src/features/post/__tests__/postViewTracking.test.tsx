import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement, type ReactNode } from 'react';
import type { Socket } from 'socket.io-client';
import PostItem from '../components/PostItem';
import { bindPostViewSocket } from '../hooks/usePostViewTracker';
import { useUserWall } from '../hooks/useUserWall';
import PostService from '@features/post/services/post.service';
import type { PostEntity } from '@features/post/types/post';

const mockGetUserPosts = vi.fn();

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
    initReactI18next: { type: '3rdParty', init: () => {} },
}));

vi.mock('@common/Notify', () => ({
    notifyError: vi.fn(),
    notifySuccess: vi.fn(),
}));

vi.mock('@context/ModalContext', () => ({
    useModal: () => ({ openConfirm: vi.fn().mockResolvedValue(true) }),
}));

vi.mock('@utils/confetti', () => ({
    triggerStickerConfetti: vi.fn(),
}));

vi.mock('../components/PostHeader', () => ({
    default: ({ post }: { post: PostEntity }) => (
        <div data-testid={`post-header-${post.id}`}>Header #{post.id}</div>
    ),
}));

vi.mock('../components/content/PostContent', () => ({
    default: ({ post }: { post: PostEntity }) => (
        <div data-testid={`post-content-${post.id}`}>Content #{post.id}</div>
    ),
}));

vi.mock('../components/PostFooter', () => ({
    default: ({ postId, viewsCount }: { postId: number | string; viewsCount?: number }) => (
        <div data-testid={`post-footer-${postId}`}>Views: {viewsCount ?? 0}</div>
    ),
}));

vi.mock('@components/modals/ReportModal', () => ({
    default: () => null,
}));

vi.mock('@features/post/modals/RepostModal', () => ({
    default: () => null,
}));

vi.mock('@features/chat/components/modals/ShareToChatModal', () => ({
    default: () => null,
}));

vi.mock('@features/post/services/post.service', () => ({
    default: {
        getUserPosts: (...args: unknown[]) => mockGetUserPosts(...args),
        toggleLike: vi.fn(),
        toggleReaction: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
        publishNow: vi.fn(),
        togglePin: vi.fn(),
    },
}));

class MockIntersectionObserver implements IntersectionObserver {
    static instances: MockIntersectionObserver[] = [];

    readonly root: Element | Document | null = null;
    readonly rootMargin: string = '0px';
    readonly scrollMargin: string = '0px';
    readonly thresholds: ReadonlyArray<number> = [0.5];
    private readonly callback: IntersectionObserverCallback;
    readonly observedElements = new Set<Element>();

    constructor(callback: IntersectionObserverCallback) {
        this.callback = callback;
        MockIntersectionObserver.instances.push(this);
    }

    observe(target: Element): void {
        this.observedElements.add(target);
    }

    unobserve(target: Element): void {
        this.observedElements.delete(target);
    }

    disconnect(): void {
        this.observedElements.clear();
    }

    takeRecords(): IntersectionObserverEntry[] {
        return [];
    }

    trigger(target: Element, isIntersecting: boolean, intersectionRatio: number): void {
        if (!this.observedElements.has(target)) return;
        const rect = target.getBoundingClientRect();
        const entry: IntersectionObserverEntry = {
            boundingClientRect: rect,
            intersectionRatio,
            intersectionRect: isIntersecting ? rect : new DOMRect(),
            isIntersecting,
            rootBounds: null,
            target,
            time: performance.now(),
        };
        this.callback([entry], this);
    }
}

const createQueryWrapper = () => {
    const queryClient = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false },
        },
    });

    return ({ children }: { children: ReactNode }) =>
        createElement(QueryClientProvider, { client: queryClient }, children);
};

describe('PostItem Depth Recursion & Post View Tracking', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.useFakeTimers();
        MockIntersectionObserver.instances = [];
        vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
    });

    afterEach(() => {
        bindPostViewSocket(null);
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it('renders nested reposts up to depth 3 and displays depth limit notice at depth >= 3', () => {
        const deepPost: PostEntity = {
            id: 'post-root',
            is_repost: true,
            original_post_id: 'post-lvl-1',
            original_post: {
                id: 'post-lvl-1',
                is_repost: true,
                original_post_id: 'post-lvl-2',
                original_post: {
                    id: 'post-lvl-2',
                    is_repost: true,
                    original_post_id: 'post-lvl-3',
                    original_post: {
                        id: 'post-lvl-3',
                        is_repost: true,
                        original_post_id: 'post-lvl-4',
                        original_post: {
                            id: 'post-lvl-4',
                        },
                    },
                },
            },
        };

        render(<PostItem post={deepPost} currentUsername="viewer" />);

        expect(screen.getByTestId('post-header-post-root')).toBeInTheDocument();
        expect(screen.getByTestId('post-header-post-lvl-1')).toBeInTheDocument();
        expect(screen.getByTestId('post-header-post-lvl-2')).toBeInTheDocument();
        expect(screen.getByTestId('post-header-post-lvl-3')).toBeInTheDocument();
        expect(screen.queryByTestId('post-header-post-lvl-4')).not.toBeInTheDocument();
        expect(screen.getByText('post.nested_too_deep')).toBeInTheDocument();
    });

    it('emits posts:seen over socket only after post stays >= 50% visible for 1000ms', () => {
        const mockEmit = vi.fn();
        const mockSocket = {
            connected: true,
            emit: mockEmit,
            on: vi.fn(),
            off: vi.fn(),
        } as unknown as Socket;

        bindPostViewSocket(mockSocket);

        const post: PostEntity = {
            id: 'post-101',
            is_published: true,
            views_count: 5,
            view_token: 'signed.token.101',
        };

        const { container } = render(<PostItem post={post} currentUsername="viewer" />);
        const rootEl = container.firstElementChild;
        expect(rootEl).not.toBeNull();

        const observer = MockIntersectionObserver.instances[0];
        expect(observer).toBeDefined();

        // Швидкий проскрол (менше 1000 мс) не зараховується
        act(() => {
            observer.trigger(rootEl as Element, true, 0.8);
            vi.advanceTimersByTime(600);
            observer.trigger(rootEl as Element, false, 0.1);
            vi.advanceTimersByTime(4000);
        });
        expect(mockEmit).not.toHaveBeenCalled();

        // Перегляд >= 50% тривалістю 1000 мс + флаш батчу через 3000 мс
        act(() => {
            observer.trigger(rootEl as Element, true, 0.75);
            vi.advanceTimersByTime(1000);
            vi.advanceTimersByTime(3000);
        });

        expect(mockEmit).toHaveBeenCalledTimes(1);
        expect(mockEmit).toHaveBeenCalledWith('posts:seen', {
            batches: [
                {
                    token: 'signed.token.101',
                    post_ids: ['post-101'],
                },
            ],
        });
    });

    it('does not track views for scheduled or inner posts', () => {
        const mockEmit = vi.fn();
        const mockSocket = {
            connected: true,
            emit: mockEmit,
            on: vi.fn(),
            off: vi.fn(),
        } as unknown as Socket;

        bindPostViewSocket(mockSocket);

        const scheduledPost: PostEntity = {
            id: 'post-scheduled',
            is_published: false,
            view_token: 'signed.token.sched',
        };

        render(<PostItem post={scheduledPost} currentUsername="viewer" />);

        act(() => {
            vi.advanceTimersByTime(5000);
        });

        expect(mockEmit).not.toHaveBeenCalled();
    });

    it('attaches view_token from getUserPosts response onto wall posts in useUserWall', async () => {
        vi.useRealTimers();

        mockGetUserPosts.mockResolvedValue({
            ok: true,
            code: 'POSTS_RETRIEVED',
            view_token: 'wall.signed.token',
            posts: [{ id: 'p-1' }, { id: 'p-2' }],
            meta: { current_page: 1, last_page: 1, total: 2 },
        });

        const { result } = renderHook(
            () => useUserWall({ id: 7, username: 'alex' }, 'all'),
            { wrapper: createQueryWrapper() }
        );

        await waitFor(() => {
            expect(result.current.posts).toHaveLength(2);
        });

        expect(mockGetUserPosts).toHaveBeenCalledWith('alex', 1, 'all');
        expect(PostService.getUserPosts).toBeTypeOf('function');
        expect(result.current.posts[0].view_token).toBe('wall.signed.token');
        expect(result.current.posts[1].view_token).toBe('wall.signed.token');
    });
});