import { useState, useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from '@components/modals/Modal';
import Button from '@ui/Button';

export interface DoubleConfirmModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    title: ReactNode;
    step1Message: ReactNode;
    step2Message: ReactNode;
    step1ConfirmLabel?: string;
    step2ConfirmLabel?: string;
    cancelLabel?: string;
    backLabel?: string;
    isProcessing?: boolean;
}

const WarningTriangleIcon = () => (
    <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="shrink-0"
    >
        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
);

export default function DoubleConfirmModal({
    isOpen,
    onClose,
    onConfirm,
    title,
    step1Message,
    step2Message,
    step1ConfirmLabel,
    step2ConfirmLabel,
    cancelLabel,
    backLabel,
    isProcessing = false,
}: DoubleConfirmModalProps) {
    const { t } = useTranslation();
    const [step, setStep] = useState<1 | 2>(1);

    useEffect(() => {
        if (isOpen) {
            setStep(1);
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const handleClose = () => {
        if (isProcessing) return;
        setStep(1);
        onClose();
    };

    const handleFinalConfirm = () => {
        if (isProcessing) return;
        onConfirm();
    };

    const footer = (
        <div className="flex items-center justify-between gap-[8px] w-full">
            <Button
                type="button"
                variant="secondary"
                disabled={isProcessing}
                onClick={step === 2 ? () => setStep(1) : handleClose}
            >
                {step === 2 ? backLabel || t('action.go_back') : cancelLabel || t('action.cancel')}
            </Button>
            {step === 1 ? (
                <Button
                    key="confirm-step-1"
                    type="button"
                    variant="danger"
                    disabled={isProcessing}
                    onClick={() => setStep(2)}
                >
                    {step1ConfirmLabel || t('action.continue')}
                </Button>
            ) : (
                <Button
                    key="confirm-step-2"
                    type="button"
                    variant="danger"
                    disabled={isProcessing}
                    onClick={handleFinalConfirm}
                >
                    {step2ConfirmLabel || t('action.delete_permanently')}
                </Button>
            )}
        </div>
    );

    return (
        <Modal
            isOpen={true}
            onClose={handleClose}
            title={title}
            sizeClass="modal-sm"
            footer={footer}
        >
            <div className="flex flex-col gap-[12px]">
                <div className="flex items-center justify-between gap-[8px]">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-theme-error">
                        {t('chat.modals.confirm_step_badge', { step, total: 2 })}
                    </span>
                    <div className="flex items-center gap-[4px] w-[72px]">
                        <span className="h-[4px] flex-1 bg-theme-error" />
                        <span
                            className={`h-[4px] flex-1 transition-colors ${
                                step === 2 ? 'bg-theme-error' : 'bg-border'
                            }`}
                        />
                    </div>
                </div>

                <div
                    className={`flex items-start gap-[10px] p-[10px] border text-[11px] leading-[1.45] ${
                        step === 2
                            ? 'bg-theme-error/10 border-theme-error text-text-main'
                            : 'bg-bg-page border-border text-text-main'
                    }`}
                >
                    <span className="text-theme-error mt-[1px]">
                        <WarningTriangleIcon />
                    </span>
                    <div className="min-w-0 break-words">
                        {step === 1 ? step1Message : step2Message}
                    </div>
                </div>
            </div>
        </Modal>
    );
}