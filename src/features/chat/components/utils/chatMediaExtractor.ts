import { isAudioFile, isImageFile, isVideoFile } from '@utils/fileTypes';
import { parseRichText } from './messageParser';
import type {
    ChatAttachmentPreview,
    ChatMessageItem,
    SharedEntityData,
    SharedEntityType,
} from '@/types/chat';
import type { UserData } from '@/types/user';
import { hasTipTapChildren, isTipTapTextNode, type TipTapNode } from '@/types/tiptap';

export const SHARED_ENTITY_TYPES: readonly SharedEntityType[] = [
    'post',
    'comment',
    'user',
    'space',
    'sticker_pack',
    'chat',
];

export function isSharedEntityType(value: unknown): value is SharedEntityType {
    return (
        typeof value === 'string' &&
        (SHARED_ENTITY_TYPES as readonly string[]).includes(value)
    );
}

export interface FlattenedChatFile extends Omit<ChatAttachmentPreview, 'url'> {
    url: string;
    messageId: string;
    createdAt: string;
}

export interface ExtractedChatLink {
    url: string;
    text?: string;
    messageId: string;
    createdAt: string;
}

export interface ExtractedSharedEntity {
    key: string;
    entityType: SharedEntityType;
    shareable: SharedEntityData;
    messageId: string;
    createdAt: string;
    author: UserData | null;
    authorType: 'user' | 'group';
    isMine: boolean;
}

export interface ExtractedChatMediaResult {
    photos: FlattenedChatFile[];
    videos: FlattenedChatFile[];
    mediaFiles: FlattenedChatFile[];
    audioFiles: FlattenedChatFile[];
    documentFiles: FlattenedChatFile[];
    links: ExtractedChatLink[];
    sharedItems: ExtractedSharedEntity[];
}

const PLAIN_URL_REGEX = /https?:\/\/[^\s<>"')]+/gi;

export function isSafeUrl(url: string | null | undefined, allowBlob = false): boolean {
    if (!url) return false;
    const trimmed = url.trim();
    if (trimmed.startsWith('/')) {
        return !trimmed.startsWith('//');
    }
    if (allowBlob && /^blob:/i.test(trimmed)) {
        return true;
    }
    return /^https?:\/\//i.test(trimmed);
}

function getSafeTimestamp(iso: string): number {
    const ms = new Date(iso).getTime();
    return Number.isNaN(ms) ? 0 : ms;
}

export function extractChatMedia(messages: ChatMessageItem[]): ExtractedChatMediaResult {
    const photos: FlattenedChatFile[] = [];
    const videos: FlattenedChatFile[] = [];
    const mediaFiles: FlattenedChatFile[] = [];
    const audioFiles: FlattenedChatFile[] = [];
    const documentFiles: FlattenedChatFile[] = [];
    const links: ExtractedChatLink[] = [];
    const sharedItems: ExtractedSharedEntity[] = [];
    const seenLinks = new Set<string>();

    const activeMessages = messages.filter((msg) => !msg.is_system);

    const allFiles: FlattenedChatFile[] = activeMessages
        .flatMap((msg) =>
            (msg.files || []).reduce<FlattenedChatFile[]>((acc, file) => {
                if (typeof file.url === 'string' && isSafeUrl(file.url, true)) {
                    acc.push({
                        ...file,
                        url: file.url,
                        messageId: msg.uuid,
                        createdAt: msg.created_at,
                    });
                }
                return acc;
            }, [])
        )
        .sort((a, b) => getSafeTimestamp(b.createdAt) - getSafeTimestamp(a.createdAt));

    allFiles.forEach((file) => {
        if (isVideoFile(file)) {
            videos.push(file);
            mediaFiles.push(file);
        } else if (isImageFile(file)) {
            photos.push(file);
            mediaFiles.push(file);
        } else if (isAudioFile(file)) {
            audioFiles.push(file);
        } else {
            documentFiles.push(file);
        }
    });

    activeMessages.forEach((msg) => {
        if (msg.shareable && isSharedEntityType(msg.shareable.type)) {
            sharedItems.push({
                key: `${msg.uuid}-${msg.shareable.type}`,
                entityType: msg.shareable.type,
                shareable: msg.shareable,
                messageId: msg.uuid,
                createdAt: msg.created_at,
                author: msg.author ?? null,
                authorType: msg.author_type ?? 'user',
                isMine: Boolean(msg.isMine),
            });
        }

        const doc = parseRichText(msg.text);
        if (!doc?.content) return;

        const pushLink = (rawUrl: string, text?: string) => {
            const cleanUrl = rawUrl.trim().replace(/[.,;:!?]+$/, '');
            if (!isSafeUrl(cleanUrl)) return;
            const key = `${msg.uuid}|${cleanUrl}`;
            if (seenLinks.has(key)) return;
            seenLinks.add(key);
            links.push({
                url: cleanUrl,
                text,
                messageId: msg.uuid,
                createdAt: msg.created_at,
            });
        };

        const walk = (nodes: TipTapNode[]) => {
            nodes.forEach((node) => {
                if (isTipTapTextNode(node)) {
                    const linkMark = node.marks?.find((m) => m.type === 'link');
                    const href = typeof linkMark?.attrs?.href === 'string' ? linkMark.attrs.href : null;
                    if (href) {
                        pushLink(href, node.text);
                    } else if (typeof node.text === 'string') {
                        const matches = node.text.match(PLAIN_URL_REGEX);
                        matches?.forEach((match) => pushLink(match));
                    }
                }
                if (hasTipTapChildren(node)) {
                    walk(node.content);
                }
            });
        };

        walk(doc.content);
    });

    links.sort((a, b) => getSafeTimestamp(b.createdAt) - getSafeTimestamp(a.createdAt));
    sharedItems.sort((a, b) => getSafeTimestamp(b.createdAt) - getSafeTimestamp(a.createdAt));

    return {
        photos,
        videos,
        mediaFiles,
        audioFiles,
        documentFiles,
        links,
        sharedItems,
    };
}