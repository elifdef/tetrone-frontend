import { useMemo } from 'react';
import { getMediaCategory } from '@utils/fileTypes';

export interface MediaAttachmentLike {
    id?: number | string;
    type?: string;
    mime_type?: string;
    file_type?: string;
    name?: string;
    original_name?: string;
    file_name?: string;
    url?: string;
    file_url?: string;
    [key: string]: unknown;
}

export interface PostMediaEntities {
    removed_previews?: string[] | null;
    [key: string]: unknown;
}

export interface LocalMediaGroups<TAttachment> {
    images: TAttachment[];
    videos: TAttachment[];
    audios: TAttachment[];
    documents: TAttachment[];
}

export interface YouTubeMediaItem {
    id: string;
    url: string;
    videoId: string;
    isRemoved: boolean;
}

export interface ExternalMediaGroups {
    youtube: YouTubeMediaItem[];
}

export interface UsePostMediaResult<TContent, TAttachment> {
    content: TContent;
    local: LocalMediaGroups<TAttachment>;
    external: ExternalMediaGroups;
}

const YOUTUBE_REGEX =
    /(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})(?:\S+)?/g;

const extractTextFromJSON = (node: unknown): string => {
    if (!node) return '';
    if (typeof node === 'string') return node;

    if (Array.isArray(node)) {
        return node.map((child) => extractTextFromJSON(child)).join('');
    }

    if (typeof node === 'object') {
        let text = '';
        if (
            'type' in node &&
            node.type === 'text' &&
            'text' in node &&
            typeof node.text === 'string'
        ) {
            text += `${node.text} `;
        }
        if ('content' in node && Array.isArray(node.content)) {
            node.content.forEach((child) => {
                text += extractTextFromJSON(child);
            });
        }
        return text;
    }

    return '';
};

export const usePostMedia = <
    TContent = unknown,
    TAttachment extends MediaAttachmentLike = MediaAttachmentLike,
>(
    content: TContent,
    attachments: Array<TAttachment | null | undefined> | null | undefined = [],
    entities: PostMediaEntities | null | undefined = null
): UsePostMediaResult<TContent, TAttachment> => {
    const localMedia = useMemo<LocalMediaGroups<TAttachment>>(() => {
        if (!attachments || attachments.length === 0) {
            return { images: [], videos: [], audios: [], documents: [] };
        }

        const images: TAttachment[] = [];
        const videos: TAttachment[] = [];
        const audios: TAttachment[] = [];
        const documents: TAttachment[] = [];

        attachments.forEach((att) => {
            if (!att) return;
            const kind = getMediaCategory(att);
            if (kind === 'image') images.push(att);
            else if (kind === 'video') videos.push(att);
            else if (kind === 'audio') audios.push(att);
            else documents.push(att);
        });

        return { images, videos, audios, documents };
    }, [attachments]);

    const externalMedia = useMemo<ExternalMediaGroups>(() => {
        if (!content) return { youtube: [] };

        const plainText = extractTextFromJSON(content);

        const youtubeLinks: Array<Omit<YouTubeMediaItem, 'isRemoved'>> = [];
        let ytMatch: RegExpExecArray | null;
        YOUTUBE_REGEX.lastIndex = 0;

        while ((ytMatch = YOUTUBE_REGEX.exec(plainText)) !== null) {
            const videoId = ytMatch[1];
            if (videoId) {
                youtubeLinks.push({
                    id: `yt-${videoId}`,
                    url: ytMatch[0],
                    videoId,
                });
            }
        }

        const uniqueMap = new Map<string, Omit<YouTubeMediaItem, 'isRemoved'>>();
        youtubeLinks.forEach((item) => {
            if (!uniqueMap.has(item.videoId)) {
                uniqueMap.set(item.videoId, item);
            }
        });
        const uniqueYouTube = Array.from(uniqueMap.values());

        const removedList =
            entities && Array.isArray(entities.removed_previews)
                ? entities.removed_previews
                : [];

        return {
            youtube: uniqueYouTube.map((yt) => ({
                ...yt,
                isRemoved: removedList.includes(yt.videoId),
            })),
        };
    }, [content, entities]);

    return { content, local: localMedia, external: externalMedia };
};