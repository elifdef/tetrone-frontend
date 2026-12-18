import type { KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '@ui/Button';
import { CloseSvg } from '@ui/Icons.jsx';

export interface ChatSearchBarProps {
    isOpen: boolean;
    query: string;
    onChange: (value: string) => void;
    onClose: () => void;
}

export default function ChatSearchBar({
    isOpen,
    query,
    onChange,
    onClose,
}: ChatSearchBarProps) {
    const { t } = useTranslation();

    if (!isOpen) return null;

    const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Escape') {
            onClose();
        }
    };

    return (
        <div className="flex items-center gap-[6px] px-[12px] py-[6px] bg-header-bg border-b border-border">
            <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => onChange(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={t('chat.actions.search_placeholder')}
                className="flex-1 px-[8px] py-[4px] text-[11px] bg-bg-box text-text-main border border-border outline-none focus:border-theme-link"
            />
            {query && (
                <Button
                    variant="secondary"
                    onClick={() => onChange('')}
                    title={t('chat.modals.clear_selection')}
                    aria-label={t('chat.modals.clear_selection')}
                >
                    {t('chat.modals.clear_selection')}
                </Button>
            )}
            <Button
                variant="secondary"
                onClick={onClose}
                title={t('action.close')}
                aria-label={t('action.close')}
            >
                <CloseSvg size={11} />
            </Button>
        </div>
    );
}