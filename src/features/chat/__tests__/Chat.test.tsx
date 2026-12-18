import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { extractChatMedia, isSafeUrl } from '../components/utils/chatMediaExtractor';
import { getUsernameBorderColor, getUsernameColorStyle } from '../components/utils/usernameColor';
import { groupMessagesByDay } from '../components/utils/messageGrouper';
import ChatTabs from '../components/ChatTabs';
import ChatMediaGrid from '../components/modals/info/ChatMediaGrid';
import MessageReplyQuote from '../components/MessageReplyQuote';
import ReportMessageModal from '../components/modals/ReportMessageModal';
import GroupInfoSection from '../components/modals/info/GroupInfoSection';
import type { ChatData, ChatMessageItem } from '@/types/chat';
import type { UserData } from '@/types/user';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string) => key,
    }),
}));

vi.mock('@common/RichText', () => ({
    default: ({ text }: { text: unknown }) => (
        <span data-testid="rich-text">{JSON.stringify(text)}</span>
    ),
}));

vi.mock('@components/editor/SmartEditor', () => ({
    default: () => <div data-testid="smart-editor" />,
}));

vi.mock('@components/modals/Modal.jsx', () => ({
    default: ({ children, onClose }: { children: React.ReactNode; onClose: () => void }) => (
        <div>
            <button type="button" onClick={onClose} aria-label="close-modal">
                X
            </button>
            {children}
        </div>
    ),
}));

const makeUser = (username: string, first_name: string): UserData => ({
    username,
    aliases: null,
    first_name,
    last_name: '',
    avatar: null,
    gender: 1,
    is_setup_complete: true,
    is_banned: false,
    is_deleted: false,
    is_verified: false,
    verification_badge: null,
    personalization: null,
});

const owner = makeUser('owner_u', 'Owner');
const admin = makeUser('admin_u', 'Admin');
const member = makeUser('member_u', 'Member');

const groupChat: ChatData = {
    slug: 'gc-test',
    is_saved: false,
    is_group: true,
    is_pinned: false,
    is_typing: false,
    typing_users: [],
    muted_until: null,
    initiator_username: 'owner_u',
    target_user: null,
    title: {
        type: 'doc',
        content: [
            {
                type: 'paragraph',
                content: [
                    { type: 'text', text: 'roflan ' },
                    { type: 'customSticker', attrs: { shortcode: 'sticker_22', src: '/s22.webp' } },
                ],
            },
        ],
    },
    description: null,
    avatar: null,
    participants_count: 3,
    owner_username: 'owner_u',
    participants: [
        { user: owner, role: 'owner' },
        { user: admin, role: 'admin' },
        { user: member, role: 'member' },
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
    created_at: '2026-12-18T00:00:00.000Z',
    updated_at: '2026-12-18T00:00:00.000Z',
};

describe('Chat Part 1 fixes', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('перевіряє безпечність URL і блокує javascript:/protocol-relative', () => {
        expect(isSafeUrl('https://example.com')).toBe(true);
        expect(isSafeUrl('/chat/file/1')).toBe(true);
        expect(isSafeUrl('//evil.com')).toBe(false);
        expect(isSafeUrl('javascript:alert(1)')).toBe(false);
        expect(isSafeUrl('blob:https://app/123', true)).toBe(true);
        expect(isSafeUrl('blob:https://app/123', false)).toBe(false);
    });

    it('витягує медіа, аудіо, документи та TipTap + plain URL посилання без дублів', () => {
        const messages: ChatMessageItem[] = [
            {
                uuid: 'm1',
                created_at: '2026-12-18T10:00:00.000Z',
                text: {
                    type: 'doc',
                    content: [
                        {
                            type: 'paragraph',
                            content: [
                                {
                                    type: 'text',
                                    text: 'Link',
                                    marks: [{ type: 'link', attrs: { href: 'https://example.com' } }],
                                },
                                {
                                    type: 'text',
                                    text: ' also https://example.com and https://tetrone.local.',
                                },
                            ],
                        },
                    ],
                },
                files: [
                    { name: 'photo.png', type: 'image/png', url: 'https://cdn/photo.png' },
                    { name: 'voice.ogg', type: 'audio/ogg', url: 'https://cdn/voice.ogg' },
                    { name: 'doc.pdf', type: 'application/pdf', url: 'https://cdn/doc.pdf' },
                ],
            },
        ];

        const extracted = extractChatMedia(messages);
        expect(extracted.mediaFiles).toHaveLength(1);
        expect(extracted.audioFiles).toHaveLength(1);
        expect(extracted.documentFiles).toHaveLength(1);
        expect(extracted.links.map((l) => l.url)).toEqual([
            'https://example.com',
            'https://tetrone.local',
        ]);
    });

    it('коректно обробляє градієнтний username_color', () => {
        const grad = 'linear-gradient(90deg, #ff0, #0ff)';
        expect(getUsernameColorStyle(grad)?.backgroundImage).toBe(grad);
        expect(getUsernameBorderColor(grad)).toBe('var(--theme-link)');
        expect(getUsernameColorStyle('#123456')).toEqual({ color: '#123456' });
        expect(getUsernameBorderColor('#123456')).toBe('#123456');
    });

    it('групує повідомлення за локальною датою, а не UTC slice', () => {
        const ts = '2026-12-17T23:30:00.000Z';
        const d = new Date(ts);
        const pad = (n: number) => String(n).padStart(2, '0');
        const expectedKey = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

        const groups = groupMessagesByDay(
            [{ uuid: 'm1', created_at: ts, isMine: true, text: null }],
            owner,
            groupChat,
            'uk-UA'
        );
        expect(groups[0].dateKey).toBe(expectedKey);
    });

    it('ChatTabs рендерить назву групи через RichText замість :sticker_22:', () => {
        render(
            <ChatTabs
                openedChats={[groupChat]}
                activeChat={groupChat}
                onSelectChat={vi.fn()}
                onCloseChatTab={vi.fn()}
                onBackToInbox={vi.fn()}
            />
        );

        expect(screen.getByTestId('rich-text')).toBeInTheDocument();
        expect(screen.queryByText(/:sticker_22:/)).not.toBeInTheDocument();
    });

    it('ChatMediaGrid викликає onPreviewImage при кліку на фото і onJumpToMessage при кліку на кнопку переходу', () => {
        const onPreviewImage = vi.fn();
        const onJumpToMessage = vi.fn();

        render(
            <ChatMediaGrid
                mediaFiles={[
                    {
                        url: 'https://cdn/pic.jpg',
                        type: 'image/jpeg',
                        name: 'pic.jpg',
                        messageId: 'msg-42',
                        createdAt: '2026-12-18T10:00:00.000Z',
                    },
                ]}
                onPreviewImage={onPreviewImage}
                onJumpToMessage={onJumpToMessage}
            />
        );

        fireEvent.click(screen.getByAltText('pic.jpg'));
        expect(onPreviewImage).toHaveBeenCalledWith('https://cdn/pic.jpg');

        fireEvent.click(screen.getByLabelText('chat.info_modal.jump_to_message'));
        expect(onJumpToMessage).toHaveBeenCalledWith('msg-42');
    });

    it('MessageReplyQuote викликає onScrollToMessage при кліку', () => {
        const onScrollToMessage = vi.fn();
        render(
            <MessageReplyQuote
                replyTo={{ uuid: 'orig-1', sender_name: 'Owner' }}
                onScrollToMessage={onScrollToMessage}
            />
        );

        fireEvent.click(screen.getByRole('button'));
        expect(onScrollToMessage).toHaveBeenCalledWith('orig-1');
    });

    it('ReportMessageModal блокує порожню скаргу і скидає текст після скасування', () => {
        const onSubmit = vi.fn();
        const onClose = vi.fn();

        render(<ReportMessageModal isOpen={true} onClose={onClose} onSubmit={onSubmit} />);

        const submitBtn = screen.getByText('chat.modals.submit_report');
        expect(submitBtn).toBeDisabled();

        const textarea = screen.getByPlaceholderText('chat.modals.report_placeholder');
        fireEvent.change(textarea, { target: { value: '  Спам  ' } });
        expect(submitBtn).not.toBeDisabled();

        fireEvent.click(screen.getByText('chat.actions.cancel'));
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('GroupInfoSection не дозволяє admin керувати owner та забирає option owner', () => {
        render(
            <MemoryRouter>
                <GroupInfoSection chat={groupChat} currentUser={admin} />
            </MemoryRouter>
        );

        expect(screen.getAllByRole('combobox')).toHaveLength(1);
        expect(screen.queryByRole('option', { name: 'chat.roles.owner' })).not.toBeInTheDocument();
        expect(screen.getAllByText('chat.info_modal.kick')).toHaveLength(1);
    });
});