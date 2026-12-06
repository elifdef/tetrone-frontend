import { useEffect, useState } from 'react';
import type { AttachmentItem } from '@/types/media';
import type { PostFeedDebug } from '@features/post/types/post';

const DEBUG_STORAGE_KEY = 'tetrone_debug';
const DEBUG_CHANGED_EVENT = 'tetrone:debug-changed';

export function isTetroneDebugEnabled(): boolean {
    if (typeof window === 'undefined') return false;
    try {
        const val = window.localStorage.getItem(DEBUG_STORAGE_KEY);
        if (val === null) return false;
        const normalized = val.trim().toLowerCase();
        return normalized !== '' && normalized !== '0' && normalized !== 'false' && normalized !== 'off';
    } catch {
        return false;
    }
}

export function setTetroneDebugEnabled(enabled: boolean): void {
    if (typeof window === 'undefined') return;
    try {
        if (enabled) {
            window.localStorage.setItem(DEBUG_STORAGE_KEY, '1');
        } else {
            window.localStorage.removeItem(DEBUG_STORAGE_KEY);
        }
        window.dispatchEvent(new CustomEvent(DEBUG_CHANGED_EVENT, { detail: { enabled } }));
    } catch {
        // Ігноруємо помилки доступу до localStorage (private mode / quota)
    }
}

export function toggleTetroneDebug(): boolean {
    const next = !isTetroneDebugEnabled();
    setTetroneDebugEnabled(next);
    return next;
}

export function useTetroneDebug(): boolean {
    const [enabled, setEnabled] = useState<boolean>(isTetroneDebugEnabled);

    useEffect(() => {
        const sync = () => setEnabled(isTetroneDebugEnabled());
        window.addEventListener('storage', sync);
        window.addEventListener('focus', sync);
        window.addEventListener(DEBUG_CHANGED_EVENT, sync);
        return () => {
            window.removeEventListener('storage', sync);
            window.removeEventListener('focus', sync);
            window.removeEventListener(DEBUG_CHANGED_EVENT, sync);
        };
    }, []);

    return enabled;
}

export function extractDebugAttachments(payload: unknown): AttachmentItem[] {
    if (!payload || typeof payload !== 'object') return [];
    const record = payload as Record<string, unknown>;
    const candidate = (record.post ?? record.data ?? record) as Record<string, unknown>;
    const attachments = Array.isArray(candidate?.attachments) ? candidate.attachments : [];

    return attachments.filter((item): item is AttachmentItem => {
        if (!item || typeof item !== 'object') return false;
        const att = item as AttachmentItem;
        return ['image', 'video', 'audio'].includes(att.type) && Boolean(att.meta);
    });
}

export function openMediaDebugModal(attachment: AttachmentItem | null | undefined): void {
    if (!attachment) return;
    window.dispatchEvent(
        new CustomEvent<AttachmentItem>('tetrone:media-debug-open', { detail: attachment })
    );
}

export interface FeedDebugModalPayload {
    postId?: number | string;
    feedDebug: PostFeedDebug;
    authorUsername?: string;
}

export function openFeedDebugModal(payload: FeedDebugModalPayload | null | undefined): void {
    if (!payload?.feedDebug) return;
    window.dispatchEvent(
        new CustomEvent<FeedDebugModalPayload>('tetrone:feed-debug-open', { detail: payload })
    );
}