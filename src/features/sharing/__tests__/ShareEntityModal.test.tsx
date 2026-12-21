import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ShareEntityModal from '../components/ShareEntityModal';
import ChatService from '@/services/chat.service';
import type { ChatData, ChatPermissionsData } from '@/types/chat';
import type { TipTapDoc } from '@/types/tiptap';

const mockNotifySuccess = vi.fn();
const mockNotifyError = vi.fn();

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string) => key,
    }),
}));

vi.mock('@common/Notify', () => ({
    notifySuccess: (...args: unknown[]) => mockNotifySuccess(...args),
    notifyError: (...args: unknown[]) => mockNotifyError(...args),
}));

vi.mock('@/app/providers/auth-context', () => ({
    useAuth: () => ({
        user: { username: 'andrii', first_name: 'Andrii', last_name: 'Bernyk', avatar: null },
    }),
}));

vi.mock('@/services/chat.service', () => ({
    default: {
        getChats: vi.fn(),
        sendMessage: vi.fn(),
    },
}));

vi.mock('@/features/stickers/service/sticker.service', () => ({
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
        getSpacesList: () => ({
            onSuccess: (cb: (res: { spaces: unknown[] }) => void) => {
                cb({ spaces: [] });
                return { onError: () => ({}) };
            },
        }),
    },
}));

vi.mock('@/components/editor/SmartEditor', () => ({
    default: () => <div data-testid="smart-editor" />,
}));

vi.mock('@/components/editor/IdentitySwitcher', () => ({
    default: () => <div data-testid="identity-switcher" />,
}));

vi.mock('@features/post/components/PostItem', () => ({
    default: ({ post }: { post: { id: string | number } }) => (
        <div data-testid="post-preview">{String(post.id)}</div>
    ),
}));

vi.mock('@common/RichText', () => ({
    default: ({ text }: { text: TipTapDoc | string | null }) => (
        <span>
            {typeof text === 'string'
                ? text
                : text?.content?.[0]?.content?.[0]?.text ?? ''}
        </span>
    ),
}));

vi.mock('@ui/Avatar', () => ({
    default: () => <span data-testid="avatar" />,
}));

vi.mock('@ui/Icons', () => ({
    GroupIcon: () => <span data-testid="group-icon" />,
    CloseIcon: () => <span data-testid="close-icon" />,
}));

const makeDoc = (text: string): TipTapDoc => ({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

const fullPermissions: ChatPermissionsData = {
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
};

const makeChat = (overrides: Partial<ChatData> = {}): ChatData => ({
    slug: 'chat-1',
    is_saved: false,
    is_group: true,
    is_pinned: false,
    is_typing: false,
    typing_users: [],
    muted_until: null,
    initiator_username: 'owner',
    target_user: null,
    title: makeDoc('General Group'),
    description: null,
    avatar: null,
    participants_count: 5,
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
    created_at: '2026-12-20T10:00:00Z',
    updated_at: '2026-12-20T10:00:00Z',
    my_permissions: fullPermissions,
    ...overrides,
});

const mockHandle = <T,>(onSuccessPayload: T) => {
    const handle = {
        onSuccess: (cb: (res: T) => void) => {
            cb(onSuccessPayload);
            return handle;
        },
        onError: () => handle,
        onFinally: (cb: () => void) => {
            cb();
            return handle;
        },
    };
    return handle;
};

const renderModal = (props: React.ComponentProps<typeof ShareEntityModal>) => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
        <QueryClientProvider client={queryClient}>
            <ShareEntityModal {...props} />
        </QueryClientProvider>
    );
};

describe('ShareEntityModal', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('shows groups without send_share_* permission as disabled with reason and filters blocked chats', async () => {
        const allowedGroup = makeChat({
            slug: 'allowed-group',
            title: makeDoc('Allowed Group'),
            my_permissions: fullPermissions,
        });
        const restrictedGroup = makeChat({
            slug: 'restricted-group',
            title: makeDoc('Restricted Group'),
            my_permissions: {
                ...fullPermissions,
                send_share_spaces: false,
            },
        });
        const blockedPrivate = makeChat({
            slug: 'blocked-dm',
            is_group: false,
            is_blocked: true,
            target_user: {
                username: 'blocked_user',
                first_name: 'Blocked',
                last_name: 'User',
                avatar: null,
                gender: 1,
                is_setup_complete: true,
                is_banned: false,
                is_deleted: false,
                is_verified: false,
                verification_badge: null,
                personalization: null,
            },
        });

        vi.mocked(ChatService.getChats).mockReturnValue(
            mockHandle({
                code: 'CHATS_RETRIEVED',
                chats: [allowedGroup, restrictedGroup, blockedPrivate],
            }) as never
        );
        vi.mocked(ChatService.sendMessage).mockReturnValue(
            mockHandle({ code: 'MESSAGE_SENT' }) as never
        );

        const onClose = vi.fn();

        renderModal({
            isOpen: true,
            onClose,
            initialTab: 'chat',
            shareable: { type: 'space', id: 'dev_club' },
            titlePreview: 'Dev Club',
        });

        expect(await screen.findByText('Allowed Group')).toBeInTheDocument();
        expect(screen.getByText('Restricted Group')).toBeInTheDocument();
        expect(screen.getByText('code.ERR_PERMISSION_SHARE_SPACE')).toBeInTheDocument();
        expect(screen.queryByText('@blocked_user')).not.toBeInTheDocument();

        const sendButtons = screen.getAllByText('chat.share.send_btn');
        expect(sendButtons[0]).not.toBeDisabled();
        expect(sendButtons[1]).toBeDisabled();

        fireEvent.click(sendButtons[1]);
        expect(ChatService.sendMessage).not.toHaveBeenCalled();

        fireEvent.click(sendButtons[0]);
        await waitFor(() => {
            expect(ChatService.sendMessage).toHaveBeenCalledWith(
                'allowed-group',
                null,
                [],
                { type: 'space', id: 'dev_club' }
            );
        });
        expect(onClose).toHaveBeenCalled();
    });

    it('switches between chat and wall tabs and falls back to titlePreview on wall tab', async () => {
        vi.mocked(ChatService.getChats).mockReturnValue(
            mockHandle({ code: 'CHATS_RETRIEVED', chats: [] }) as never
        );

        renderModal({
            isOpen: true,
            onClose: vi.fn(),
            initialTab: 'chat',
            shareable: { type: 'space', id: 'dev_club' },
            titlePreview: 'Dev Club Fallback',
        });

        expect(await screen.findByText('chat.share.no_chats')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('tab', { name: 'action.share_to_wall' }));

        expect(screen.getByRole('tab', { name: 'action.share_to_wall' })).toHaveAttribute(
            'aria-selected',
            'true'
        );
        expect(screen.getByText('Dev Club Fallback')).toBeInTheDocument();
        expect(screen.getByText('post.share_to_wall_submit')).toBeInTheDocument();
    });
});