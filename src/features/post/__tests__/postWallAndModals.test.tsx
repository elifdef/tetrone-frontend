import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import UserWall, { type UseUserWallResult, type WallProfileUser } from '../components/UserWall';
import WallHeader from '../components/WallHeader';
import WallPostList from '../components/WallPostList';
import AttachBar from '../components/AttachBar';
import MediaPreviews from '../components/MediaPreviews';
import YouTubePreviews from '../components/YouTubePreviews';
import ShareEntityModal from '@features/sharing/components/ShareEntityModal';
import PostService from '@features/post/services/post.service';
import { AuthContext, type AuthContextValue } from '@context/AuthContext';
import type { TipTapDoc } from '@/types/tiptap';

const mockUseUserWall = vi.fn();
const mockSuccess = vi.fn();
const mockError = vi.fn();

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, opts?: { count?: number }) =>
            opts?.count !== undefined ? `${key}:${opts.count}` : key,
    }),
    initReactI18next: { type: '3rdParty', init: () => {} },
}));

vi.mock('../hooks/useUserWall', () => ({
    useUserWall: (...args: unknown[]) => mockUseUserWall(...args),
}));

vi.mock('@/components/common/Notify', () => ({
    notifySuccess: (...args: unknown[]) => mockSuccess(...args),
    notifyError: (...args: unknown[]) => mockError(...args),
}));

vi.mock('@/services/sticker.service', () => ({
    default: {
        getMyPacks: () => ({
            onSuccess: (cb: (res: { packs: unknown[] }) => void) => {
                cb({ packs: [] });
                return { onError: () => ({}) };
            },
        }),
    },
}));

vi.mock('@/services/space.service', () => ({
    default: {
        getSpacesList: (params?: { tab?: string }) => ({
            onSuccess: (cb: (res: { spaces: unknown[] }) => void) => {
                const managed = [
                    {
                        username: 'dev_club',
                        name: 'Dev Club',
                        avatar: null,
                        is_member: true,
                        member_role: 'owner',
                        posting_rule: 'all',
                    },
                ];
                const member = [
                    {
                        username: 'dev_club',
                        name: 'Dev Club',
                        avatar: null,
                        is_member: true,
                        member_role: 'owner',
                        posting_rule: 'all',
                    },
                    {
                        username: 'member_space',
                        name: 'Member Space',
                        avatar: null,
                        is_member: true,
                        member_role: 'member',
                        posting_rule: 'all',
                    },
                    {
                        username: 'admin_only_space',
                        name: 'Admin Only Space',
                        avatar: null,
                        is_member: true,
                        member_role: 'member',
                        posting_rule: 'admins',
                    },
                ];
                cb({ spaces: params?.tab === 'my' ? member : managed });
                return { onError: () => ({}) };
            },
        }),
    },
}));

vi.mock('../components/CreatePostForm', () => ({
    default: ({ hasScheduledPosts }: { hasScheduledPosts?: boolean }) => (
        <div
            data-testid="create-post-form"
            data-has-scheduled={String(Boolean(hasScheduledPosts))}
        />
    ),
}));

vi.mock('../components/PostItem', () => ({
    default: ({
        post,
        isOwner,
    }: {
        post: { id: number | string };
        isOwner?: boolean;
    }) => (
        <div data-testid={`post-item-${post.id}`} data-owner={String(Boolean(isOwner))}>
            Post #{post.id}
        </div>
    ),
}));

vi.mock('@/components/post/PostItem', () => ({
    default: ({ post }: { post: { id: string | number } }) => (
        <div data-testid="repost-preview-item">Preview #{post.id}</div>
    ),
}));

const sampleRichDoc: TipTapDoc = {
    type: 'doc',
    content: [
        {
            type: 'paragraph',
            content: [
                { type: 'text', text: 'Крутий пост ', marks: [{ type: 'bold' }] },
                { type: 'customSticker', attrs: { id: 7, shortcode: 'fire' } },
            ],
        },
    ],
};

vi.mock('@/components/editor/SmartEditor', () => ({
    default: ({ onChange }: { onChange?: (doc: TipTapDoc) => void }) => (
        <button
            type="button"
            data-testid="mock-type-richtext"
            onClick={() => onChange?.(sampleRichDoc)}
        >
            Insert RichText
        </button>
    ),
}));

vi.mock('@common/InfiniteScrollList', () => ({
    default: ({
        itemsCount,
        emptyState,
        children,
    }: {
        itemsCount: number;
        emptyState?: React.ReactNode;
        children?: React.ReactNode;
    }) => <div data-testid="infinite-scroll">{itemsCount === 0 ? emptyState : children}</div>,
}));

vi.mock('../modals/EditPostModal', () => ({
    default: ({ isOpen, post }: { isOpen: boolean; post?: { id: number | string } }) =>
        isOpen ? <div data-testid="edit-post-modal">{post?.id}</div> : null,
}));

vi.mock('../components/content/ProcessingSkeleton', () => ({
    default: ({ type }: { type: string }) => <div data-testid="processing-skeleton">{type}</div>,
}));

vi.mock('@ui/VideoPlayer', () => ({
    default: ({ src }: { src: string }) => <div data-testid="yt-player">{src}</div>,
}));

vi.mock('@ui/FileTypeIcon', () => ({
    default: ({ fileName }: { fileName: string }) => <span>{fileName}</span>,
}));

const createDefaultWallState = (overrides: Partial<UseUserWallResult> = {}): UseUserWallResult => ({
    posts: [],
    countPosts: 0,
    isPageLoading: false,
    isLoadingMore: false,
    hasMore: false,
    loadMore: vi.fn(),
    isCreatingPost: false,
    pendingPostMeta: null,
    createPost: vi.fn(),
    editingPostId: null,
    startEditing: vi.fn(),
    cancelEditing: vi.fn(),
    saveEdit: vi.fn(),
    handleDelete: vi.fn(),
    handleRepostSuccess: vi.fn(),
    handlePublishNow: vi.fn(),
    handlePinToggle: vi.fn(),
    ...overrides,
});

describe('UserWall, Attachment Controls & RepostModal', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseUserWall.mockReturnValue(createDefaultWallState());
    });

    const renderWallWithAuth = (
        profileUser: WallProfileUser,
        isOwnProfile = false,
        authUser: { id: number; username: string } | null = { id: 1, username: 'viewer' }
    ) => {
        const authContextValue = { user: authUser } as unknown as AuthContextValue;
        return render(
            <AuthContext.Provider value={authContextValue}>
                <UserWall profileUser={profileUser} isOwnProfile={isOwnProfile} />
            </AuthContext.Provider>
        );
    };

    it('enforces private profile access, wall posting permissions, and scheduled tab switching', () => {
        const { container, unmount } = renderWallWithAuth(
            { id: 2, username: 'hidden_user', is_private: true },
            false
        );
        expect(container.firstChild).toBeNull();
        unmount();

        mockUseUserWall.mockReturnValue(
            createDefaultWallState({
                posts: [
                    { id: 10, is_published: true },
                    { id: 11, is_published: false },
                ],
                countPosts: 2,
            })
        );

        renderWallWithAuth(
            {
                id: 1,
                username: 'viewer',
                is_private: true,
                permissions: { can_post_on_wall: true },
            },
            true
        );

        expect(screen.getByTestId('create-post-form')).toHaveAttribute('data-has-scheduled', 'true');
        expect(screen.getByTestId('post-item-10')).toHaveAttribute('data-owner', 'true');

        fireEvent.click(screen.getByRole('button', { name: /wall\.scheduled/i }));
        expect(mockUseUserWall).toHaveBeenLastCalledWith(
            expect.objectContaining({ username: 'viewer' }),
            'scheduled'
        );
    });

    it('handles WallHeader, WallPostList, AttachBar, MediaPreviews, and YouTubePreviews interactions', () => {
        const onToggleScheduled = vi.fn();
        const onAddPoll = vi.fn();
        const onToggleFlag = vi.fn();
        const onUpdateMediaMeta = vi.fn();
        const onToggleYt = vi.fn();

        render(
            <>
                <WallHeader
                    postsCount={5}
                    showScheduled={false}
                    onToggleScheduled={onToggleScheduled}
                />
                <WallPostList
                    posts={[{ id: 90 }]}
                    authUser={{ id: 1, username: 'alice' }}
                    profileUser={{ id: 2, username: 'bob' }}
                />
                <AttachBar onFileSelect={vi.fn()} onAddPoll={onAddPoll} hasPoll={false} />
                <MediaPreviews
                    previews={[
                        {
                            id: 1,
                            url: 'https://cdn.example.com/pic.jpg',
                            name: 'pic.jpg',
                            type: 'image/jpeg',
                            is_spoiler: false,
                            is_nsfw: false,
                        },
                        {
                            url: 'blob:audio',
                            name: 'demo_song.mp3',
                            type: 'audio/mpeg',
                            size: 1024,
                        },
                    ]}
                    onRemove={vi.fn()}
                    onToggleFlag={onToggleFlag}
                    onUpdateMediaMeta={onUpdateMediaMeta}
                />
                <YouTubePreviews
                    youtubeLinks={[
                        { id: 1, videoId: 'abc12345678' },
                        { id: 2, videoId: 'xyz98765432' },
                    ]}
                    removedPreviews={['xyz98765432']}
                    onToggle={onToggleYt}
                />
            </>
        );

        expect(screen.getByText('entities.post:5')).toBeInTheDocument();
        expect(screen.getByTestId('post-item-90')).toHaveAttribute('data-owner', 'false');

        fireEvent.click(screen.getByRole('button', { name: 'action.attach' }));
        fireEvent.click(screen.getByText('poll.add_poll'));
        expect(onAddPoll).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByTitle('post.media_settings'));
        fireEvent.click(screen.getByText('post.add_spoiler'));
        expect(onToggleFlag).toHaveBeenCalledWith(0, 'is_spoiler', false);

        fireEvent.click(screen.getByTitle('post.media_rename'));
        const renameInput = screen.getByDisplayValue('demo_song');
        fireEvent.change(renameInput, { target: { value: 'Final Master' } });
        fireEvent.keyDown(renameInput, { key: 'Enter' });
        expect(onUpdateMediaMeta).toHaveBeenCalledWith(1, { custom_title: 'Final Master' });

        const checkboxes = screen.getAllByRole('checkbox');
        expect(checkboxes[0]).toBeChecked();
        expect(checkboxes[1]).not.toBeChecked();
        fireEvent.click(checkboxes[0]);
        expect(onToggleYt).toHaveBeenCalledWith('abc12345678');
    });

    it('submits rich-text repost via RepostModal and handles backend error without closing', async () => {
        const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        const authContextValue = {
            user: { username: 'andrii', first_name: 'Андрій', last_name: 'Берник', avatar: null },
            isAuthenticated: true,
        } as unknown as AuthContextValue;

        const createSpy = vi
            .spyOn(PostService, 'create')
            .mockResolvedValueOnce({ ok: false, code: 'ERR_FORBIDDEN' } as never)
            .mockResolvedValueOnce({ ok: true, code: 'POST_CREATED', post: { id: 'rep_2' } } as never);

        const onClose = vi.fn();
        const onRepostSuccess = vi.fn();

        render(
            <AuthContext.Provider value={authContextValue}>
                <QueryClientProvider client={queryClient}>
                    <ShareEntityModal
                        isOpen={true}
                        onClose={onClose}
                        initialTab="wall"
                        post={{ id: 'orig_99' }}
                        onRepostSuccess={onRepostSuccess}
                    />
                </QueryClientProvider>
            </AuthContext.Provider>
        );

        fireEvent.click(screen.getByText('post.repost_submit'));
        await waitFor(() => expect(mockError).toHaveBeenCalled());
        expect(onClose).not.toHaveBeenCalled();

        fireEvent.click(screen.getByTestId('mock-type-richtext'));
        fireEvent.click(screen.getByRole('checkbox'));
        fireEvent.click(screen.getByText('post.repost_submit'));

        await waitFor(() => {
            expect(createSpy).toHaveBeenLastCalledWith({
                payload: { text: sampleRichDoc },
                original_post_id: 'orig_99',
                author_username: 'andrii',
                target_username: null,
                can_comment: false,
            });
        });
        expect(onRepostSuccess).toHaveBeenCalledWith({ id: 'rep_2' });
        expect(onClose).toHaveBeenCalled();
    });

    it('shares a non-post entity to a member space wall as the regular user', async () => {
        const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        const authContextValue = {
            user: { username: 'andrii', first_name: 'Андрій', last_name: 'Берник', avatar: null },
            isAuthenticated: true,
        } as unknown as AuthContextValue;

        const createSpy = vi
            .spyOn(PostService, 'create')
            .mockResolvedValueOnce({ ok: true, code: 'POST_CREATED', post: { id: 'shared_1' } } as never);

        const onClose = vi.fn();

        render(
            <AuthContext.Provider value={authContextValue}>
                <QueryClientProvider client={queryClient}>
                    <ShareEntityModal
                        isOpen={true}
                        onClose={onClose}
                        initialTab="wall"
                        shareable={{ type: 'space', id: 'target_space' }}
                        wallPreview={<div>Shared space preview</div>}
                    />
                </QueryClientProvider>
            </AuthContext.Provider>
        );

        const targetSelect = await screen.findByLabelText('post.share_target_label');
        expect(screen.getByText(/Member Space/)).toBeInTheDocument();
        expect(screen.queryByText(/Admin Only Space/)).not.toBeInTheDocument();

        fireEvent.change(targetSelect, { target: { value: 'member_space' } });
        fireEvent.click(screen.getByText('post.share_to_wall_submit'));

        await waitFor(() => {
            expect(createSpy).toHaveBeenCalledWith({
                payload: null,
                author_username: 'andrii',
                target_username: 'member_space',
                can_comment: true,
                shareable_type: 'space',
                shareable_id: 'target_space',
            });
        });
        expect(onClose).toHaveBeenCalled();
    });

    it('allows selecting a managed space identity and clears it when switching back to own wall', async () => {
        const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        const authContextValue = {
            user: { username: 'andrii', first_name: 'Андрій', last_name: 'Берник', avatar: null },
            isAuthenticated: true,
        } as unknown as AuthContextValue;

        const createSpy = vi
            .spyOn(PostService, 'create')
            .mockResolvedValue({ ok: true, code: 'POST_CREATED', post: { id: 'rep_space' } } as never);

        render(
            <AuthContext.Provider value={authContextValue}>
                <QueryClientProvider client={queryClient}>
                    <ShareEntityModal
                        isOpen={true}
                        onClose={vi.fn()}
                        initialTab="wall"
                        post={{ id: 'orig_77' }}
                    />
                </QueryClientProvider>
            </AuthContext.Provider>
        );

        const targetSelect = (await screen.findByLabelText('post.share_target_label')) as HTMLSelectElement;
        const identityButton = screen.getByTitle('editor.write_as');
        fireEvent.click(identityButton);
        fireEvent.click(screen.getByText('Dev Club', { selector: 'span' }));

        expect(targetSelect.value).toBe('dev_club');
        fireEvent.click(screen.getByText('post.repost_submit'));

        await waitFor(() => {
            expect(createSpy).toHaveBeenLastCalledWith({
                payload: null,
                original_post_id: 'orig_77',
                author_username: 'dev_club',
                target_username: 'dev_club',
                can_comment: true,
            });
        });

        fireEvent.change(targetSelect, { target: { value: '' } });
        fireEvent.click(screen.getByText('post.repost_submit'));

        await waitFor(() => {
            expect(createSpy).toHaveBeenLastCalledWith({
                payload: null,
                original_post_id: 'orig_77',
                author_username: 'andrii',
                target_username: null,
                can_comment: true,
            });
        });
    });
});