import type { TipTapDoc } from './tiptap';

export interface NotificationActor {
    username?: string;
    first_name?: string | null;
    last_name?: string | null;
    avatar?: string | null;
    gender?: number | null;
    is_banned?: boolean;
    is_muted?: boolean;
    is_deleted?: boolean;
    role?: number;
    personalization?: {
        username_color?: string | null;
    } | null;
}

export interface NotificationTarget {
    target_id?: number | string | null;
    target_type?: string | null;
    sub_target_id?: number | string | null;
    parent_id?: number | string | null;
    mentioned?: string | null;
    post_author_username?: string | null;
    preview_text?: TipTapDoc | string | null;
    attachment_type?: 'video' | 'image' | 'audio' | 'document' | 'poll' | string | null;
    attachment_name?: string | null;
    has_media?: boolean;
    media_preview?: string | null;
    reported_type?: string | null;
    reported_content?: string | null;
    report_status?: string | null;
    reason?: string | null;
    ticket_id?: number | string;
    message_id?: number | string;
    ticket_date?: string | null;
}

export interface NotificationPayload {
    space_name?: string;
    space_username?: string;
    space_avatar?: string | null;
    post_id?: number | string;
    old_role?: string;
    new_role?: string;
    [key: string]: unknown;
}

export interface NotificationDisplayConfig {
    actionText: string;
    linkText: string | null;
    linkUrl: string | null;
    snippetText: TipTapDoc | string | null;
    mediaPreview: string | null;
    mediaPosition: 'left' | 'right';
    isReaction?: boolean;
}