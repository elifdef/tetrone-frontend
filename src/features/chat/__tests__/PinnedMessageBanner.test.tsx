import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import PinnedMessageBanner from '../components/window/PinnedMessageBanner';
import type { ChatData, ChatMessageItem } from '@/types/chat';
import type { TipTapDoc, UserData } from '@/types/user';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string) => key,
    }),
}));

vi.mock('@common/RichText', () => ({
    default: ({ text }: { text: TipTapDoc | string | null }) => (
        <span data-testid="rich-text">
            {typeof text === 'string'
                ? text
                : text?.content?.[0]?.content?.[0]?.text ?? ''}
        </span>
    ),
}));

vi.mock('../../utils/messageParser', () => ({
    parseRichText: (val: TipTapDoc | string | null) => val,
    getPlainText: (val: TipTapDoc | string | null) =>
        typeof val === 'string' ? val : val?.content?.[0]?.content?.[0]?.text ?? '',
}));

vi.mock('@ui/Icons.jsx', () => ({
    PinSvg: () => <span data-testid="pin-icon" />,
    CloseSvg: () => <span data-testid="close-icon" />,
}));

const makeDoc = (text: string): TipTapDoc => ({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

const makeUser = (overrides: Partial<UserData> = {}): UserData => ({
    username: 'andrii',
    aliases: null,
    first_name: 'Andrii',
    last_name: 'Bernyk',
    avatar: null,
    gender: 1,
    is_setup_complete: true,
    is_banned: false,
    is_deleted: false,
    is_verified: false,
    verification_badge: null,
    personalization: null,
    ...overrides,
});

const makeChat = (overrides: Partial<ChatData> = {}): ChatData => ({
    slug: 'group-1',
    is_saved: false,
    is_group: true,
    is_pinned: false,
    is_typing: false,
    typing_users: [],
    muted_until: null,
    initiator_username: 'owner',
    target_user: null,
    title: makeDoc('Dev Chat'),
    description: null,
    avatar: null,
    participants_count: 3,
    owner_username: 'owner',
    participants: [],
    last_message: null,
    last_message_files: [],
    last_message_shareable: null,
    last_message_is_forward: false,
    last_message_sender_username: null,
    last_message_author_type: 'user',
    last_message_author: null,
    is_last_unread: false,
    unread_count: 0,
    can_send_message: true,
    created_at: '2026-12-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
    ...overrides,
});

const makeMessage = (overrides: Partial<ChatMessageItem> = {}): ChatMessageItem => ({
    uuid: 'msg-1',
    text: makeDoc('Pinned text'),
    created_at: '2026-12-01T10:00:00Z',
    author: makeUser({ username: 'olena', first_name: 'Olena' }),
    author_type: 'user',
    isMine: false,
    is_pinned: true,
    ...overrides,
});

describe('PinnedMessageBanner', () => {
    it('returns null when pinnedMessage is absent', () => {
        const { container } = render(
            <PinnedMessageBanner
                pinnedMessage={null}
                activeChat={makeChat()}
                currentUser={makeUser()}
                onUnpin={vi.fn()}
            />
        );

        expect(container.firstChild).toBeNull();
    });

    it('renders author and text and triggers scroll on click', () => {
        const onScrollToMessage = vi.fn();

        render(
            <PinnedMessageBanner
                pinnedMessage={makeMessage()}
                activeChat={makeChat()}
                currentUser={makeUser()}
                onScrollToMessage={onScrollToMessage}
                onUnpin={vi.fn()}
            />
        );

        expect(screen.getByText(/chat\.pinned_message/)).toBeInTheDocument();
        expect(screen.getByText(/Olena/)).toBeInTheDocument();
        expect(screen.getByTestId('rich-text')).toHaveTextContent('Pinned text');

        fireEvent.click(screen.getByTestId('rich-text'));
        expect(onScrollToMessage).toHaveBeenCalledWith('msg-1');
    });

    it('hides unpin button when member has no pin permission', () => {
        render(
            <PinnedMessageBanner
                pinnedMessage={makeMessage({ can_pin: false })}
                activeChat={makeChat({
                    my_role: 'member',
                    my_permissions: {
                        send_messages: true,
                        send_photos: true,
                        send_videos: true,
                        send_documents: true,
                        send_stickers: true,
                        send_links: true,
                        send_share_users: true,
                        send_share_posts: true,
                        send_share_comments: true,
                        send_share_spaces: true,
                        send_share_sticker_packs: true,
                        send_share_chats: true,
                        add_members: true,
                        pin_messages: false,
                        edit_own_tags: false,
                        change_info: false,
                    },
                })}
                currentUser={makeUser()}
                onUnpin={vi.fn()}
            />
        );

        expect(screen.queryByRole('button', { name: 'chat.unpin_message' })).not.toBeInTheDocument();
    });

    it('shows unpin button and stops propagation when permitted', () => {
        const onScrollToMessage = vi.fn();
        const onUnpin = vi.fn();

        render(
            <PinnedMessageBanner
                pinnedMessage={makeMessage({ can_pin: true })}
                activeChat={makeChat({ my_role: 'moderator' })}
                currentUser={makeUser()}
                onScrollToMessage={onScrollToMessage}
                onUnpin={onUnpin}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: 'chat.unpin_message' }));

        expect(onUnpin).toHaveBeenCalledWith('msg-1');
        expect(onScrollToMessage).not.toHaveBeenCalled();
    });

    it('uses group title when author_type is group and currentUser name when isMine', () => {
        const { rerender } = render(
            <PinnedMessageBanner
                pinnedMessage={makeMessage({ author_type: 'group' })}
                activeChat={makeChat()}
                currentUser={makeUser()}
                onUnpin={vi.fn()}
            />
        );

        expect(screen.getByText(/Dev Chat/)).toBeInTheDocument();

        rerender(
            <PinnedMessageBanner
                pinnedMessage={makeMessage({ isMine: true })}
                activeChat={makeChat()}
                currentUser={makeUser({ first_name: 'Andrii' })}
                onUnpin={vi.fn()}
            />
        );

        expect(screen.getByText(/Andrii/)).toBeInTheDocument();
    });
});