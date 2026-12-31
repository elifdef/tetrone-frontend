import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ChatWindowHeader from '../components/window/ChatWindowHeader';
import type { ChatData } from '@/types/chat';
import type { UserData } from '@/types/user';

const mockOnlineUsers: { current: string[] } = { current: [] };
const mockLastSeenMap: { current: Record<string, string> } = { current: {} };

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, params?: Record<string, unknown>) =>
            params ? `${key}:${JSON.stringify(params)}` : key,
    }),
}));

vi.mock('@context/SocketContext', () => ({
    useSocket: () => ({
        onlineUsers: mockOnlineUsers.current,
        lastSeenMap: mockLastSeenMap.current,
    }),
}));

vi.mock('@hooks/useDateFormatter', () => ({
    useDateFormatter: () => (value: string) => `fmt:${value}`,
}));

vi.mock('@ui/Avatar', () => ({
    default: () => <div data-testid="avatar" />,
}));

vi.mock('@ui/Button', () => ({
    default: ({
        children,
        onClick,
        disabled,
    }: {
        children: ReactNode;
        onClick?: () => void;
        disabled?: boolean;
    }) => (
        <button type="button" onClick={onClick} disabled={disabled}>
            {children}
        </button>
    ),
}));

vi.mock('../components/common/ChatTitle', () => ({
    default: ({ chat }: { chat: ChatData }) => (
        <span>
            {chat.is_saved
                ? 'Saved'
                : chat.is_group
                  ? 'Test Group'
                  : `${chat.target_user?.first_name ?? ''} ${chat.target_user?.last_name ?? ''}`.trim()}
        </span>
    ),
}));

vi.mock('@ui/Icons.jsx', () => ({
    PencilTypingIcon: () => <span data-testid="typing-icon" />,
    SavedMessagesIcon: () => <span data-testid="saved-icon" />,
}));

const makeUser = (
    username: string,
    firstName: string,
    lastName: string,
    gender = 1
): UserData => ({
    username,
    aliases: null,
    first_name: firstName,
    last_name: lastName,
    avatar: null,
    gender,
    is_setup_complete: true,
    is_banned: false,
    is_deleted: false,
    is_verified: false,
    verification_badge: null,
    personalization: null,
});

const makeChat = (overrides: Partial<ChatData> = {}): ChatData => ({
    slug: 'gc-test',
    is_saved: false,
    is_group: true,
    is_pinned: false,
    is_typing: false,
    typing_users: [],
    muted_until: null,
    initiator_username: 'owner_u',
    target_user: null,
    title: null,
    description: null,
    avatar: null,
    participants_count: 3,
    owner_username: 'owner_u',
    participants: [
        { user: makeUser('owner_u', 'Owner', 'One'), role: 'owner' },
        { user: makeUser('admin_u', 'Admin', 'Two'), role: 'admin' },
        { user: makeUser('member_u', 'Member', 'Three'), role: 'member' },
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
    created_at: '2026-12-31T10:00:00.000Z',
    updated_at: '2026-12-31T10:00:00.000Z',
    ...overrides,
});

describe('ChatWindowHeader', () => {
    beforeEach(() => {
        mockOnlineUsers.current = [];
        mockLastSeenMap.current = {};
        vi.clearAllMocks();
    });

    it('renders clickable left info block and right search button with empty non-clickable center', () => {
        mockOnlineUsers.current = ['owner_u'];
        const onOpenInfo = vi.fn();
        const toggleSearch = vi.fn();

        const { container } = render(
            <ChatWindowHeader
                activeChat={makeChat()}
                selectedMessageUuids={[]}
                canDeleteSelected={false}
                onOpenInfo={onOpenInfo}
                onStartForward={vi.fn()}
                handleBulkImportant={vi.fn()}
                handleBulkDelete={vi.fn()}
                clearSelectedMessages={vi.fn()}
                toggleSearch={toggleSearch}
            />
        );

        const headerRoot = container.firstElementChild;
        expect(headerRoot).not.toBeNull();
        expect(headerRoot?.children).toHaveLength(2);

        if (headerRoot) {
            fireEvent.click(headerRoot);
        }
        expect(onOpenInfo).not.toHaveBeenCalled();
        expect(toggleSearch).not.toHaveBeenCalled();

        const infoButton = screen.getByTitle('chat.info_modal.group_info');
        expect(infoButton).toHaveTextContent('Test Group');
        expect(infoButton).toHaveTextContent('chat.participants_count:{"count":3}');
        expect(infoButton).toHaveTextContent('chat.online_count:{"count":1}');

        fireEvent.click(infoButton);
        expect(onOpenInfo).toHaveBeenCalledTimes(1);
        expect(toggleSearch).not.toHaveBeenCalled();

        const searchButton = screen.getByRole('button', { name: 'action.search' });
        fireEvent.click(searchButton);
        expect(toggleSearch).toHaveBeenCalledTimes(1);
        expect(onOpenInfo).toHaveBeenCalledTimes(1);
    });

    it('renders online and last seen statuses for direct messages', () => {
        const peer = makeUser('olena', 'Olena', 'Koval', 2);
        mockOnlineUsers.current = ['olena'];

        const { rerender } = render(
            <ChatWindowHeader
                activeChat={makeChat({
                    slug: 'dm-olena',
                    is_group: false,
                    target_user: peer,
                    participants: [],
                    participants_count: 2,
                })}
                selectedMessageUuids={[]}
                canDeleteSelected={false}
                onOpenInfo={vi.fn()}
                onStartForward={vi.fn()}
                handleBulkImportant={vi.fn()}
                handleBulkDelete={vi.fn()}
                clearSelectedMessages={vi.fn()}
                toggleSearch={vi.fn()}
            />
        );

        expect(screen.getByText('Olena Koval')).toBeInTheDocument();
        expect(screen.getByText('chat.online')).toBeInTheDocument();

        mockOnlineUsers.current = [];
        mockLastSeenMap.current = { olena: '2026-12-31T11:00:00.000Z' };

        rerender(
            <ChatWindowHeader
                activeChat={makeChat({
                    slug: 'dm-olena',
                    is_group: false,
                    target_user: peer,
                    participants: [],
                    participants_count: 2,
                })}
                selectedMessageUuids={[]}
                canDeleteSelected={false}
                onOpenInfo={vi.fn()}
                onStartForward={vi.fn()}
                handleBulkImportant={vi.fn()}
                handleBulkDelete={vi.fn()}
                clearSelectedMessages={vi.fn()}
                toggleSearch={vi.fn()}
            />
        );

        expect(
            screen.getByText(
                'chat.was_online_female:{"time":"fmt:2026-12-31T11:00:00.000Z"}'
            )
        ).toBeInTheDocument();

        mockLastSeenMap.current = {};

        rerender(
            <ChatWindowHeader
                activeChat={makeChat({
                    slug: 'dm-olena',
                    is_group: false,
                    target_user: peer,
                    participants: [],
                    participants_count: 2,
                })}
                selectedMessageUuids={[]}
                canDeleteSelected={false}
                onOpenInfo={vi.fn()}
                onStartForward={vi.fn()}
                handleBulkImportant={vi.fn()}
                handleBulkDelete={vi.fn()}
                clearSelectedMessages={vi.fn()}
                toggleSearch={vi.fn()}
            />
        );

        expect(screen.getByText('chat.offline')).toBeInTheDocument();
    });

    it('renders saved chat without status block and shows typing label when provided', () => {
        const { rerender } = render(
            <ChatWindowHeader
                activeChat={makeChat({
                    slug: 'saved',
                    is_saved: true,
                    is_group: false,
                })}
                selectedMessageUuids={[]}
                canDeleteSelected={false}
                onOpenInfo={vi.fn()}
                onStartForward={vi.fn()}
                handleBulkImportant={vi.fn()}
                handleBulkDelete={vi.fn()}
                clearSelectedMessages={vi.fn()}
                toggleSearch={vi.fn()}
            />
        );

        expect(screen.getByTestId('saved-icon')).toBeInTheDocument();
        expect(screen.queryByText(/participants_count/)).not.toBeInTheDocument();

        rerender(
            <ChatWindowHeader
                activeChat={makeChat()}
                typingLabel="Owner typing..."
                selectedMessageUuids={[]}
                canDeleteSelected={false}
                onOpenInfo={vi.fn()}
                onStartForward={vi.fn()}
                handleBulkImportant={vi.fn()}
                handleBulkDelete={vi.fn()}
                clearSelectedMessages={vi.fn()}
                toggleSearch={vi.fn()}
            />
        );

        expect(screen.getByTestId('typing-icon')).toBeInTheDocument();
        expect(screen.getByText('Owner typing...')).toBeInTheDocument();
        expect(screen.queryByText(/participants_count/)).not.toBeInTheDocument();
    });

    it('replaces search icon with bulk action controls when messages are selected', () => {
        const onStartForward = vi.fn();
        const handleBulkImportant = vi.fn();
        const handleBulkDelete = vi.fn();
        const clearSelectedMessages = vi.fn();

        const { rerender } = render(
            <ChatWindowHeader
                activeChat={makeChat()}
                selectedMessageUuids={['m1', 'm2']}
                canDeleteSelected={true}
                onOpenInfo={vi.fn()}
                onStartForward={onStartForward}
                handleBulkImportant={handleBulkImportant}
                handleBulkDelete={handleBulkDelete}
                clearSelectedMessages={clearSelectedMessages}
                toggleSearch={vi.fn()}
            />
        );

        expect(
            screen.queryByRole('button', { name: 'action.search' })
        ).not.toBeInTheDocument();

        fireEvent.click(
            screen.getByRole('button', { name: 'chat.viewer.forward_selected' })
        );
        expect(onStartForward).toHaveBeenCalledWith(['m1', 'm2']);

        fireEvent.click(
            screen.getByRole('button', { name: 'chat.viewer.star_selected' })
        );
        expect(handleBulkImportant).toHaveBeenCalledTimes(1);

        fireEvent.click(
            screen.getByRole('button', { name: 'chat.viewer.delete_selected' })
        );
        expect(handleBulkDelete).toHaveBeenCalledWith(true);

        fireEvent.click(
            screen.getByRole('button', { name: 'chat.viewer.clear_selection' })
        );
        expect(clearSelectedMessages).toHaveBeenCalledTimes(1);

        rerender(
            <ChatWindowHeader
                activeChat={makeChat()}
                selectedMessageUuids={['m1']}
                canDeleteSelected={false}
                onOpenInfo={vi.fn()}
                onStartForward={onStartForward}
                handleBulkImportant={handleBulkImportant}
                handleBulkDelete={handleBulkDelete}
                clearSelectedMessages={clearSelectedMessages}
                toggleSearch={vi.fn()}
            />
        );

        expect(
            screen.queryByRole('button', { name: 'chat.viewer.delete_selected' })
        ).not.toBeInTheDocument();
    });

    it('disables left info button when onOpenInfo is not provided', () => {
        const toggleSearch = vi.fn();

        render(
            <ChatWindowHeader
                activeChat={makeChat()}
                selectedMessageUuids={[]}
                canDeleteSelected={false}
                onStartForward={vi.fn()}
                handleBulkImportant={vi.fn()}
                handleBulkDelete={vi.fn()}
                clearSelectedMessages={vi.fn()}
                toggleSearch={toggleSearch}
            />
        );

        const buttons = screen.getAllByRole('button');
        expect(buttons[0]).toBeDisabled();
        expect(buttons[1]).toBeEnabled();
    });
});