import { describe, expect, it } from 'vitest';
import { extractChatMedia, isSafeUrl, isSharedEntityType } from '../components/utils/chatMediaExtractor';
import type { ChatMessageItem } from '@/types/chat';

function makeMessage(overrides: Partial<ChatMessageItem>): ChatMessageItem {
    return {
        uuid: 'msg-1',
        text: null,
        created_at: '2026-12-18T12:00:00.000Z',
        ...overrides,
    };
}

describe('chatMediaExtractor', () => {
    it('separates photos and videos while preserving mediaFiles', () => {
        const messages: ChatMessageItem[] = [
            makeMessage({
                uuid: 'm1',
                created_at: '2026-12-18T10:00:00.000Z',
                files: [
                    { name: 'photo.jpg', type: 'image', url: 'https://cdn.example/photo.jpg' },
                    { name: 'clip.mp4', type: 'video', url: 'https://cdn.example/clip.mp4' },
                    { name: 'track.mp3', type: 'audio', url: 'https://cdn.example/track.mp3' },
                    { name: 'doc.pdf', type: 'document', url: 'https://cdn.example/doc.pdf' },
                ],
            }),
        ];

        const result = extractChatMedia(messages);

        expect(result.photos).toHaveLength(1);
        expect(result.photos[0].name).toBe('photo.jpg');
        expect(result.videos).toHaveLength(1);
        expect(result.videos[0].name).toBe('clip.mp4');
        expect(result.mediaFiles).toHaveLength(2);
        expect(result.audioFiles).toHaveLength(1);
        expect(result.documentFiles).toHaveLength(1);
    });

    it('rejects unsafe URLs and extracts deduplicated links', () => {
        const messages: ChatMessageItem[] = [
            makeMessage({
                uuid: 'm2',
                files: [
                    { name: 'bad.jpg', type: 'image', url: 'javascript:alert(1)' },
                    { name: 'proto.jpg', type: 'image', url: '//evil.example/a.jpg' },
                ],
                text: {
                    type: 'doc',
                    content: [
                        {
                            type: 'paragraph',
                            content: [
                                {
                                    type: 'text',
                                    text: 'Safe https://example.com and https://example.com.',
                                },
                                {
                                    type: 'text',
                                    text: 'Evil',
                                    marks: [{ type: 'link', attrs: { href: 'javascript:void(0)' } }],
                                },
                            ],
                        },
                    ],
                },
            }),
        ];

        const result = extractChatMedia(messages);

        expect(result.photos).toHaveLength(0);
        expect(result.links).toHaveLength(1);
        expect(result.links[0].url).toBe('https://example.com');
        expect(isSafeUrl('https://example.com')).toBe(true);
        expect(isSafeUrl('/api/v1/chat/slug/files/token')).toBe(true);
        expect(isSafeUrl('javascript:alert(1)')).toBe(false);
        expect(isSafeUrl('//evil.example')).toBe(false);
    });

    it('extracts supported shared entities and skips system messages', () => {
        const messages: ChatMessageItem[] = [
            makeMessage({
                uuid: 'sys',
                is_system: true,
                shareable: { type: 'user', user: { username: 'ignored' } as never },
            }),
            makeMessage({
                uuid: 'm-space',
                created_at: '2026-12-18T11:00:00.000Z',
                shareable: {
                    type: 'space',
                    space: {
                        name: 'Space A',
                        username: 'space-a',
                        aliases: null,
                        description: null,
                        rules: null,
                        links: null,
                        privacy_type: 'public',
                        posting_rule: 'all',
                        is_members_hidden: false,
                        avatar: null,
                        owner: null,
                        is_member: null,
                        membership_status: null,
                        member_role: null,
                        can_view_content: true,
                        is_notifications_muted: false,
                        members_count: 10,
                        pending_requests_count: null,
                        preview_members: null,
                        created_at: null,
                    },
                },
            }),
            makeMessage({
                uuid: 'm-chat',
                created_at: '2026-12-18T12:00:00.000Z',
                shareable: {
                    type: 'chat',
                    chat: {
                        is_group: true,
                        title: { type: 'doc', content: [] },
                        avatar: null,
                        participants_count: 5,
                    },
                },
            }),
        ];

        const result = extractChatMedia(messages);

        expect(result.sharedItems).toHaveLength(2);
        expect(result.sharedItems[0].entityType).toBe('chat');
        expect(result.sharedItems[1].entityType).toBe('space');
        expect(isSharedEntityType('sticker_pack')).toBe(true);
        expect(isSharedEntityType('unknown_entity')).toBe(false);
    });
});