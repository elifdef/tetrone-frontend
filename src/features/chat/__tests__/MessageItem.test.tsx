import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import MessageItem from '../components/MessageItem';
import type { ChatCustomRoleData, ChatData, ChatMessageItem } from '@/types/chat';
import type { TipTapDoc, UserData } from '@/types/user';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string) => key,
    }),
}));

vi.mock('@ui/Avatar', () => ({
    default: () => <img data-testid="avatar" alt="" />,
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

vi.mock('../components/MessageActions', () => ({
    default: () => <div data-testid="message-actions" />,
}));

vi.mock('../components/MessageStatusTicks', () => ({
    default: () => <div data-testid="status-ticks" />,
}));

vi.mock('../components/message/MessageContent', () => ({
    default: () => <div data-testid="message-content" />,
}));

vi.mock('../components/message/ForwardedMessageBundle', () => ({
    default: () => <div data-testid="forwarded-bundle" />,
}));

vi.mock('../components/utils/messageParser', () => ({
    parseRichText: (val: TipTapDoc | string | null) => val,
}));

vi.mock('../components/utils/usernameColor', () => ({
    getUsernameColorStyle: () => undefined,
}));

vi.mock('@ui/Icons.jsx', () => ({
    GroupIcon: () => <span data-testid="group-icon" />,
}));

const makeDoc = (text: string): TipTapDoc => ({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

const makeUser = (overrides: Partial<UserData> = {}): UserData => ({
    username: 'andrii',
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
    participants_count: 2,
    owner_username: 'owner',
    participants: [
        { user: makeUser({ username: 'olena', first_name: 'Olena' }), role: 'moderator' },
    ],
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

const baseHandlers = {
    onToggleSelect: vi.fn(),
    onToggleImportant: vi.fn(),
    onForward: vi.fn(),
    onReport: vi.fn(),
    handleEditClick: vi.fn(),
    handleDelete: vi.fn(),
    setReplyingTo: vi.fn(),
    togglePin: vi.fn(),
};

describe('MessageItem', () => {
    it('renders system message without checkbox, avatar, actions, or ticks', () => {
        const msg: ChatMessageItem = {
            uuid: 'sys-1',
            text: makeDoc('Slow mode enabled'),
            created_at: '2026-12-01T10:00:00Z',
            is_system: true,
        };

        render(
            <MemoryRouter>
                <MessageItem
                    msg={msg}
                    myself={makeUser()}
                    activeChat={makeChat()}
                    isSelected={false}
                    {...baseHandlers}
                />
            </MemoryRouter>
        );

        expect(screen.getByTestId('rich-text')).toHaveTextContent('Slow mode enabled');
        expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
        expect(screen.queryByTestId('avatar')).not.toBeInTheDocument();
        expect(screen.queryByTestId('message-actions')).not.toBeInTheDocument();
        expect(screen.queryByTestId('status-ticks')).not.toBeInTheDocument();
    });

    it('prefers author_custom_title over role badge', () => {
        const msg: ChatMessageItem = {
            uuid: 'msg-1',
            text: makeDoc('Hello'),
            created_at: '2026-12-01T10:00:00Z',
            author: makeUser({ username: 'olena', first_name: 'Olena', last_name: null }),
            author_custom_title: 'Lead Dev',
            isMine: false,
        };

        render(
            <MemoryRouter>
                <MessageItem
                    msg={msg}
                    myself={makeUser()}
                    activeChat={makeChat()}
                    isSelected={false}
                    {...baseHandlers}
                />
            </MemoryRouter>
        );

        expect(screen.getByText('Lead Dev')).toBeInTheDocument();
        expect(screen.queryByText('chat.roles.moderator')).not.toBeInTheDocument();
    });

    it('falls back to moderator role badge when custom_title is absent', () => {
        const msg: ChatMessageItem = {
            uuid: 'msg-2',
            text: makeDoc('Hi'),
            created_at: '2026-12-01T10:00:00Z',
            author: makeUser({ username: 'olena', first_name: 'Olena', last_name: null }),
            isMine: false,
        };

        render(
            <MemoryRouter>
                <MessageItem
                    msg={msg}
                    myself={makeUser()}
                    activeChat={makeChat()}
                    isSelected={false}
                    {...baseHandlers}
                />
            </MemoryRouter>
        );

        expect(screen.getByText('chat.roles.moderator')).toBeInTheDocument();
    });

    it('prefers author_custom_role badge over author_custom_title and role badge', () => {
        const customRole: ChatCustomRoleData = {
            id: 7,
            name: makeDoc('Senior Moderator'),
            name_plain: 'Senior Moderator',
            color: '#ff5500',
            badge: makeDoc('Boss'),
            priority: 200,
            permissions: {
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
                add_members: false,
                pin_messages: false,
                edit_own_tags: false,
                change_info: false,
                delete_messages: false,
                restrict_members: false,
                kick_members: false,
                ban_members: false,
                manage_roles: false,
            },
            members_count: 1,
            created_at: '2026-12-01T10:00:00Z',
            updated_at: '2026-12-01T10:00:00Z',
        };

        const msg: ChatMessageItem = {
            uuid: 'msg-3',
            text: makeDoc('Hey'),
            created_at: '2026-12-01T10:00:00Z',
            author: makeUser({ username: 'olena', first_name: 'Olena', last_name: null }),
            author_custom_title: 'Lead Dev',
            author_custom_role: customRole,
            isMine: false,
        };

        render(
            <MemoryRouter>
                <MessageItem
                    msg={msg}
                    myself={makeUser()}
                    activeChat={makeChat()}
                    isSelected={false}
                    {...baseHandlers}
                />
            </MemoryRouter>
        );

        expect(screen.getByText('Boss')).toBeInTheDocument();
        expect(screen.queryByText('Lead Dev')).not.toBeInTheDocument();
        expect(screen.queryByText('chat.roles.moderator')).not.toBeInTheDocument();
    });
});