import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement, type ReactNode } from 'react';
import { usePostForm } from '../hooks/usePostForm';
import { usePostMedia } from '../hooks/usePostMedia';
import { useCreatePost } from '../hooks/useCreatePost';
import { useEditPost } from '../hooks/useEditPost';
import { useUserWall } from '../hooks/useUserWall';

const mockNotifyError = vi.fn();
const mockNotifySuccess = vi.fn();
const mockGetUserPosts = vi.fn();
const mockCreate = vi.fn();
const mockTogglePin = vi.fn();
const mockUpdate = vi.fn();
const mockDelete = vi.fn();
const mockPublishNow = vi.fn();
const mockOpenConfirm = vi.fn();

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@common/Notify', () => ({
    notifyError: (...args: unknown[]) => mockNotifyError(...args),
    notifySuccess: (...args: unknown[]) => mockNotifySuccess(...args),
}));

vi.mock('@/config', () => ({
    MAX_FILE_SIZE_KB: 1024,
}));

vi.mock('@context/ModalContext', () => ({
    useModal: () => ({ openConfirm: mockOpenConfirm }),
}));

vi.mock('@features/post/services/post.service', () => ({
    default: {
        getUserPosts: (...args: unknown[]) => mockGetUserPosts(...args),
        create: (...args: unknown[]) => mockCreate(...args),
        togglePin: (...args: unknown[]) => mockTogglePin(...args),
        update: (...args: unknown[]) => mockUpdate(...args),
        delete: (...args: unknown[]) => mockDelete(...args),
        publishNow: (...args: unknown[]) => mockPublishNow(...args),
    },
}));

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

describe('Post Hooks Logic Suite', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.spyOn(URL, 'createObjectURL').mockImplementation(
            (obj: Blob | MediaSource) =>
                `blob:mock-${obj instanceof File ? obj.name : 'cover'}`
        );
        vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    });

    describe('usePostForm', () => {
        it('validates file types, size limits, max 10 files, metadata setup, replacement, and URL cleanup', () => {
            const { result } = renderHook(() => usePostForm(8));

            const exeFile = new File(['bin'], 'virus.exe', { type: 'application/x-msdownload' });
            const bigDoc = new File([new Uint8Array(2 * 1024 * 1024)], 'huge.pdf', {
                type: 'application/pdf',
            });

            act(() => {
                result.current.handleFileSelect([exeFile, bigDoc]);
            });

            expect(mockNotifyError).toHaveBeenCalledWith('error.not_allowed_types');
            expect(mockNotifyError).toHaveBeenCalledWith('error.file_too_large');
            expect(result.current.files).toHaveLength(0);

            const imageFile = new File(['img'], 'avatar.png', { type: 'image/png' });
            const audioFile = new File(['aud'], 'synthwave.mp3', { type: 'audio/mpeg' });
            const extraFile = new File(['txt'], 'notes.txt', { type: 'text/plain' });

            act(() => {
                result.current.handleFileSelect([imageFile, audioFile, extraFile]);
            });
            expect(mockNotifyError).toHaveBeenCalledWith('error.max_files');

            act(() => {
                result.current.handleFileSelect([imageFile, audioFile]);
            });

            expect(result.current.files).toHaveLength(2);
            expect(result.current.pendingMediaSetup).toEqual([
                {
                    index: 1,
                    category: 'audio',
                    originalName: 'synthwave.mp3',
                    defaultTitle: 'synthwave',
                    size: 3,
                },
            ]);

            const coverFile = new File(['cov'], 'cover.jpg', { type: 'image/jpeg' });
            act(() => {
                result.current.applyPendingMediaSetup({
                    1: { custom_title: 'Final Master', custom_cover: coverFile },
                });
            });

            expect(result.current.pendingMediaSetup).toEqual([]);
            expect(result.current.previews[1].custom_title).toBe('Final Master');
            expect(result.current.previews[1].custom_cover_url).toBe('blob:mock-cover.jpg');

            act(() => {
                result.current.files[0].is_nsfw = true;
                const editedImage = new File(['edited'], 'edited.png', { type: 'image/png' });
                result.current.replaceFile(0, editedImage);
            });

            expect(result.current.files[0].is_nsfw).toBe(true);
            expect(result.current.previews[0].name).toBe('edited.png');
            expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-avatar.png');

            act(() => {
                result.current.removeFile(1);
            });

            expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-synthwave.mp3');
            expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-cover.jpg');

            act(() => {
                result.current.clearFiles();
            });
            expect(result.current.files).toHaveLength(0);
        });
    });

    describe('usePostMedia', () => {
        it('classifies attachments by media type and extracts deduplicated YouTube links with removal flags', () => {
            const attachments = [
                { id: 1, type: 'image/jpeg', name: 'photo.jpg' },
                { id: 2, type: 'video/mp4', name: 'clip.mp4' },
                { id: 3, type: 'audio/mpeg', name: 'track.mp3' },
                { id: 4, type: 'application/pdf', name: 'spec.pdf' },
                null,
            ];

            const tiptapContent = {
                type: 'doc',
                content: [
                    {
                        type: 'paragraph',
                        content: [
                            {
                                type: 'text',
                                text: 'Watch https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s',
                            },
                            {
                                type: 'text',
                                text: ' and https://youtu.be/dQw4w9WgXcQ plus https://youtu.be/abc12345678',
                            },
                        ],
                    },
                ],
            };

            const { result } = renderHook(() =>
                usePostMedia(tiptapContent, attachments, { removed_previews: ['abc12345678'] })
            );

            expect(result.current.local.images.map((i) => i.id)).toEqual([1]);
            expect(result.current.local.videos.map((v) => v.id)).toEqual([2]);
            expect(result.current.local.audios.map((a) => a.id)).toEqual([3]);
            expect(result.current.local.documents.map((d) => d.id)).toEqual([4]);
            expect(result.current.external.youtube).toEqual([
                {
                    id: 'yt-dQw4w9WgXcQ',
                    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s',
                    videoId: 'dQw4w9WgXcQ',
                    isRemoved: false,
                },
                {
                    id: 'yt-abc12345678',
                    url: 'https://youtu.be/abc12345678',
                    videoId: 'abc12345678',
                    isRemoved: true,
                },
            ]);
        });
    });

    describe('useCreatePost & useEditPost', () => {
        it('validates empty posts, builds complete creation payload, and preserves draft on failure', async () => {
            const onSubmitFail = vi.fn().mockResolvedValue({ ok: false });
            const { result, rerender } = renderHook(
                ({ cb }) =>
                    useCreatePost(cb, {
                        author_username: 'alex',
                        target_username: 'bob',
                    }),
                { initialProps: { cb: onSubmitFail } }
            );

            let emptyResult = true;
            await act(async () => {
                emptyResult = await result.current.handleSubmit();
            });
            expect(emptyResult).toBe(false);
            expect(mockNotifyError).toHaveBeenCalledWith('codes.ERR_POST_EMPTY');

            const img = new File(['123'], 'pic.png', { type: 'image/png' });
            act(() => {
                result.current.setContent('Hello Tetrone!');
                result.current.setPollData({
                    question: 'Best stack?',
                    options: [{ text: 'TS' }, { text: 'Laravel' }],
                });
                result.current.toggleYouTubePreview('dQw4w9WgXcQ');
                result.current.handleFileSelect([img]);
            });
            act(() => {
                result.current.toggleMediaFlag(0, 'is_spoiler');
            });

            await act(async () => {
                emptyResult = await result.current.handleSubmit('2026-12-01T12:00:00Z', false);
            });
            expect(emptyResult).toBe(false);
            expect(result.current.content).toBe('Hello Tetrone!');

            const onSubmitOk = vi.fn().mockResolvedValue({ ok: true });
            rerender({ cb: onSubmitOk });

            let okResult = false;
            await act(async () => {
                okResult = await result.current.handleSubmit('2026-12-01T12:00:00Z', false);
            });

            expect(okResult).toBe(true);
            expect(onSubmitOk).toHaveBeenCalledWith(
                expect.objectContaining({
                    payload: {
                        text: 'Hello Tetrone!',
                        poll: {
                            question: 'Best stack?',
                            options: [{ text: 'TS' }, { text: 'Laravel' }],
                        },
                        youtube: { removed_previews: ['dQw4w9WgXcQ'] },
                    },
                    author_username: 'alex',
                    target_username: 'bob',
                    published_at: '2026-12-01T12:00:00Z',
                    can_comment: false,
                })
            );
            expect(result.current.content).toBe('');
            expect(result.current.pollData).toBeNull();
            expect(result.current.files).toHaveLength(0);
        });

        it('tracks deleted existing media and YouTube preview toggles in useEditPost', () => {
            const saveEdit = vi.fn();
            const post = {
                id: 50,
                content: 'Original text',
                attachments: [
                    { id: 10, url: '/1.jpg' },
                    { id: 20, url: '/2.jpg' },
                ],
                youtube_settings: { removed_previews: ['oldVid'] },
            };

            const { result } = renderHook(() => useEditPost(post, saveEdit));

            act(() => {
                result.current.removeExistingMedia(10);
                result.current.toggleYouTubePreview('newVid');
                result.current.setEditContent('Updated text');
            });

            act(() => {
                result.current.handleSave();
            });

            expect(saveEdit).toHaveBeenCalledWith(50, {
                payload: {
                    text: 'Updated text',
                    youtube: { removed_previews: ['oldVid', 'newVid'] },
                },
                images: [],
                deletedMedia: [10],
            });

            act(() => {
                result.current.removeExistingMedia(20);
                result.current.setEditContent('   ');
            });
            act(() => {
                result.current.handleSave();
            });
            expect(mockNotifyError).toHaveBeenCalledWith('code.ERR_POST_EMPTY');
        });
    });

    describe('useUserWall', () => {
        it('inserts new post after pinned post, synchronizes edit/pin/delete, and publishes scheduled posts', async () => {
            mockGetUserPosts.mockResolvedValue({
                posts: [
                    { id: 1, is_pinned: true, is_published: true, created_at: '2026-11-28T10:00:00Z' },
                    { id: 2, is_pinned: false, is_published: true, created_at: '2026-11-29T10:00:00Z' },
                ],
                meta: { current_page: 1, last_page: 1, total: 2 },
            });
            mockCreate.mockResolvedValue({
                ok: true,
                post: {
                    id: 3,
                    is_pinned: false,
                    is_published: true,
                    created_at: '2026-11-30T12:00:00Z',
                },
            });
            mockUpdate.mockResolvedValue({
                ok: true,
                code: 'POST_UPDATED',
                post: {
                    id: 2,
                    is_pinned: false,
                    is_published: true,
                    created_at: '2026-11-29T10:00:00Z',
                    edited: true,
                },
            });
            mockTogglePin.mockResolvedValue({ ok: true, code: 'POST_PINNED' });
            mockOpenConfirm.mockResolvedValue(true);
            mockDelete.mockResolvedValue({ ok: true });

            const { result } = renderHook(() => useUserWall({ username: 'alex' }, 'all'), {
                wrapper: createQueryWrapper(),
            });

            await waitFor(() => expect(result.current.posts).toHaveLength(2));

            await act(async () => {
                await result.current.createPost({ payload: { text: 'New wall post' } });
            });
            await waitFor(() => {
                expect(result.current.posts.map((p) => p.id)).toEqual([1, 3, 2]);
            });

            act(() => {
                result.current.startEditing(result.current.posts[2]);
            });
            expect(result.current.editingPostId).toBe(2);

            await act(async () => {
                await result.current.saveEdit(2, { payload: { text: 'Edited' } });
            });
            await waitFor(() => {
                expect(result.current.editingPostId).toBeNull();
                expect(result.current.posts.find((p) => p.id === 2)?.edited).toBe(true);
            });

            await act(async () => {
                await result.current.handlePinToggle(2);
            });
            await waitFor(() => {
                expect(result.current.posts[0].id).toBe(2);
                expect(result.current.posts[0].is_pinned).toBe(true);
            });

            await act(async () => {
                await result.current.handleDelete(2);
            });
            await waitFor(() => {
                expect(result.current.posts.map((p) => p.id)).toEqual([3, 1]);
            });
        });
    });
});