import { useTranslation } from 'react-i18next';
import PollCreator from '@features/post/components/PollCreator';
import Modal from '@components/modals/Modal';
import type { PollCreatorModalProps } from '@features/post/types/post';

export default function PollCreatorModal({ isOpen, onClose, pollData, onSave }: PollCreatorModalProps) {
    const { t } = useTranslation();

    if (!isOpen) return null;

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={t('poll.create_title')}
            sizeClass="modal-md"
            bodyClassName="!p-[12px]"
        >
            <PollCreator
                initialData={pollData}
                onSave={onSave}
                onCancel={onClose}
            />
        </Modal>
    );
}
