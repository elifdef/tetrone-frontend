import { Node } from '@tiptap/core';

const PACK_NAME_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;
const SHORTCODE_REGEX = /^:?[\p{L}\p{N}_+\-]{1,64}:?$/u;
const SAFE_ID_REGEX = /^[a-zA-Z0-9_.:@-]{1,128}$/;

const hasControlChars = (value: string): boolean => {
    for (let i = 0; i < value.length; i += 1) {
        const code = value.charCodeAt(i);
        if (code <= 0x1f || code === 0x7f) {
            return true;
        }
    }
    return false;
};

const isSafeMediaUrl = (value: unknown): value is string => {
    if (typeof value !== 'string') return false;
    const trimmed = value.trim();
    if (!trimmed || hasControlChars(trimmed)) return false;

    if (trimmed.startsWith('/')) {
        return !trimmed.startsWith('//') && !trimmed.startsWith('/\\') && !trimmed.includes('\\');
    }

    try {
        const parsed = new URL(trimmed);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
        return false;
    }
};

const sanitizePackName = (value: unknown): string => {
    if (typeof value !== 'string') return '';
    const trimmed = value.trim();
    return PACK_NAME_REGEX.test(trimmed) ? trimmed : '';
};

const sanitizeShortcode = (value: unknown): string => {
    if (typeof value !== 'string') return '';
    const trimmed = value.trim();
    return SHORTCODE_REGEX.test(trimmed) ? trimmed.replace(/^:|:$/g, '') : '';
};

const sanitizeStickerId = (value: unknown): string | null => {
    if (typeof value === 'number' && Number.isInteger(value) && value > 0) {
        return String(value);
    }
    if (typeof value === 'string') {
        const trimmed = value.trim();
        return SAFE_ID_REGEX.test(trimmed) ? trimmed : null;
    }
    return null;
};

export const CustomStickerNode = Node.create({
    name: 'customSticker',
    group: 'inline',
    inline: true,
    selectable: true,
    draggable: false,

    addAttributes() {
        return {
            id: {
                default: null,
                parseHTML: (element: HTMLElement) =>
                    sanitizeStickerId(element.getAttribute('id')),
            },
            shortcode: {
                default: null,
                parseHTML: (element: HTMLElement) => {
                    const raw =
                        element.getAttribute('alt') ||
                        element.getAttribute('data-shortcode');
                    return sanitizeShortcode(raw) || null;
                },
            },
            src: {
                default: null,
                parseHTML: (element: HTMLElement) => {
                    const raw = element.getAttribute('src');
                    return isSafeMediaUrl(raw) ? raw.trim() : null;
                },
            },
            poster: {
                default: null,
                parseHTML: (element: HTMLElement) => {
                    const raw =
                        element.getAttribute('poster') ||
                        element.getAttribute('data-poster');
                    return isSafeMediaUrl(raw) ? raw.trim() : null;
                },
            },
            packName: {
                default: null,
                parseHTML: (element: HTMLElement) =>
                    sanitizePackName(element.getAttribute('data-pack-name')) || null,
            },
            isAnimated: {
                default: false,
                parseHTML: (element: HTMLElement) =>
                    element.tagName === 'VIDEO' ||
                    element.getAttribute('data-animated') === 'true',
            },
        };
    },

    parseHTML() {
        return [{ tag: 'img.micro-sticker' }, { tag: 'video.micro-sticker' }];
    },

    renderHTML({ HTMLAttributes }: { HTMLAttributes: Record<string, unknown> }) {
        const src = isSafeMediaUrl(HTMLAttributes.src) ? HTMLAttributes.src.trim() : '';
        const poster = isSafeMediaUrl(HTMLAttributes.poster) ? HTMLAttributes.poster.trim() : '';
        let packName = sanitizePackName(HTMLAttributes.packName || HTMLAttributes['data-pack-name']);

        if (!packName && src) {
            const match = src.match(/\/storage\/emojis\/([^/]+)\//);
            if (match) {
                packName = sanitizePackName(match[1]);
            }
        }

        const shortcode = sanitizeShortcode(HTMLAttributes.shortcode);
        const id = sanitizeStickerId(HTMLAttributes.id);

        if (!src) {
            return [
                'span',
                {
                    class: 'micro-sticker',
                    ...(id ? { id } : {}),
                    'data-shortcode': shortcode,
                    'data-pack-name': packName,
                },
            ];
        }

        const isWebm = /\.webm($|\?)/i.test(src);

        if (isWebm) {
            return [
                'video',
                {
                    class: 'micro-sticker cursor-pointer hover:opacity-80 transition-opacity inline-block align-middle',
                    ...(id ? { id } : {}),
                    src,
                    ...(poster ? { poster, 'data-poster': poster } : {}),
                    'data-shortcode': shortcode,
                    'data-pack-name': packName,
                    'data-animated': 'true',
                    autoplay: 'true',
                    loop: 'true',
                    muted: 'true',
                    playsinline: 'true',
                },
            ];
        }

        return [
            'img',
            {
                class: 'micro-sticker cursor-pointer hover:opacity-80 transition-opacity',
                ...(id ? { id } : {}),
                src,
                alt: `:${shortcode}:`,
                'data-shortcode': shortcode,
                'data-pack-name': packName,
            },
        ];
    },
});