import { useTranslation } from 'react-i18next';
import Modal from '../modals/Modal';
import Button from './Button';

export interface ImagePreviewModalProps {
    isOpen: boolean;
    onClose: () => void;
    imageUrl: string | null;
    alt?: string;
    onJumpToMessage?: () => void;
}

export default function ImagePreviewModal({
    isOpen,
    onClose,
    imageUrl,
    alt = '',
    onJumpToMessage,
}: ImagePreviewModalProps) {
    const { t } = useTranslation();

    const footer = (
        <div className="flex items-center justify-end gap-[6px] w-full">
            {onJumpToMessage && (
                <Button type="button" variant="secondary" onClick={onJumpToMessage}>
                    {t('chat.info_modal.jump_to_message')}
                </Button>
            )}
            <Button type="button" variant="secondary" onClick={onClose}>
                {t('action.close')}
            </Button>
        </div>
    );

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={t('support.image_preview')}
            sizeClass="modal-lg"
            bodyClassName="p-[8px] flex items-center justify-center bg-bg-page"
            footer={footer}
        >
            {imageUrl && (
                <img
                    src={imageUrl}
                    alt={alt || t('support.image_preview')}
                    className="max-w-full max-h-[72vh] object-contain p-[3px] bg-bg-box border border-border block"
                />
            )}
        </Modal>
    );
}