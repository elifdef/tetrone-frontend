import { Node, mergeAttributes } from '@tiptap/core';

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
            },
            shortcode: {
                default: null,
                parseHTML: (element: HTMLElement) =>
                    element.getAttribute('alt')?.replace(/^:|:$/g, '') ||
                    element.getAttribute('data-shortcode'),
            },
            src: {
                default: null,
                parseHTML: (element: HTMLElement) => element.getAttribute('src'),
            },
            poster: {
                default: null,
                parseHTML: (element: HTMLElement) =>
                    element.getAttribute('poster') || element.getAttribute('data-poster'),
            },
            packName: {
                default: null,
                parseHTML: (element: HTMLElement) => element.getAttribute('data-pack-name'),
            },
            isAnimated: {
                default: false,
                parseHTML: (element: HTMLElement) =>
                    element.tagName === 'VIDEO' || element.getAttribute('data-animated') === 'true',
            },
        };
    },

    parseHTML() {
        return [{ tag: 'img.micro-sticker' }, { tag: 'video.micro-sticker' }];
    },

    renderHTML({ HTMLAttributes }) {
        let packName = (HTMLAttributes.packName || HTMLAttributes['data-pack-name']) as string | undefined;
        const src = typeof HTMLAttributes.src === 'string' ? HTMLAttributes.src : '';
        const poster = typeof HTMLAttributes.poster === 'string' ? HTMLAttributes.poster : '';

        if (!packName && src) {
            const match = src.match(/\/storage\/emojis\/([^/]+)\//);
            if (match) {
                packName = match[1];
            }
        }

        const shortcode = typeof HTMLAttributes.shortcode === 'string' ? HTMLAttributes.shortcode : '';
        const isWebm = /\.webm($|\?)/i.test(src);

        if (isWebm) {
            return [
                'video',
                mergeAttributes(HTMLAttributes, {
                    class: 'micro-sticker cursor-pointer hover:opacity-80 transition-opacity inline-block align-middle',
                    src,
                    ...(poster ? { poster, 'data-poster': poster } : {}),
                    'data-shortcode': shortcode,
                    'data-pack-name': packName || '',
                    'data-animated': 'true',
                    autoplay: 'true',
                    loop: 'true',
                    muted: 'true',
                    playsinline: 'true',
                }),
            ];
        }

        return [
            'img',
            mergeAttributes(HTMLAttributes, {
                class: 'micro-sticker cursor-pointer hover:opacity-80 transition-opacity',
                src,
                alt: `:${shortcode}:`,
                'data-shortcode': shortcode,
                'data-pack-name': packName || '',
            }),
        ];
    },
});