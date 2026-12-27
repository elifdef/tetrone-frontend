import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import MessageItem, { type MessageItemProps } from '../MessageItem';
import { getPlainText } from '../utils/messageParser';
import type {
    ChatCustomRoleData,
    ChatData,
    ChatMessageItem,
    ChatPermissionsData,
} from '@/types/chat';
import type { TipTapDoc, UserData } from '@/types/user';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string) => key,
    }),
}));

vi.mock('@common/RichText', () => ({
    default: ({ text }: { text?: TipTapDoc | string | null }) => (
        <span data-testid="rich-text">{getPlainText(text)}</span>
    ),
}));

vi.mock('@ui/Avatar', () => ({
    default: () => <div data-testid="avatar" />,
}));

vi.mock('../message/MessageContent', () => ({
    default: ({ msg }: { msg: ChatMessageItem }) => (
        <div data-testid="message-content">{getPlainText(msg.text)}</div>
    ),
}));

vi.mock('../message/ForwardedMessageBundle', () => ({
    default: () => <div data-testid="forwarded-bundle" />,
}));

const makeDoc = (text: string): TipTapDoc => ({
    type: 'doc',
    content: [
        {
            type: 'paragraph',
            content: text ? [{ type: 'text', text }] : [],
        },
    ],
});

const makePermissions = (
    overrides: Partial<ChatPermissionsData> = {}
): ChatPermissionsData => ({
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
    delete_messages: false,
    restrict_members: false,
    kick_members: false,
    ban_members: false,
    manage_roles: false,
    ...overrides,
});

const makeUser = (overrides: Partial<UserData> = {}): UserData => ({
    username: 'alice',
    first_name: 'Alice',
    last_name: 'Smith',
    avatar: null,
    gender: null,
    is_setup_complete: true,
    is_banned: false,
    is_deleted: false,
    is_verified: false,
    verification_badge: null,
    personalization: null,
    ...overrides,
});

const makeCustomRole = (
    overrides: Partial<ChatCustomRoleData> = {}
): ChatCustomRoleData => ({
    id: 10,
    name: makeDoc('Architect'),
    name_plain: 'Architect',
    color: '#2563eb',
    priority: 50,
    permissions: makePermissions(),
    members_count: 1,
    created_at: null,
    updated_at: null,
    ...overrides,
});

const makeChat = (overrides: Partial<ChatData> = {}): ChatData => ({
    slug: 'dev-group',
    is_saved: false,
    is_group: true,
    is_pinned: false,
    is_typing: false,
    typing_users: [],
    muted_until: null,
    initiator_username: 'owner_user',
    target_user: null,
    title: makeDoc('Dev Group'),
    description: null,
    avatar: null,
    participants_count: 2,
    owner_username: 'owner_user',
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
    created_at: null,
    updated_at: null,
    roles: [],
    ...overrides,
});

const makeMessage = (overrides: Partial<ChatMessageItem> = {}): ChatMessageItem => ({
    uuid: 'msg-1',
    text: makeDoc('Hello team'),
    author: makeUser(),
    author_type: 'user',
    isMine: false,
    can_delete: true,
    can_edit: false,
    can_pin: false,
    is_system: false,
    status: 'sent',
    created_at: '2026-12-26T10:15:00.000Z',
    ...overrides,
});

function renderMessageItem(overrideProps: Partial<MessageItemProps> = {}) {
    const props: MessageItemProps = {
        msg: makeMessage(),
        myself: makeUser({ username: 'me', first_name: 'Me', last_name: 'User' }),
        activeChat: makeChat(),
        isSelected: false,
        onToggleSelect: vi.fn(),
        onToggleImportant: vi.fn(),
        onForward: vi.fn(),
        onReport: vi.fn(),
        handleEditClick: vi.fn(),
        handleDelete: vi.fn(),
        setReplyingTo: vi.fn(),
        togglePin: vi.fn(),
        ...overrideProps,
    };

    const view = render(
        <MemoryRouter>
            <MessageItem {...props} />
        </MemoryRouter>
    );

    return { ...view, props };
}

describe('MessageItem', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renders system role, custom role, and custom title simultaneously with valid hex color', () => {
        const customRole = makeCustomRole();
        const author = makeUser({ username: 'alice' });
        renderMessageItem({
            msg: makeMessage({
                author,
                author_role: 'moderator',
                author_custom_role: customRole,
                author_custom_title: 'Lead Dev',
            }),
            activeChat: makeChat({
                participants: [
                    {
                        user: author,
                        role: 'member',
                        custom_role_id: customRole.id,
                        custom_role: null,
                        custom_title: 'Old Title',
                    },
                ],
                roles: [customRole],
            }),
        });

        expect(screen.getByTestId('msg-system-role-badge')).toHaveTextContent(
            'chat.roles.moderator'
        );
        const roleBadge = screen.getByTestId('msg-custom-role-badge');
        expect(roleBadge).toHaveTextContent('Architect');
        expect(roleBadge.style.borderColor).toBe('rgb(37, 99, 235)');
        expect(roleBadge.style.color).toBe('rgb(37, 99, 235)');
        expect(screen.getByTestId('msg-custom-title-badge')).toHaveTextContent('Lead Dev');
    });

    it('falls back to participant role and resolves custom role from chat.roles', () => {
        const customRole = makeCustomRole({ id: 77, name: makeDoc('QA'), name_plain: 'QA', color: 'invalid' });
        const author = makeUser({ username: 'bob' });

        renderMessageItem({
            msg: makeMessage({ author, author_role: undefined, author_custom_role: null }),
            activeChat: makeChat({
                participants: [
                    {
                        user: author,
                        role: 'admin',
                        custom_role_id: 77,
                        custom_role: null,
                        custom_title: 'Bug Hunter',
                    },
                ],
                roles: [customRole],
            }),
        });

        expect(screen.getByTestId('msg-system-role-badge')).toHaveTextContent(
            'chat.roles.admin'
        );
        const roleBadge = screen.getByTestId('msg-custom-role-badge');
        expect(roleBadge).toHaveTextContent('QA');
        expect(roleBadge.style.borderColor).toBe('');
        expect(roleBadge.style.color).toBe('');
        expect(screen.getByTestId('msg-custom-title-badge')).toHaveTextContent('Bug Hunter');
    });

    it('hides all badges on system messages', () => {
        renderMessageItem({
            msg: makeMessage({
                is_system: true,
                author_role: 'owner',
                author_custom_role: makeCustomRole(),
                author_custom_title: 'VIP',
                text: makeDoc('User joined'),
            }),
        });

        expect(screen.queryByTestId('msg-system-role-badge')).not.toBeInTheDocument();
        expect(screen.queryByTestId('msg-custom-role-badge')).not.toBeInTheDocument();
        expect(screen.queryByTestId('msg-custom-title-badge')).not.toBeInTheDocument();
        expect(screen.getByTestId('rich-text')).toHaveTextContent('User joined');
    });

    it('hides personal badges when author_type is group', () => {
        renderMessageItem({
            msg: makeMessage({
                author_type: 'group',
                author_role: 'owner',
                author_custom_role: makeCustomRole(),
                author_custom_title: 'VIP',
            }),
        });

        expect(screen.getByText('chat.badges.group_author')).toBeInTheDocument();
        expect(screen.queryByTestId('msg-system-role-badge')).not.toBeInTheDocument();
        expect(screen.queryByTestId('msg-custom-role-badge')).not.toBeInTheDocument();
        expect(screen.queryByTestId('msg-custom-title-badge')).not.toBeInTheDocument();
    });

    it.each([
        ['deleted user', makeUser({ is_deleted: true }), false, null],
        ['globally banned user', makeUser({ is_banned: true }), false, null],
        ['group banned participant', makeUser(), true, null],
        ['participant with banned_at', makeUser(), false, '2026-12-20T00:00:00.000Z'],
    ])(
        'hides all badges for %s',
        (_label, author, isParticipantBanned, bannedAt) => {
            renderMessageItem({
                msg: makeMessage({
                    author,
                    author_role: 'admin',
                    author_custom_role: makeCustomRole(),
                    author_custom_title: 'Title',
                }),
                activeChat: makeChat({
                    participants: [
                        {
                            user: author,
                            role: 'admin',
                            custom_role: makeCustomRole(),
                            custom_title: 'Title',
                            is_banned: isParticipantBanned,
                            banned_at: bannedAt,
                        },
                    ],
                }),
            });

            expect(screen.queryByTestId('msg-system-role-badge')).not.toBeInTheDocument();
            expect(screen.queryByTestId('msg-custom-role-badge')).not.toBeInTheDocument();
            expect(screen.queryByTestId('msg-custom-title-badge')).not.toBeInTheDocument();
        }
    );

    it('skips empty custom role and whitespace custom title', () => {
        renderMessageItem({
            msg: makeMessage({
                author_role: 'member',
                author_custom_role: makeCustomRole({ name: makeDoc(''), name_plain: '   ' }),
                author_custom_title: '   ',
            }),
        });

        expect(screen.queryByTestId('msg-system-role-badge')).not.toBeInTheDocument();
        expect(screen.queryByTestId('msg-custom-role-badge')).not.toBeInTheDocument();
        expect(screen.queryByTestId('msg-custom-title-badge')).not.toBeInTheDocument();
    });

    it('triggers selection, reply, forward, report, delete, and shows error tick', () => {
        const { props } = renderMessageItem({
            msg: makeMessage({ isMine: true, status: 'error', uuid: 'msg-err' }),
        });

        const checkbox = screen.getByRole('checkbox');
        fireEvent.click(checkbox);
        expect(props.onToggleSelect).toHaveBeenCalledWith(['msg-err'], false);

        fireEvent.keyDown(checkbox, { key: 'Enter' });
        expect(props.onToggleSelect).toHaveBeenCalledTimes(2);

        fireEvent.click(screen.getByRole('button', { name: 'chat.viewer.reply' }));
        expect(props.setReplyingTo).toHaveBeenCalledWith(props.msg);

        fireEvent.click(screen.getByRole('button', { name: 'chat.viewer.forward' }));
        expect(props.onForward).toHaveBeenCalledWith(['msg-err']);

        fireEvent.click(screen.getByRole('button', { name: 'chat.viewer.delete' }));
        expect(props.handleDelete).toHaveBeenCalledWith(['msg-err']);

        expect(screen.getByTitle('chat.status.error')).toBeInTheDocument();
    });
});