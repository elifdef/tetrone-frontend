import {useState, useRef, useEffect, useCallback, useMemo, type PointerEvent as ReactPointerEvent, type MouseEvent as ReactMouseEvent} from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import StickerMedia from './StickerMedia';

export interface HoldPreviewSticker {
    id: number | string;
    shortcode: string;
    url?: string;
    src?: string;
    poster_url?: string | null;
    is_animated?: boolean;
    is_processing?: boolean;
    keywords?: string | null;
}

const HOLD_DELAY_MS = 240;
const MOVE_CANCEL_THRESHOLD_PX = 8;

export function useStickerHoldPreview<T extends HoldPreviewSticker>(stickers: T[]) {
    const [previewSticker, setPreviewSticker] = useState<T | null>(null);

    const holdTimerRef = useRef<number | null>(null);
    const startCoordsRef = useRef<{ x: number; y: number } | null>(null);
    const activePreviewRef = useRef<T | null>(null);
    const suppressNextClickRef = useRef<boolean>(false);

    const stickersById = useMemo(() => {
        const map = new Map<string, T>();
        for (const item of stickers) {
            map.set(String(item.id), item);
        }
        return map;
    }, [stickers]);

    const clearHoldTimer = useCallback(() => {
        if (holdTimerRef.current !== null) {
            window.clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
        }
    }, []);

    const stopPreview = useCallback(() => {
        clearHoldTimer();
        startCoordsRef.current = null;

        if (activePreviewRef.current !== null) {
            activePreviewRef.current = null;
            setPreviewSticker(null);
            suppressNextClickRef.current = true;

            const swallowClick = (ev: MouseEvent) => {
                ev.preventDefault();
                ev.stopPropagation();
                suppressNextClickRef.current = false;
            };

            window.addEventListener('click', swallowClick, { capture: true, once: true });
            window.setTimeout(() => {
                window.removeEventListener('click', swallowClick, { capture: true });
                suppressNextClickRef.current = false;
            }, 80);
        }
    }, [clearHoldTimer]);

    useEffect(() => {
        const handleWindowPointerMove = (e: PointerEvent) => {
            if (activePreviewRef.current === null) {
                if (holdTimerRef.current !== null && startCoordsRef.current) {
                    const dx = Math.abs(e.clientX - startCoordsRef.current.x);
                    const dy = Math.abs(e.clientY - startCoordsRef.current.y);
                    if (dx > MOVE_CANCEL_THRESHOLD_PX || dy > MOVE_CANCEL_THRESHOLD_PX) {
                        clearHoldTimer();
                        startCoordsRef.current = null;
                    }
                }
                return;
            }

            const targetEl = document.elementFromPoint(e.clientX, e.clientY);
            const stickerBtn = targetEl?.closest<HTMLElement>('[data-sticker-preview-id]');
            const hoveredId = stickerBtn?.dataset.stickerPreviewId;

            if (hoveredId) {
                const nextSticker = stickersById.get(hoveredId);
                if (nextSticker && String(nextSticker.id) !== String(activePreviewRef.current.id)) {
                    activePreviewRef.current = nextSticker;
                    setPreviewSticker(nextSticker);
                }
            }
        };

        const handleWindowPointerUp = () => {
            stopPreview();
        };

        window.addEventListener('pointermove', handleWindowPointerMove, { passive: true });
        window.addEventListener('pointerup', handleWindowPointerUp);
        window.addEventListener('pointercancel', handleWindowPointerUp);
        window.addEventListener('blur', handleWindowPointerUp);

        return () => {
            clearHoldTimer();
            window.removeEventListener('pointermove', handleWindowPointerMove);
            window.removeEventListener('pointerup', handleWindowPointerUp);
            window.removeEventListener('pointercancel', handleWindowPointerUp);
            window.removeEventListener('blur', handleWindowPointerUp);
        };
    }, [clearHoldTimer, stickersById, stopPreview]);

    const getTriggerProps = useCallback(
        (sticker: T) => ({
            'data-sticker-preview-id': String(sticker.id),
            onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
                if (e.button !== 0) return;

                clearHoldTimer();
                startCoordsRef.current = { x: e.clientX, y: e.clientY };

                holdTimerRef.current = window.setTimeout(() => {
                    holdTimerRef.current = null;
                    activePreviewRef.current = sticker;
                    setPreviewSticker(sticker);
                }, HOLD_DELAY_MS);
            },
            onContextMenu: (e: ReactMouseEvent<HTMLElement>) => {
                if (activePreviewRef.current !== null || holdTimerRef.current !== null) {
                    e.preventDefault();
                }
            },
        }),
        [clearHoldTimer]
    );

    return {
        previewSticker,
        getTriggerProps,
    };
}

export interface StickerHoldPreviewOverlayProps {
    sticker: HoldPreviewSticker | null;
}

export function StickerHoldPreviewOverlay({ sticker }: StickerHoldPreviewOverlayProps) {
    const { t } = useTranslation();

    if (!sticker || typeof document === 'undefined') {
        return null;
    }

    const imageSrc = sticker.url || sticker.src || '';

    return createPortal(
        <div
            aria-hidden="true"
            className="fixed inset-0 z-[9999] pointer-events-none flex items-center justify-center bg-black/35 backdrop-blur-[1px] select-none"
        >
            <div className="flex flex-col items-center max-w-[260px] px-[16px] py-[14px] bg-bg-box border border-border shadow-[0_8px_28px_rgba(0,0,0,0.45)] animate-[fadeIn_0.12s_ease-out]">
                <div className="w-[152px] h-[152px] bg-bg-page border border-border/80 p-[10px] flex items-center justify-center mb-[10px]">
                    {imageSrc && (
                        <StickerMedia
                            url={imageSrc}
                            posterUrl={sticker.poster_url}
                            isAnimated={sticker.is_animated}
                            isProcessing={sticker.is_processing}
                            alt={sticker.shortcode}
                            forcePlay={true}
                            className="max-w-full max-h-full object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.18)]"
                        />
                    )}
                </div>

                <div className="text-[13px] font-bold font-mono text-theme-link text-center break-all">
                    :{sticker.shortcode}:
                </div>

                {sticker.keywords && (
                    <div className="mt-[4px] text-[10px] text-text-muted text-center line-clamp-2">
                        {sticker.keywords}
                    </div>
                )}

                <div className="mt-[8px] pt-[6px] border-t border-border/70 w-full text-center text-[9px] text-text-muted">
                    {t('stickers.hold_preview_hint')}
                </div>
            </div>
        </div>,
        document.body
    );
}