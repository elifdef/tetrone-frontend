export interface StickerItem {
    id: number | string;
    shortcode: string;
    url: string;
    poster_url?: string | null;
    is_animated?: boolean;
    is_processing?: boolean;
    keywords?: string | null;
    sort_order?: number;
}

export interface StickerPackItem {
    id: number;
    title: string;
    description?: string | null;
    short_name: string;
    cover_url?: string | null;
    is_published: boolean;
    author: string;
    stickers?: StickerItem[];
    stickers_count: number;
    is_owner: boolean;
    is_installed: boolean;
    is_deleted?: boolean;
    created_at?: string | null;
}

export interface StickerCatalogMeta {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
}

export interface StickerCatalogResponse {
    code?: string;
    packs?: StickerPackItem[];
    meta?: StickerCatalogMeta;
}

export interface StickerPackMutationResponse {
    code?: string;
    pack?: StickerPackItem;
    message?: string;
}

export interface StickerEditorFormPayload {
    id?: number | string;
    file: File | null;
    url: string;
    shortcode: string;
    keywords: string;
    isNew: boolean;
}