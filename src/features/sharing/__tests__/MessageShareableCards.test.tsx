import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, it, expect, vi } from 'vitest';
import MessageShareableCard from '@features/chat/components/MessageShareableCard';
import ShareTriggerButton from '../components/ShareTriggerButton';
import type { SharedEntityData } from '@/types/chat';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, opts?: { count?: number }) =>
            opts?.count !== undefined ? `${key}:${opts.count}` : key,
    }),
}));

vi.mock('@hooks/useDateFormatter', () => ({
    useDateFormatter: () => () => '2026-12-21',
}));

vi.mock('@features/post/components/PostItem', () => ({
    default: ({ post }: { post: { id: string | number } }) => (
        <div data-testid="mock-post-item">post-{post.id}</div>
    ),
}));

vi.mock('@features/stickers/components/StickerMedia', () => ({
    default: ({ alt }: { alt?: string }) => (
        <span data-testid="mock-sticker-media">{alt}</span>
    ),
}));

const renderWithRouter = (ui: React.ReactElement) =>
    render(<MemoryRouter>{ui}</MemoryRouter>);

describe('MessageShareableCard & ShareTriggerButton', () => {
    it('returns null when shareable is missing', () => {
        const { container } = renderWithRouter(<MessageShareableCard shareable={null} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders deleted notice card without SVG placeholders', () => {
        const shareable: SharedEntityData = { type: 'chat', is_deleted: true };
        const { container } = renderWithRouter(<MessageShareableCard shareable={shareable} />);
        expect(screen.getByText('chat.shared_tab.type_chat')).toBeInTheDocument();
        expect(screen.getByText('chat.share.deleted_chat')).toBeInTheDocument();
        expect(container.querySelector('svg')).toBeNull();
    });

    it('renders post card with link and embedded PostItem', () => {
        const shareable: SharedEntityData = {
            type: 'post',
            post: { id: 42 } as SharedEntityData['post'],
        };
        const { container } = renderWithRouter(
            <MessageShareableCard shareable={shareable} currentUsername="andrii" />
        );
        expect(screen.getByTestId('mock-post-item')).toHaveTextContent('post-42');
        expect(screen.getByRole('link', { name: 'chat.badges.open_post' })).toHaveAttribute(
            'href',
            '/post/42'
        );
        expect(container.querySelector('svg')).toBeNull();
    });

    it('renders comment quote card with anchor link, handles missing author, and hides links when non-interactive', () => {
        const shareable: SharedEntityData = {
            type: 'comment',
            comment: {
                id: 7,
                post_id: 99,
                content: 'Hello comment',
                created_at: '2026-12-21T10:00:00Z',
                user: {
                    username: 'olena',
                    first_name: 'Olena',
                    last_name: 'Test',
                } as NonNullable<SharedEntityData['user']>,
            },
        };
        const { rerender } = renderWithRouter(<MessageShareableCard shareable={shareable} />);
        expect(screen.getByRole('link', { name: 'chat.badges.go_to_comment' })).toHaveAttribute(
            'href',
            '/post/99?comment=7'
        );

        rerender(
            <MemoryRouter>
                <MessageShareableCard shareable={shareable} interactive={false} />
            </MemoryRouter>
        );
        expect(
            screen.queryByRole('link', { name: 'chat.badges.go_to_comment' })
        ).not.toBeInTheDocument();

        rerender(
            <MemoryRouter>
                <MessageShareableCard
                    shareable={{
                        type: 'comment',
                        comment: { id: 8, post_id: 100, content: 'Anon comment', user: null },
                    }}
                />
            </MemoryRouter>
        );
        expect(screen.getByText('chat.badges.forwarded_comment')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'chat.badges.go_to_comment' })).toHaveAttribute(
            'href',
            '/post/100?comment=8'
        );
    });

    it('renders user card with unique @username and masks banned user', () => {
        const activeShare: SharedEntityData = {
            type: 'user',
            user: {
                username: 'olena',
                first_name: 'Olena',
                last_name: 'K',
            } as NonNullable<SharedEntityData['user']>,
        };
        const { rerender } = renderWithRouter(<MessageShareableCard shareable={activeShare} />);
        expect(screen.getAllByText('@olena')).toHaveLength(1);
        expect(screen.getByRole('link', { name: 'chat.badges.open_profile' })).toHaveAttribute(
            'href',
            '/olena'
        );

        rerender(
            <MemoryRouter>
                <MessageShareableCard shareable={activeShare} interactive={false} />
            </MemoryRouter>
        );
        expect(
            screen.queryByRole('link', { name: 'chat.badges.open_profile' })
        ).not.toBeInTheDocument();

        const bannedShare: SharedEntityData = {
            type: 'user',
            user: {
                username: 'ivan',
                first_name: 'Ivan',
                last_name: 'K',
                is_banned: true,
            } as NonNullable<SharedEntityData['user']>,
        };
        rerender(
            <MemoryRouter>
                <MessageShareableCard shareable={bannedShare} />
            </MemoryRouter>
        );
        expect(screen.getByText('chat.deleted_user')).toBeInTheDocument();
        expect(screen.queryByText('@ivan')).not.toBeInTheDocument();
        expect(
            screen.queryByRole('link', { name: 'chat.badges.open_profile' })
        ).not.toBeInTheDocument();
    });

    it('renders space directory card with privacy pill and omits avatar box/SVG when missing or unsafe', () => {
        const shareable: SharedEntityData = {
            type: 'space',
            space: {
                username: 'dev_club',
                name: 'Dev Club',
                privacy_type: 'private',
                members_count: 14,
                avatar: 'javascript:alert(1)',
            } as NonNullable<SharedEntityData['space']>,
        };
        const { container } = renderWithRouter(<MessageShareableCard shareable={shareable} />);
        expect(screen.getByText('chat.shared_tab.privacy_private')).toBeInTheDocument();
        expect(screen.getByText('chat.shared_tab.members_count:14')).toBeInTheDocument();
        expect(container.querySelector('img')).toBeNull();
        expect(container.querySelector('svg')).toBeNull();
    });

    it('renders sticker pack sheet card without duplicate first sticker or SVG fallback', () => {
        const shareable: SharedEntityData = {
            type: 'sticker_pack',
            sticker_pack: {
                short_name: 'cats',
                title: 'Cool Cats',
                author: 'artist',
                stickers_count: 20,
                cover_url: null,
                stickers: [
                    { id: 1, url: 'https://cdn.example.com/1.webp', shortcode: 'cat1' },
                    { id: 2, url: 'javascript:bad()', shortcode: 'bad' },
                ],
            } as NonNullable<SharedEntityData['sticker_pack']>,
        };
        const { container, rerender } = renderWithRouter(
            <MessageShareableCard shareable={shareable} />
        );
        expect(screen.getAllByTestId('mock-sticker-media')).toHaveLength(1);
        expect(screen.getByText('cat1')).toBeInTheDocument();
        expect(screen.queryByText('bad')).not.toBeInTheDocument();
        expect(container.querySelector('img')).toBeNull();
        expect(container.querySelector('svg')).toBeNull();
        expect(screen.getByRole('link', { name: 'stickers.view_pack' })).toHaveAttribute(
            'href',
            '/stickers-shop?tab=catalog&filter%5Bsearch%5D=cats'
        );

        rerender(
            <MemoryRouter>
                <MessageShareableCard
                    shareable={{
                        type: 'sticker_pack',
                        sticker_pack: {
                            short_name: 'empty_pack',
                            title: 'Empty',
                            stickers_count: 0,
                            cover_url: null,
                            stickers: [],
                        } as NonNullable<SharedEntityData['sticker_pack']>,
                    }}
                />
            </MemoryRouter>
        );
        expect(screen.getByText(':empty_pack:')).toBeInTheDocument();
        expect(screen.queryByTestId('mock-sticker-media')).not.toBeInTheDocument();
        expect(container.querySelector('svg')).toBeNull();
    });

    it('renders chat stub card for group and private variants without SVG when avatar is missing', () => {
        const groupShare: SharedEntityData = {
            type: 'chat',
            chat: {
                slug: 'grp-1',
                is_group: true,
                title: {
                    type: 'doc',
                    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Core Team' }] }],
                },
                avatar: null,
                participants_count: 2,
            },
        };
        const { container, rerender } = renderWithRouter(
            <MessageShareableCard shareable={groupShare} />
        );
        expect(screen.getByText('chat.badges.chat_group_label')).toBeInTheDocument();
        expect(screen.getByText('chat.shared_tab.members_count:2')).toBeInTheDocument();
        expect(container.querySelector('img')).toBeNull();
        expect(container.querySelector('svg')).toBeNull();

        rerender(
            <MemoryRouter>
                <MessageShareableCard
                    shareable={{
                        type: 'chat',
                        chat: {
                            ...groupShare.chat!,
                            is_group: false,
                            participants_count: 2,
                            avatar: 'https://cdn.example.com/chat.jpg',
                        },
                    }}
                />
            </MemoryRouter>
        );
        expect(screen.getByText('chat.badges.chat_private_label')).toBeInTheDocument();
        expect(container.querySelector('img')).toHaveAttribute(
            'src',
            'https://cdn.example.com/chat.jpg'
        );
    });

    it('handles ShareTriggerButton click, custom label, and disabled state', () => {
        const onClick = vi.fn();
        const { rerender } = render(<ShareTriggerButton onClick={onClick} variant="sidebar" />);
        fireEvent.click(screen.getByRole('button', { name: 'action.share' }));
        expect(onClick).toHaveBeenCalledTimes(1);

        rerender(
            <ShareTriggerButton onClick={onClick} disabled label="profile.menu.share_profile" />
        );
        const btn = screen.getByRole('button', { name: 'profile.menu.share_profile' });
        expect(btn).toBeDisabled();
        fireEvent.click(btn);
        expect(onClick).toHaveBeenCalledTimes(1);
    });
});