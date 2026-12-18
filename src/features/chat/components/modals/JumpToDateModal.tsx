import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '@ui/Button';
import Modal from '@components/modals/Modal.jsx';

export interface JumpToDateModalProps {
    isOpen: boolean;
    onClose: () => void;
    selectedDate: string;
    onChangeDate: (date: string) => void;
    onJump: () => void;
}

export default function JumpToDateModal({
    isOpen,
    onClose,
    selectedDate,
    onChangeDate,
    onJump,
}: JumpToDateModalProps) {
    const { t } = useTranslation();

    if (!isOpen) return null;

    const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!selectedDate) return;
        onJump();
    };

    return (
        <Modal
            isOpen={true}
            onClose={onClose}
            title={t('chat.viewer.select_date_title')}
            sizeClass="modal-sm"
            bodyClassName="p-[15px]"
        >
            <form onSubmit={handleSubmit} className="flex flex-col gap-[10px] text-[11px]">
                <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => onChangeDate(e.target.value)}
                    className="p-[6px] bg-bg-box border border-border text-text-main outline-none"
                />
                <div className="flex justify-end gap-[8px]">
                    <Button type="button" variant="secondary" onClick={onClose}>
                        {t('chat.actions.cancel')}
                    </Button>
                    <Button type="submit" variant="primary" disabled={!selectedDate}>
                        {t('chat.modals.jump_to_date')}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}