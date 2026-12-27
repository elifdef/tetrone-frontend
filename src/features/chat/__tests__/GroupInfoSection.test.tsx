import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import GroupInfoSection from '../modals/info/GroupInfoSection';
import { getPlainText } from '../utils/messageParser';
import type {
    ChatCustomRoleData,
    ChatData,
    ChatPermissionsData,
} from '@/types/chat';
import type { TipTapDoc, UserData, UsersListResponse } from '@/types/user';

const searchUsersMock = vi.fn();

vi.mock('@/services/user.service', () => ({
    default: {
        searchUsers: (query: string) => searchUsersMock(query),
    },
}));

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string) => key,
    }),
}));

vi.mock('@common/RichText', () => ({
    default: ({ text }: { text?: TipTapDoc | string | null }) => (
        <span>{getPlainText(text)}</span>
    ),
}));

vi.mock('@ui/Avatar', () => ({
    default: () => <div data-testid="avatar" />,
}));

vi.mock('@ui/Icons', () => ({
    CloseIcon: () => <span>x</span>,
    GroupIcon: () => <span>G</span>,
}));

vi.mock('@features/sharing/hooks/useShareEntity', () => ({
    useShareEntity: () => ({
        openShareModal: vi.fn(),
        shareModals: null,
    }),
}));

vi.mock('@features/sharing/components/ShareTriggerButton', () => ({
    default: () => <button type="button">share</button>,
}));

vi.mock('@features/sharing/components/cards', () => ({
    SharedChatCard: () => <div />,
}));

const makeDoc = (text: string): TipTapDoc => ({
    type: 'doc',
    content: [{ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] }],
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

const makeUser = (username: string, overrides: Partial<UserData> = {}): UserData => ({
    username,
    first_name: username,
    last_name: '',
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

const makeRole = (
    id: number,
    name: string,
    priority: number,
    color: string | null = '#10b981'
): ChatCustomRoleData => ({
    id,
    name: makeDoc(name),
    name_plain: name,
    color,
    priority,
    permissions: makePermissions(),
    members_count: 1,
    created_at: null,
    updated_at: null,
});

const makeChat = (overrides: Partial<ChatData> = {}): ChatData => ({
    slug: 'grp',
    is_saved: false,
    is_group: true,
    is_pinned: false,
    is_typing: false,
    typing_users: [],
    muted_until: null,
    initiator_username: 'owner',
    target_user: null,
    title: makeDoc('Team'),
    description: null,
    avatar: null,
    participants_count: 0,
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
    created_at: null,
    updated_at: null,
    roles: [],
    ...overrides,
});

function mockChain(response: UsersListResponse | null, shouldFail = false) {
    const chain = {
        onSuccess(cb: (res: UsersListResponse) => void) {
            if (!shouldFail && response) {
                cb(response);
            }
            return chain;
        },
        onError(cb: () => void) {
            if (shouldFail) {
                cb();
            }
            return chain;
        },
        onFinally(cb: () => void) {
            cb();
            return chain;
        },
    };
    return chain;
}

describe('GroupInfoSection', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        searchUsersMock.mockReset();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('sorts participants by system role then custom role priority and renders all 3 layers', () => {
        const highRole = makeRole(1, 'Veteran', 500, '#dc2626');
        const lowRole = makeRole(2, 'Newbie', 10, '#2563eb');
        const chat = makeChat({
            owner_username: 'z_owner',
            roles: [highRole, lowRole],
            participants_count: 5,
            participants: [
                { user: makeUser('plain_b'), role: 'member' },
                { user: makeUser('high_member'), role: 'member', custom_role_id: 1, custom_role: highRole, custom_title: 'Helper' },
                { user: makeUser('mod_user'), role: 'moderator', custom_role_id: 2, custom_role: lowRole, custom_title: 'Guard' },
                { user: makeUser('admin_user'), role: 'admin' },
                { user: makeUser('z_owner'), role: 'owner' },
            ],
        });

        render(
            <MemoryRouter>
                <GroupInfoSection chat={chat} currentUser={makeUser('plain_b')} />
            </MemoryRouter>
        );

        const links = screen.getAllByRole('link').map((el) => el.getAttribute('href'));
        expect(links).toEqual([
            '/z_owner',
            '/admin_user',
            '/mod_user',
            '/high_member',
            '/plain_b',
        ]);

        expect(screen.getAllByText('chat.roles.moderator').length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText('Newbie')).toBeInTheDocument();
        expect(screen.getByText('Guard')).toBeInTheDocument();
        expect(screen.getByText('Veteran')).toBeInTheDocument();
        expect(screen.getByText('Helper')).toBeInTheDocument();
    });

    it.each([
        ['manage_roles', { manage_roles: true }],
        ['restrict_members', { restrict_members: true }],
        ['kick_members', { kick_members: true }],
        ['ban_members', { ban_members: true }],
        ['delete_messages', { delete_messages: true }],
    ])(
        'shows settings gear button for member with %s permission',
        (_label, perms) => {
            const onOpenSettings = vi.fn();
            render(
                <MemoryRouter>
                    <GroupInfoSection
                        chat={makeChat({
                            my_role: 'member',
                            my_permissions: makePermissions(perms),
                        })}
                        currentUser={makeUser('alice')}
                        onOpenSettings={onOpenSettings}
                    />
                </MemoryRouter>
            );

            const gear = screen.getByRole('button', { name: 'chat.settings.open' });
            fireEvent.click(gear);
            expect(onOpenSettings).toHaveBeenCalledTimes(1);
        }
    );

    it('hides settings gear button for plain member without moderation flags', () => {
        render(
            <MemoryRouter>
                <GroupInfoSection
                    chat={makeChat({
                        my_role: 'member',
                        my_permissions: makePermissions(),
                    })}
                    currentUser={makeUser('alice')}
                    onOpenSettings={vi.fn()}
                />
            </MemoryRouter>
        );

        expect(
            screen.queryByRole('button', { name: 'chat.settings.open' })
        ).not.toBeInTheDocument();
    });

    it('searches remote users and handles both onSuccess and onError', () => {
        const onInviteMember = vi.fn();
        searchUsersMock.mockReturnValueOnce(
            mockChain({ code: 'OK', users: [makeUser('kate')] })
        );

        render(
            <MemoryRouter>
                <GroupInfoSection
                    chat={makeChat({ my_role: 'admin', participants: [] })}
                    currentUser={makeUser('admin')}
                    onInviteMember={onInviteMember}
                />
            </MemoryRouter>
        );

        fireEvent.click(screen.getByRole('button', { name: 'chat.info_modal.add_member' }));
        const input = screen.getByPlaceholderText('chat.modals.search_users_placeholder');
        fireEvent.change(input, { target: { value: 'ka' } });

        act(() => {
            vi.advanceTimersByTime(300);
        });

        expect(searchUsersMock).toHaveBeenCalledWith('ka');
        expect(screen.getByText('@kate')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'chat.info_modal.invite' }));
        expect(onInviteMember).toHaveBeenCalledWith('kate', expect.objectContaining({ username: 'kate' }));

        searchUsersMock.mockReturnValueOnce(mockChain(null, true));
        fireEvent.change(input, { target: { value: 'zzz' } });
        act(() => {
            vi.advanceTimersByTime(300);
        });

        expect(screen.getByText('chat.modals.no_users_found')).toBeInTheDocument();
    });
});