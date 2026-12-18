import { useRef, useState, useEffect, useCallback } from 'react';
import type { PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '@ui/Button';
import Modal from '@components/modals/Modal.jsx';

export interface GraffitiModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave?: (dataUrl: string) => void;
}

export default function GraffitiModal({ isOpen, onClose, onSave }: GraffitiModalProps) {
    const { t } = useTranslation();
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const isDrawingRef = useRef(false);
    const [hasStroke, setHasStroke] = useState(false);

    const clearCanvas = useCallback(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        setHasStroke(false);
    }, []);

    useEffect(() => {
        if (isOpen) {
            clearCanvas();
        }
    }, [isOpen, clearCanvas]);

    if (!isOpen) return null;

    const getCanvasPoint = (e: PointerEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        if (!canvas) return null;
        const rect = canvas.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return null;
        return {
            x: (e.clientX - rect.left) * (canvas.width / rect.width),
            y: (e.clientY - rect.top) * (canvas.height / rect.height),
        };
    };

    const startDrawing = (e: PointerEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        const point = getCanvasPoint(e);
        if (!canvas || !point) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        canvas.setPointerCapture(e.pointerId);
        isDrawingRef.current = true;
        ctx.beginPath();
        ctx.moveTo(point.x, point.y);
    };

    const draw = (e: PointerEvent<HTMLCanvasElement>) => {
        if (!isDrawingRef.current) return;
        const canvas = canvasRef.current;
        const point = getCanvasPoint(e);
        if (!canvas || !point) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#2b587a';
        ctx.lineTo(point.x, point.y);
        ctx.stroke();
        if (!hasStroke) setHasStroke(true);
    };

    const stopDrawing = () => {
        isDrawingRef.current = false;
    };

    const handleClose = () => {
        isDrawingRef.current = false;
        setHasStroke(false);
        onClose();
    };

    const handleSave = () => {
        const canvas = canvasRef.current;
        if (!canvas || !hasStroke) return;
        const dataUrl = canvas.toDataURL('image/png');
        onSave?.(dataUrl);
        handleClose();
    };

    return (
        <Modal
            isOpen={true}
            onClose={handleClose}
            title={t('chat.composer.attach.graffiti')}
            sizeClass="modal-md"
            bodyClassName="p-[15px]"
        >
            <div className="flex flex-col items-center gap-[10px]">
                <canvas
                    ref={canvasRef}
                    width={360}
                    height={220}
                    onPointerDown={startDrawing}
                    onPointerMove={draw}
                    onPointerUp={stopDrawing}
                    onPointerCancel={stopDrawing}
                    onPointerLeave={stopDrawing}
                    className="border border-border bg-white cursor-crosshair w-full max-w-[360px] h-auto touch-none"
                />
                <div className="flex justify-between gap-[8px] w-full text-[11px]">
                    <Button type="button" variant="secondary" onClick={clearCanvas} disabled={!hasStroke}>
                        {t('chat.composer.clear_graffiti')}
                    </Button>
                    <div className="flex gap-[8px]">
                        <Button type="button" variant="secondary" onClick={handleClose}>
                            {t('chat.actions.cancel')}
                        </Button>
                        <Button type="button" variant="primary" onClick={handleSave} disabled={!hasStroke}>
                            {t('chat.actions.save')}
                        </Button>
                    </div>
                </div>
            </div>
        </Modal>
    );
}