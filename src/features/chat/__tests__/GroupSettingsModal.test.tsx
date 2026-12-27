import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { ReactNode } from 'react';
import GroupSettingsModal from '../modals/GroupSettingsModal';
import { getPlainText } from '../utils/messageParser';
import type {
    ChatCustomRoleData,
    ChatData,
    ChatPermissionsData,
} from '@/types/chat';
import type { TipTapDoc, UserData } from '@/types/user';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string) => key,
    }),
}));

vi.mock('@components/modals/Modal.jsx', () => ({
    default: ({
        isOpen,
        children,
    }: {
        isOpen: boolean;
        children: ReactNode;
    }) => (isOpen ? <div data-testid="modal">{children}</div> : null),
}));

vi.mock('@ui/Avatar', () => ({
    default: () => <div data-testid="avatar" />,
}));

vi.mock('@ui/Icons', () => ({
    CloseIcon: () => <span>x</span>,
}));

vi.mock('@hooks/useDateFormatter', () => ({
    useDateFormatter: () => (val: string) => val,
}));

vi.mock('@common/RichText', () => ({
    default: ({ text }: { text?: TipTapDoc | string | null }) => (
        <span>{getPlainText(text)}</span>
    ),
}));

vi.mock('@components/editor/SmartEditor', () => ({
    default: () => <div data-testid="smart-editor" />,
}));

vi.mock('../modals/GroupRolesTab', () => ({
    default: () => <div data-testid="group-roles-tab" />,
}));

vi.mock('@ui/CustomSelect', () => ({
    default: <T extends string | number>({
        options,
        value,
        onChange,
    }: {
        options: Array<{ value: T; label: string }>;
        value: T;
        onChange: (val: T) => void;
    }) => (
        <select
            value={String(value)}
            onChange={(e) => {
                const match = options.find(
                    (opt) => String(opt.value) === e.target.value
                );
                if (match) {
                    onChange(match.value);
                }
            }}
        >
            {options.map((opt) => (
                <option key={String(opt.value)} value={String(opt.value)}>
                    {opt.label}
                </option>
            ))}
        </select>
    ),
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

const makeUser = (username: string): UserData => ({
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
});

const makeRole = (id: number, name: string, priority: number): ChatCustomRoleData => ({
    id,
    name: makeDoc(name),
    name_plain: name,
    color: '#0ea5e9',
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
    title: makeDoc('Group'),
    description: null,
    avatar: null,
    participants_count: 2,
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

describe('GroupSettingsModal custom title RBAC', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('blocks member with edit_own_tags and manage_roles from editing own custom title', () => {
        const chat = makeChat({
            my_role: 'member',
            my_permissions: makePermissions({ edit_own_tags: true, manage_roles: true }),
            participants: [
                { user: makeUser('member_self'), role: 'member', custom_title: 'Self' },
                { user: makeUser('owner'), role: 'owner' },
            ],
        });

        render(
            <GroupSettingsModal
                isOpen={true}
                onClose={vi.fn()}
                chat={chat}
                currentUser={makeUser('member_self')}
            />
        );

        expect(screen.getByRole('button', { name: 'chat.settings.tab_roles' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'chat.settings.tab_members (2)' }));
        expect(
            screen.queryByRole('button', { name: 'chat.settings.custom_title_btn' })
        ).not.toBeInTheDocument();
    });

    it('allows moderator to edit own custom title when edit_own_tags is allowed', () => {
        const onUpdateCustomTitle = vi.fn();
        const chat = makeChat({
            my_role: 'moderator',
            my_permissions: makePermissions({
                edit_own_tags: true,
                delete_messages: true,
                restrict_members: true,
                kick_members: true,
                ban_members: true,
            }),
            participants: [
                { user: makeUser('mod_self'), role: 'moderator', custom_title: 'Guard' },
                { user: makeUser('owner'), role: 'owner' },
            ],
        });

        render(
            <GroupSettingsModal
                isOpen={true}
                onClose={vi.fn()}
                chat={chat}
                currentUser={makeUser('mod_self')}
                onUpdateCustomTitle={onUpdateCustomTitle}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: 'chat.settings.custom_title_btn' }));
        const input = screen.getByPlaceholderText('chat.settings.custom_title_placeholder');
        fireEvent.change(input, { target: { value: 'Night Watch' } });
        fireEvent.click(screen.getByRole('button', { name: 'chat.actions.save' }));

        expect(onUpdateCustomTitle).toHaveBeenCalledWith('mod_self', 'Night Watch');
    });

    it('blocks restricted moderator from editing own custom title when edit_own_tags is false', () => {
        const chat = makeChat({
            my_role: 'moderator',
            my_permissions: makePermissions({
                edit_own_tags: false,
                delete_messages: true,
            }),
            participants: [
                { user: makeUser('mod_self'), role: 'moderator', custom_title: 'Guard' },
            ],
        });

        render(
            <GroupSettingsModal
                isOpen={true}
                onClose={vi.fn()}
                chat={chat}
                currentUser={makeUser('mod_self')}
            />
        );

        expect(
            screen.queryByRole('button', { name: 'chat.settings.custom_title_btn' })
        ).not.toBeInTheDocument();
    });

    it('sends null when clearing custom title and mirrors ChatPolicy priority for member(500) vs moderator(100)', () => {
        const onUpdateCustomTitle = vi.fn();
        const highMemberRole = makeRole(5, 'Elite', 500);
        const chat = makeChat({
            my_role: 'moderator',
            my_permissions: makePermissions({
                edit_own_tags: true,
                delete_messages: true,
                restrict_members: true,
                kick_members: true,
                ban_members: true,
            }),
            roles: [highMemberRole],
            participants_count: 3,
            participants: [
                { user: makeUser('mod_self'), role: 'moderator', custom_title: 'Guard' },
                { user: makeUser('high_member'), role: 'member', custom_role_id: 5, custom_role: highMemberRole },
                { user: makeUser('low_member'), role: 'member', custom_title: 'Old' },
            ],
        });

        render(
            <GroupSettingsModal
                isOpen={true}
                onClose={vi.fn()}
                chat={chat}
                currentUser={makeUser('mod_self')}
                onUpdateCustomTitle={onUpdateCustomTitle}
            />
        );

        // Доступні кнопки тільки для mod_self та low_member (high_member має priority 500 > 100)
        const titleButtons = screen.getAllByRole('button', {
            name: 'chat.settings.custom_title_btn',
        });
        expect(titleButtons).toHaveLength(2);

        fireEvent.click(titleButtons[1]);
        const input = screen.getByPlaceholderText('chat.settings.custom_title_placeholder');
        fireEvent.change(input, { target: { value: '   ' } });
        fireEvent.click(screen.getByRole('button', { name: 'chat.actions.save' }));

        expect(onUpdateCustomTitle).toHaveBeenCalledWith('low_member', null);
    });
});

describe('GroupSettingsModal group deletion section', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('hides delete section for admin', () => {
        const chat = makeChat({
            my_role: 'admin',
            can_delete_group: false,
            participants: [
                { user: makeUser('owner'), role: 'owner' },
                { user: makeUser('admin_user'), role: 'admin' },
            ],
        });

        render(
            <GroupSettingsModal
                isOpen={true}
                onClose={vi.fn()}
                chat={chat}
                currentUser={makeUser('admin_user')}
                onDeleteGroup={vi.fn()}
            />
        );

        expect(
            screen.queryByRole('button', { name: 'chat.info_modal.delete_group_btn' })
        ).not.toBeInTheDocument();
    });

    it('hides delete section for owner when backend sets can_delete_group to false', () => {
        const chat = makeChat({
            my_role: 'owner',
            can_delete_group: false,
            participants: [{ user: makeUser('owner'), role: 'owner' }],
        });

        render(
            <GroupSettingsModal
                isOpen={true}
                onClose={vi.fn()}
                chat={chat}
                currentUser={makeUser('owner')}
                onDeleteGroup={vi.fn()}
            />
        );

        expect(
            screen.queryByRole('button', { name: 'chat.info_modal.delete_group_btn' })
        ).not.toBeInTheDocument();
    });

    it('hides delete section when onDeleteGroup handler is omitted', () => {
        const chat = makeChat({
            my_role: 'owner',
            can_delete_group: true,
            participants: [{ user: makeUser('owner'), role: 'owner' }],
        });

        render(
            <GroupSettingsModal
                isOpen={true}
                onClose={vi.fn()}
                chat={chat}
                currentUser={makeUser('owner')}
            />
        );

        expect(
            screen.queryByRole('button', { name: 'chat.info_modal.delete_group_btn' })
        ).not.toBeInTheDocument();
    });

    it('requires two-step confirmation, supports back/cancel, and invokes onDeleteGroup and onClose', () => {
        const onDeleteGroup = vi.fn();
        const onClose = vi.fn();
        const chat = makeChat({
            my_role: 'owner',
            can_delete_group: true,
            participants: [{ user: makeUser('owner'), role: 'owner' }],
        });

        render(
            <GroupSettingsModal
                isOpen={true}
                onClose={onClose}
                chat={chat}
                currentUser={makeUser('owner')}
                onDeleteGroup={onDeleteGroup}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: 'chat.info_modal.delete_group_btn' }));
        expect(screen.getByText('chat.info_modal.delete_group_step1_title')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'chat.actions.cancel' }));
        expect(screen.queryByText('chat.info_modal.delete_group_step1_title')).not.toBeInTheDocument();
        expect(onDeleteGroup).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: 'chat.info_modal.delete_group_btn' }));
        fireEvent.click(screen.getByRole('button', { name: 'chat.info_modal.delete_group_step1_confirm' }));
        expect(screen.getByText('chat.info_modal.delete_group_step2_title')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'chat.info_modal.delete_group_back' }));
        expect(screen.getByText('chat.info_modal.delete_group_step1_title')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'chat.info_modal.delete_group_step1_confirm' }));
        fireEvent.click(screen.getByRole('button', { name: 'chat.info_modal.delete_group_step2_confirm' }));

        expect(onDeleteGroup).toHaveBeenCalledTimes(1);
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});