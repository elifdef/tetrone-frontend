import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import PostHeader from '../components/PostHeader';
import PostFooter from '../components/PostFooter';
import PostGallery from '../components/content/PostGallery';
import PostVideos from '../components/content/PostVideos';
import PostAudios from '../components/content/PostAudios';
import PostDocuments from '../components/content/PostDocuments';
import AudioTrack from '@ui/AudioTrack';
import ProcessingSkeleton from '../components/content/ProcessingSkeleton';
import { AudioContext, type AudioContextValue } from '@context/AudioContext';

const mockNavigate = vi.fn();
const socketListeners: Record<string, Array<(payload: unknown) => void>> = {};

vi.mock('react-router', async () => {
    const actual = await vi.importActual<typeof import('react-router')>('react-router');
    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
    initReactI18next: { type: '3rdParty', init: () => {} },
}));

vi.mock('@hooks/useDateFormatter', () => ({
    useDateFormatter: () => () => '30 Nov 2026',
}));

vi.mock('@context/SocketContext', () => ({
    useSocket: () => ({
        socket: {
            on: (event: string, cb: (payload: unknown) => void) => {
                socketListeners[event] = socketListeners[event] || [];
                socketListeners[event].push(cb);
            },
            off: (event: string, cb: (payload: unknown) => void) => {
                socketListeners[event] = (socketListeners[event] || []).filter((fn) => fn !== cb);
            },
        },
    }),
}));

vi.mock('@components/editor/StickerPicker', () => ({
    default: ({ onSelect }: { onSelect: (sticker: { id: number; url: string }) => void }) => (
        <button
            type="button"
            data-testid="pick-sticker"
            onClick={() => onSelect({ id: 99, url: '/sticker.png' })}
        >
            Pick
        </button>
    ),
}));

vi.mock('@components/debug/PostAttachmentsDebugList', () => ({
    default: () => null,
}));

vi.mock('@ui/Avatar', () => ({
    default: ({ user }: { user?: { username?: string } | null }) => (
        <div data-testid="avatar">{user?.username || ''}</div>
    ),
}));

vi.mock('@ui/UserDisplayName', () => ({
    default: ({ user }: { user?: { first_name?: string | null; username?: string } | null }) => (
        <span>{user?.first_name || user?.username || ''}</span>
    ),
}));

vi.mock('@common/RichText', () => ({
    default: ({ text }: { text: unknown }) => <span>{String(text ?? '')}</span>,
}));

vi.mock('@ui/VideoPlayer', () => ({
    default: ({ src, provider }: { src: string; provider?: string }) => (
        <div data-testid="video-player" data-provider={provider || 'local'}>
            {src}
        </div>
    ),
}));

vi.mock('@ui/FileTypeIcon', () => ({
    default: ({ fileName }: { fileName: string }) => <span data-testid="file-icon">{fileName}</span>,
}));

describe('Post Presentation & Media Components', () => {
    const playTrack = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
        Object.keys(socketListeners).forEach((key) => delete socketListeners[key]);
    });

    it('renders PostHeader space attribution, edited badge, and owner/scheduled actions', () => {
        const onEdit = vi.fn();
        const onDelete = vi.fn();
        const onPinToggle = vi.fn();
        const onPublishNow = vi.fn();

        const { rerender } = render(
            <MemoryRouter>
                <PostHeader
                    post={{
                        id: 102,
                        author_type: 'space',
                        author: { username: 'dev_club', name: 'Dev Club' },
                        creator: { username: 'alex', first_name: 'Alex' },
                        is_pinned: false,
                        created_at: '2026-11-30T10:00:00Z',
                        updated_at: '2026-11-30T11:00:00Z',
                    }}
                    currentUsername="alex"
                    isOwner={true}
                    onEdit={onEdit}
                    onDelete={onDelete}
                    onPinToggle={onPinToggle}
                />
            </MemoryRouter>
        );

        expect(screen.getByText('Dev Club')).toBeInTheDocument();
        expect(screen.getByText('Alex')).toBeInTheDocument();
        expect(screen.getByText('(common.edited)')).toBeInTheDocument();

        const menuButton = screen.getByRole('button');
        fireEvent.click(menuButton);
        fireEvent.click(screen.getByText('common.pin'));
        expect(onPinToggle).toHaveBeenCalledWith(102);

        fireEvent.click(menuButton);
        fireEvent.click(screen.getByText('action.edit'));
        expect(onEdit).toHaveBeenCalledTimes(1);

        rerender(
            <MemoryRouter>
                <PostHeader
                    post={{
                        id: 103,
                        author_type: 'user',
                        author: { username: 'author_user', first_name: 'Author' },
                        is_published: false,
                        created_at: '2026-12-01T10:00:00Z',
                    }}
                    currentUsername="viewer_user"
                    onPublishNow={onPublishNow}
                />
            </MemoryRouter>
        );

        fireEvent.click(screen.getByRole('button'));
        fireEvent.click(screen.getByText('post.publish_now'));
        expect(onPublishNow).toHaveBeenCalledWith(103);
    });

    it('handles PostFooter reactions, sticker picker hover, nested comments tree, and readonly lock', () => {
        const onToggleReaction = vi.fn();
        const onLike = vi.fn();
        const onRepost = vi.fn();

        const { rerender } = render(
            <MemoryRouter>
                <PostFooter
                    postId={15}
                    isLiked={false}
                    likesCount={7}
                    commentsCount={2}
                    repostsCount={1}
                    reactions={[{ id: 1, url: '/r1.png', count: 4, me: true }]}
                    recentComments={[
                        {
                            id: 1,
                            parent_id: null,
                            content: 'Parent comment',
                            created_at: '2026-11-30T10:00:00Z',
                            user: { username: 'alice', first_name: 'Alice', last_name: 'A' },
                        },
                        {
                            id: 2,
                            parent_id: 1,
                            content: 'Child reply',
                            created_at: '2026-11-30T10:05:00Z',
                            user: { username: 'bob', first_name: 'Bob', last_name: 'B' },
                        },
                    ]}
                    onToggleReaction={onToggleReaction}
                    onLike={onLike}
                    onRepost={onRepost}
                    onShareToChat={vi.fn()}
                />
            </MemoryRouter>
        );

        expect(screen.getByText('Parent comment')).toBeInTheDocument();
        expect(screen.getByText('Child reply')).toBeInTheDocument();

        fireEvent.click(screen.getByText('4').closest('button')!);
        expect(onToggleReaction).toHaveBeenCalledWith(1, expect.anything());

        const likeBtn = screen.getByText('7').closest('button')!;
        fireEvent.mouseEnter(likeBtn.closest('div')!);
        fireEvent.click(screen.getByTestId('pick-sticker'));
        expect(onToggleReaction).toHaveBeenCalledWith({ id: 99, url: '/sticker.png' });

        fireEvent.click(likeBtn);
        expect(onLike).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByText('1').closest('button')!);
        fireEvent.click(screen.getByText('post.repost_to_wall'));
        expect(onRepost).toHaveBeenCalledTimes(1);

        rerender(
            <MemoryRouter>
                <PostFooter
                    postId={15}
                    likesCount={7}
                    commentsCount={2}
                    onLike={onLike}
                    readonly={true}
                />
            </MemoryRouter>
        );

        fireEvent.click(screen.getByText('7').closest('button')!);
        expect(onLike).toHaveBeenCalledTimes(1);
    });

    it('handles PostGallery spoiler reveal flow and +N overflow counter', () => {
        const onMediaClick = vi.fn();
        const { rerender, container } = render(
            <PostGallery
                images={[{ id: 202, url: 'https://cdn.example.com/spoiler.jpg', is_spoiler: true }]}
                onMediaClick={onMediaClick}
            />
        );

        fireEvent.click(screen.getByText('post.click_to_reveal'));
        expect(onMediaClick).not.toHaveBeenCalled();

        fireEvent.click(container.querySelector('img')!);
        expect(onMediaClick).toHaveBeenCalledWith(202);

        const manyImages = Array.from({ length: 7 }, (_, i) => ({
            id: i + 1,
            url: `https://cdn.example.com/${i + 1}.jpg`,
        }));
        rerender(<PostGallery images={manyImages} />);
        expect(container.querySelectorAll('img')).toHaveLength(5);
        expect(screen.getByText('+2')).toBeInTheDocument();
    });

    it('handles PostVideos NSFW masking and real-time socket processing completion', () => {
        render(
            <PostVideos
                localVideos={[
                    { id: 42, status: 'processing' },
                    { id: 2, url: 'https://cdn.example.com/nsfw.mp4', status: 'ready', is_nsfw: true },
                ]}
                youtubeVideos={[
                    { id: 'yt-1', videoId: 'dQw4w9WgXcQ' },
                    { id: 'yt-2', videoId: 'hiddenId', isRemoved: true },
                ]}
            />
        );

        expect(screen.getByText('post.processing_media')).toBeInTheDocument();
        expect(screen.getByText('post.nsfw_badge')).toBeInTheDocument();

        fireEvent.click(screen.getByText('post.click_to_reveal'));

        act(() => {
            socketListeners['attachment.ready']?.forEach((cb) =>
                cb({
                    id: 42,
                    status: 'ready',
                    file_url: 'https://cdn.example.com/encoded.m3u8',
                })
            );
        });

        const players = screen.getAllByTestId('video-player');
        expect(players).toHaveLength(3);
        expect(players[0]).toHaveTextContent('https://cdn.example.com/encoded.m3u8');
        expect(players[1]).toHaveTextContent('https://cdn.example.com/nsfw.mp4');
        expect(players[2]).toHaveAttribute('data-provider', 'youtube');
    });

    it('handles AudioTrack playback, navigation, socket readiness, and PostDocuments links', () => {
        const audioContextMock: AudioContextValue = {
            audioRef: { current: null },
            currentTrack: null,
            isPlaying: false,
            playTrack,
        } as unknown as AudioContextValue;

        render(
            <MemoryRouter>
                <AudioContext.Provider value={audioContextMock}>
                    <AudioTrack
                        doc={{
                            id: 13,
                            status: 'processing',
                            original_name: 'Encoding.mp3',
                            post_id: 77,
                        }}
                        sourceInfo={{ type: 'post', id: 77, url: '/post/77' }}
                    />
                    <PostAudios
                        audios={[{ id: 1, original_name: 'Track 1.mp3', url: '/1.mp3', status: 'ready' }]}
                        postId={77}
                    />
                    <PostDocuments
                        documents={[
                            {
                                id: 5,
                                original_name: 'Spec.pdf',
                                url: 'https://cdn.example.com/spec.pdf',
                                file_size: 4096,
                            },
                        ]}
                    />
                    <ProcessingSkeleton
                        type="post"
                        author={{ username: 'alice' }}
                        pendingMeta={{
                            hasText: true,
                            files: [{ name: 'report.pdf', type: 'application/pdf' }],
                        }}
                    />
                </AudioContext.Provider>
            </MemoryRouter>
        );

        act(() => {
            socketListeners['attachment.ready']?.forEach((cb) =>
                cb({
                    id: 13,
                    status: 'ready',
                    file_url: 'https://cdn.example.com/ready.m3u8',
                    original_name: 'Encoding.mp3',
                })
            );
        });

        fireEvent.click(screen.getByText('Encoding.mp3'));
        expect(mockNavigate).toHaveBeenCalledWith('/post/77');

        const link = screen.getByRole('link', { name: /Spec\.pdf/i });
        expect(link).toHaveAttribute('href', 'https://cdn.example.com/spec.pdf');
        expect(screen.getByText('report.pdf')).toBeInTheDocument();
    });
});