import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import ChatInfoModal from '../components/ChatInfoModal';
import type { ChatData, ChatMessageItem } from '@/types/chat';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string) => key,
    }),
}));

vi.mock('@ui/ImagePreviewModal', () => ({
    default: ({
        isOpen,
        imageUrl,
        onClose,
    }: {
        isOpen: boolean;
        imageUrl: string | null;
        onClose: () => void;
    }) =>
        isOpen ? (
            <div data-testid="image-preview">
                <span>{imageUrl}</span>
                <button type="button" onClick={onClose}>
                    close-image
                </button>
            </div>
        ) : null,
}));

vi.mock('../components/modals/info/VideoPreviewModal', () => ({
    default: ({
        video,
        onClose,
    }: {
        video: { url: string } | null;
        onClose: () => void;
    }) =>
        video ? (
            <div data-testid="video-preview">
                <span>{video.url}</span>
                <button type="button" onClick={onClose}>
                    close-video
                </button>
            </div>
        ) : null,
}));

vi.mock('../components/modals/info/GroupInfoSection', () => ({
    default: ({ onOpenSettings }: { onOpenSettings?: () => void }) => (
        <div data-testid="group-info">
            {onOpenSettings && (
                <button type="button" onClick={onOpenSettings}>
                    open-settings
                </button>
            )}
        </div>
    ),
}));

vi.mock('../components/modals/info/PrivateChatInfoSection', () => ({
    default: () => <div data-testid="private-info" />,
}));

vi.mock('../components/modals/GroupSettingsModal', () => ({
    default: ({
        isOpen,
        onDeleteGroup,
    }: {
        isOpen: boolean;
        onDeleteGroup?: () => void;
    }) =>
        isOpen ? (
            <div data-testid="group-settings">
                {onDeleteGroup && (
                    <button type="button" onClick={onDeleteGroup}>
                        settings-delete-group
                    </button>
                )}
            </div>
        ) : null,
}));

const baseChat: ChatData = {
    slug: 'grp-1',
    is_saved: false,
    is_group: true,
    is_pinned: false,
    is_typing: false,
    typing_users: [],
    muted_until: null,
    initiator_username: 'alice',
    target_user: null,
    title: { type: 'doc', content: [] },
    description: null,
    avatar: null,
    participants_count: 3,
    owner_username: 'alice',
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
    my_role: 'owner',
};

const sampleMessages: ChatMessageItem[] = [
    {
        uuid: 'm-photo',
        text: null,
        created_at: '2026-12-18T10:00:00.000Z',
        files: [{ name: 'pic.jpg', type: 'image', url: 'https://cdn.example/pic.jpg' }],
    },
    {
        uuid: 'm-video',
        text: null,
        created_at: '2026-12-18T10:05:00.000Z',
        files: [{ name: 'vid.mp4', type: 'video', url: 'https://cdn.example/vid.mp4' }],
    },
    {
        uuid: 'm-chat',
        text: null,
        created_at: '2026-12-18T10:10:00.000Z',
        shareable: {
            type: 'chat',
            chat: {
                is_group: true,
                title: {
                    type: 'doc',
                    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Shared Room' }] }],
                },
                avatar: null,
                participants_count: 12,
            },
        },
    },
];

describe('ChatInfoModal', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('returns null when chat is null', () => {
        const { container } = render(
            <MemoryRouter>
                <ChatInfoModal chat={null} onClose={vi.fn()} />
            </MemoryRouter>
        );
        expect(container.firstChild).toBeNull();
    });

    it('separates photos and videos into dedicated preview modals', () => {
        render(
            <MemoryRouter>
                <ChatInfoModal
                    chat={baseChat}
                    messages={sampleMessages}
                    onClose={vi.fn()}
                />
            </MemoryRouter>
        );

        fireEvent.click(screen.getByRole('tab', { name: /chat\.info_modal\.tab_photos/ }));
        fireEvent.click(screen.getByRole('button', { name: 'pic.jpg' }));
        expect(screen.getByTestId('image-preview')).toBeTruthy();
        expect(screen.queryByTestId('video-preview')).toBeNull();

        fireEvent.click(screen.getByText('close-image'));

        fireEvent.click(screen.getByRole('tab', { name: /chat\.info_modal\.tab_videos/ }));
        fireEvent.click(screen.getByRole('button', { name: 'vid.mp4' }));
        expect(screen.getByTestId('video-preview')).toBeTruthy();
        expect(screen.queryByTestId('image-preview')).toBeNull();
    });

    it('renders shared chat entity as basic card without link to enter chat', () => {
        render(
            <MemoryRouter>
                <ChatInfoModal
                    chat={baseChat}
                    messages={sampleMessages}
                    onClose={vi.fn()}
                />
            </MemoryRouter>
        );

        fireEvent.click(screen.getByRole('tab', { name: /chat\.info_modal\.tab_shared/ }));
        expect(screen.getByText('Shared Room')).toBeTruthy();
        expect(screen.queryByRole('link', { name: /Shared Room/ })).toBeNull();
    });

    it('calls onClose and onScrollToMessage on jump action', () => {
        const onClose = vi.fn();
        const onScrollToMessage = vi.fn();

        render(
            <MemoryRouter>
                <ChatInfoModal
                    chat={baseChat}
                    messages={sampleMessages}
                    onClose={onClose}
                    onScrollToMessage={onScrollToMessage}
                />
            </MemoryRouter>
        );

        fireEvent.click(screen.getByRole('tab', { name: /chat\.info_modal\.tab_shared/ }));
        fireEvent.click(screen.getByRole('button', { name: 'chat.info_modal.jump_to_message' }));

        expect(onClose).toHaveBeenCalledTimes(1);
        vi.advanceTimersByTime(100);
        expect(onScrollToMessage).toHaveBeenCalledWith('m-chat');
    });

    it('renders saved chat summary stats when chat.is_saved is true', () => {
        render(
            <MemoryRouter>
                <ChatInfoModal
                    chat={{ ...baseChat, is_saved: true, is_group: false }}
                    messages={sampleMessages}
                    onClose={vi.fn()}
                />
            </MemoryRouter>
        );

        expect(screen.getByText('chat.saved_messages')).toBeTruthy();
        expect(screen.getByText('chat.info_modal.summary_header')).toBeTruthy();
    });
});