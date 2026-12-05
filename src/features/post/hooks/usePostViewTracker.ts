import { useEffect, type RefObject } from 'react';
import type { Socket } from 'socket.io-client';

interface TrackedTarget {
    postId: string;
    viewToken: string;
}

const MIN_VISIBLE_MS = 1000;
const FLUSH_INTERVAL_MS = 3000;
const VISIBILITY_THRESHOLD = 0.5;

let activeSocket: Socket | null = null;
let sharedObserver: IntersectionObserver | null = null;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let lifecycleListenersBound = false;

const elementTargets = new WeakMap<Element, TrackedTarget>();
const dwellTimers = new Map<string, ReturnType<typeof setTimeout>>();
const seenSessionKeys = new Set<string>();
const pendingByToken = new Map<string, Set<string>>();

function flushPendingViews(): void {
    if (flushTimer !== null) {
        clearTimeout(flushTimer);
        flushTimer = null;
    }

    if (!activeSocket || !activeSocket.connected || pendingByToken.size === 0) {
        return;
    }

    const batches: Array<{ token: string; post_ids: string[] }> = [];
    for (const [token, postIds] of pendingByToken.entries()) {
        if (postIds.size > 0) {
            batches.push({
                token,
                post_ids: Array.from(postIds),
            });
        }
    }

    pendingByToken.clear();

    if (batches.length > 0) {
        activeSocket.emit('posts:seen', { batches });
    }
}

function scheduleFlush(): void {
    if (flushTimer !== null) return;
    flushTimer = setTimeout(() => {
        flushPendingViews();
    }, FLUSH_INTERVAL_MS);
}

function ensureLifecycleListeners(): void {
    if (lifecycleListenersBound || typeof document === 'undefined') return;
    lifecycleListenersBound = true;

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
            flushPendingViews();
        }
    });

    window.addEventListener('pagehide', () => {
        flushPendingViews();
    });
}

function getObserver(): IntersectionObserver | null {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
        return null;
    }

    if (!sharedObserver) {
        sharedObserver = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    const target = elementTargets.get(entry.target);
                    if (!target) continue;

                    const key = `${target.viewToken}:${target.postId}`;
                    const isVisible =
                        entry.isIntersecting && entry.intersectionRatio >= VISIBILITY_THRESHOLD;

                    if (isVisible) {
                        if (seenSessionKeys.has(key) || dwellTimers.has(key)) {
                            continue;
                        }

                        const timer = setTimeout(() => {
                            dwellTimers.delete(key);
                            seenSessionKeys.add(key);

                            let set = pendingByToken.get(target.viewToken);
                            if (!set) {
                                set = new Set<string>();
                                pendingByToken.set(target.viewToken, set);
                            }
                            set.add(target.postId);
                            scheduleFlush();
                        }, MIN_VISIBLE_MS);

                        dwellTimers.set(key, timer);
                    } else {
                        const existingTimer = dwellTimers.get(key);
                        if (existingTimer) {
                            clearTimeout(existingTimer);
                            dwellTimers.delete(key);
                        }
                    }
                }
            },
            { threshold: [VISIBILITY_THRESHOLD] }
        );
    }

    return sharedObserver;
}

export function bindPostViewSocket(socket: Socket | null): void {
    activeSocket = socket;
    if (socket) {
        ensureLifecycleListeners();
        socket.on('connect', flushPendingViews);
    }
}

export function usePostViewTracker(
    ref: RefObject<HTMLElement | null>,
    postId: string | number | undefined,
    viewToken: string | null | undefined,
    enabled = true
): void {
    useEffect(() => {
        const element = ref.current;
        if (!enabled || !element || !postId || !viewToken) {
            return;
        }

        const observer = getObserver();
        if (!observer) return;

        const normalizedPostId = String(postId);
        const key = `${viewToken}:${normalizedPostId}`;

        elementTargets.set(element, {
            postId: normalizedPostId,
            viewToken,
        });
        observer.observe(element);

        return () => {
            observer.unobserve(element);
            elementTargets.delete(element);

            const timer = dwellTimers.get(key);
            if (timer) {
                clearTimeout(timer);
                dwellTimers.delete(key);
            }
        };
    }, [ref, postId, viewToken, enabled]);
}