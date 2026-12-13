import { useState, useEffect, useRef, useId } from 'react';
import { useClientSettings } from '@/hooks/useClientSettings';

const activeSlotIds = new Set<string>();
const slotListeners = new Set<() => void>();

export function notifyAnimationSlotListeners() {
    slotListeners.forEach((fn) => fn());
}

export function subscribeAnimationSlots(listener: () => void): () => void {
    slotListeners.add(listener);
    return () => {
        slotListeners.delete(listener);
    };
}

export function claimAnimationSlot(id: string, maxSlots: number): boolean {
    if (maxSlots === 0) {
        return true;
    }
    if (activeSlotIds.has(id)) {
        return true;
    }
    if (activeSlotIds.size < maxSlots) {
        activeSlotIds.add(id);
        return true;
    }
    return false;
}

export function releaseAnimationSlot(id: string) {
    if (activeSlotIds.delete(id)) {
        notifyAnimationSlotListeners();
    }
}

export interface StickerMediaProps {
    url?: string;
    posterUrl?: string | null;
    isAnimated?: boolean;
    isProcessing?: boolean;
    alt: string;
    className?: string;
    forcePlay?: boolean;
    showGifBadge?: boolean;
}

export function isVideoWebm(url?: string): boolean {
    if (!url) return false;
    return /\.webm($|\?)/i.test(url);
}

export function isGifUrl(url?: string): boolean {
    if (!url) return false;
    return /\.gif($|\?)/i.test(url);
}

export default function StickerMedia({
    url = '',
    posterUrl = null,
    isAnimated,
    isProcessing = false,
    alt,
    className = '',
    forcePlay = false,
    showGifBadge = false,
}: StickerMediaProps) {
    const slotId = useId();
    const containerRef = useRef<HTMLSpanElement | null>(null);
    const { settings } = useClientSettings();

    const [isVisible, setIsVisible] = useState<boolean>(forcePlay);
    const [isHovered, setIsHovered] = useState<boolean>(false);
    const [hasSlot, setHasSlot] = useState<boolean>(false);

    const animated = Boolean(isAnimated) || isVideoWebm(url) || isGifUrl(url);
    const webmReady = isVideoWebm(url) && !isProcessing;
    const staticFallbackSrc = posterUrl || (!isVideoWebm(url) ? url : '');

    useEffect(() => {
        if (!animated || forcePlay) {
            setIsVisible(true);
            return;
        }

        const el = containerRef.current;
        if (!el || typeof IntersectionObserver === 'undefined') {
            setIsVisible(true);
            return;
        }

        const observer = new IntersectionObserver(
            (entries) => {
                const entry = entries[0];
                setIsVisible(Boolean(entry?.isIntersecting));
            },
            { rootMargin: '60px' }
        );

        observer.observe(el);
        return () => observer.disconnect();
    }, [animated, forcePlay]);

    useEffect(() => {
        if (!animated || !webmReady) {
            releaseAnimationSlot(slotId);
            setHasSlot(false);
            return;
        }

        if (forcePlay || (isHovered && settings.playStickerOnHover)) {
            setHasSlot(true);
            return;
        }

        if (!settings.autoplayAnimatedStickers || !isVisible) {
            releaseAnimationSlot(slotId);
            setHasSlot(false);
            return;
        }

        const tryClaim = () => {
            const granted = claimAnimationSlot(slotId, settings.maxConcurrentAnimatedStickers);
            setHasSlot(granted);
        };

        tryClaim();
        const unsubscribe = subscribeAnimationSlots(tryClaim);

        return () => {
            unsubscribe();
            releaseAnimationSlot(slotId);
        };
    }, [
        animated,
        webmReady,
        forcePlay,
        isHovered,
        isVisible,
        settings.autoplayAnimatedStickers,
        settings.maxConcurrentAnimatedStickers,
        settings.playStickerOnHover,
        slotId,
    ]);

    if (!animated) {
        return <img src={url} alt={alt} className={className} />;
    }

    const shouldPlayVideo =
        webmReady &&
        (forcePlay ||
            (isHovered && settings.playStickerOnHover) ||
            (settings.autoplayAnimatedStickers && isVisible && hasSlot));

    return (
        <span
            ref={containerRef}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            className="relative inline-flex items-center justify-center w-full h-full"
        >
            {shouldPlayVideo ? (
                <video
                    src={url}
                    poster={staticFallbackSrc || undefined}
                    autoPlay
                    loop
                    muted
                    playsInline
                    className={className}
                />
            ) : (
                <img src={staticFallbackSrc || url} alt={alt} className={className} />
            )}

            {showGifBadge && !shouldPlayVideo && (
                <span className="absolute bottom-[1px] right-[1px] px-[3px] py-[0px] text-[8px] leading-[11px] font-bold bg-black/65 text-white pointer-events-none">
                    GIF
                </span>
            )}
        </span>
    );
}