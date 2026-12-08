import fetchClient from '@/api/client';
import { clearStickerPacksCache, type PickerStickerPack } from '@components/editor/StickerPicker';
import type {
    StickerCatalogResponse,
    StickerItem,
    StickerPackItem,
    StickerPackMutationResponse,
} from '@/types/sticker';

export interface MyStickerPacksResponse {
    code?: string;
    packs?: StickerPackItem[];
    data?: PickerStickerPack[];
}

export interface GlobalStickerPacksResponse {
    code?: string;
    packs?: Array<{
        id: number;
        title: string;
        cover_url: string | null;
    }>;
}

export interface BulkRenameItemPayload {
    id: number | string;
    shortcode: string;
}

export interface StickerPackPayload {
    title?: string;
    description?: string | null;
    is_published?: boolean;
    cover?: File | Blob | null;
    cover_sticker_id?: number | string | null;
    stickers?: BulkRenameItemPayload[];
}

export interface StickerItemPayload {
    file?: File | Blob | null;
    shortcode?: string;
    keywords?: string;
}

const StickerService = {
    getCatalog: (queryString = '') => {
        const prefix = queryString && !queryString.startsWith('?') ? '?' : '';
        return fetchClient<StickerCatalogResponse>(`/stickers/catalog${prefix}${queryString}`);
    },

    getMyPacks: () => fetchClient<MyStickerPacksResponse>('/stickers/my'),

    getPackInfo: (shortName: string) =>
        fetchClient<{ code?: string; pack?: StickerPackItem }>(
            `/stickers/${encodeURIComponent(shortName)}/info`
        ),

    searchGlobalPacks: (query = '') => {
        const qs = query.trim() ? `?filter[search]=${encodeURIComponent(query.trim())}` : '';
        return fetchClient<GlobalStickerPacksResponse>(`/stickers/catalog${qs}`);
    },

    createPack: (data: Required<Pick<StickerPackPayload, 'title'>> & StickerPackPayload) => {
        clearStickerPacksCache();
        const formData = new FormData();
        formData.append('title', data.title);
        if (data.description !== undefined && data.description !== null) {
            formData.append('description', data.description);
        }
        formData.append('is_published', data.is_published ? '1' : '0');
        if (data.cover) formData.append('cover', data.cover);

        return fetchClient<StickerPackMutationResponse>('/stickers/packs', {
            method: 'POST',
            body: formData,
        });
    },

    updatePack: (shortName: string, data: StickerPackPayload) => {
        clearStickerPacksCache();
        const formData = new FormData();
        formData.append('_method', 'PUT');

        if (data.title !== undefined) formData.append('title', data.title);
        if (data.description !== undefined) formData.append('description', data.description ?? '');
        if (data.is_published !== undefined) {
            formData.append('is_published', data.is_published ? '1' : '0');
        }
        if (data.cover) {
            formData.append('cover', data.cover);
        } else if (data.cover_sticker_id !== undefined && data.cover_sticker_id !== null) {
            formData.append('cover_sticker_id', String(data.cover_sticker_id));
        }

        if (data.stickers && data.stickers.length > 0) {
            data.stickers.forEach((item, index) => {
                formData.append(`stickers[${index}][id]`, String(item.id));
                formData.append(`stickers[${index}][shortcode]`, item.shortcode);
            });
        }

        return fetchClient<StickerPackMutationResponse>(
            `/stickers/packs/${encodeURIComponent(shortName)}`,
            {
                method: 'POST',
                body: formData,
            }
        );
    },

    deletePack: (shortName: string) => {
        clearStickerPacksCache();
        return fetchClient(`/stickers/packs/${encodeURIComponent(shortName)}`, { method: 'DELETE' });
    },

    installPack: (shortName: string) => {
        clearStickerPacksCache();
        return fetchClient(`/stickers/packs/${encodeURIComponent(shortName)}/install`, {
            method: 'POST',
        });
    },

    uninstallPack: (shortName: string) => {
        clearStickerPacksCache();
        return fetchClient(`/stickers/packs/${encodeURIComponent(shortName)}/uninstall`, {
            method: 'DELETE',
        });
    },

    reorderPacks: (packShortNames: string[]) => {
        clearStickerPacksCache();
        return fetchClient('/stickers/reorder-packs', {
            method: 'PUT',
            body: { pack_short_names: packShortNames },
        });
    },

    addSticker: (
        shortName: string,
        data: Required<Pick<StickerItemPayload, 'file' | 'shortcode'>> & StickerItemPayload
    ) => {
        clearStickerPacksCache();
        const formData = new FormData();
        if (data.file) formData.append('file', data.file);
        formData.append('shortcode', data.shortcode);
        if (data.keywords) formData.append('keywords', data.keywords);

        return fetchClient<{ code?: string; sticker?: StickerItem }>(
            `/stickers/packs/${encodeURIComponent(shortName)}/items`,
            {
                method: 'POST',
                body: formData,
            }
        );
    },

    updateSticker: (id: number | string, data: StickerItemPayload) => {
        clearStickerPacksCache();
        const formData = new FormData();
        formData.append('_method', 'PUT');

        if (data.file) formData.append('file', data.file);
        if (data.shortcode) formData.append('shortcode', data.shortcode);
        if (data.keywords !== undefined) formData.append('keywords', data.keywords);

        return fetchClient<{ code?: string; sticker?: StickerItem }>(`/stickers/${id}`, {
            method: 'POST',
            body: formData,
        });
    },

    deleteSticker: (id: number | string) => {
        clearStickerPacksCache();
        return fetchClient(`/stickers/${id}`, { method: 'DELETE' });
    },

    bulkDeleteStickers: (shortName: string, stickerIds: Array<number | string>) => {
        clearStickerPacksCache();
        return fetchClient<{ code?: string; deleted_count?: number }>(
            `/stickers/packs/${encodeURIComponent(shortName)}/items`,
            {
                method: 'DELETE',
                body: {
                    sticker_ids: stickerIds.map((id) => Number(id)),
                },
            }
        );
    },

    reorderStickers: (
        shortName: string,
        items: Array<number | string | Record<string, unknown>>
    ) =>
        fetchClient(`/stickers/packs/${encodeURIComponent(shortName)}/reorder`, {
            method: 'PUT',
            body: { items },
        }),

    getStickerInfo: (shortcode: string) =>
        fetchClient(`/stickers/${encodeURIComponent(shortcode)}/info`),

    reportPack: (shortName: string, reason: string) =>
        fetchClient(`/stickers/packs/${encodeURIComponent(shortName)}/report`, {
            method: 'POST',
            body: { reason },
        }),
};

export default StickerService;