import type { KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '@ui/Button';
import { CloseSvg } from '@ui/Icons.jsx';

export interface ChatSearchBarProps {
    isOpen: boolean;
    query: string;
    matchCount: number;
    activeMatchIndex: number;
    hasMoreHistory?: boolean;
    isLoadingMore?: boolean;
    isScanningHistory?: boolean;
    onChange: (value: string) => void;
    onFind?: () => void;
    onSubmit?: () => void;
    onPrevMatch: () => void;
    onNextMatch: () => void;
    onLoadMoreHistory?: () => void;
    onClose: () => void;
}

export default function ChatSearchBar({
    isOpen,
    query,
    matchCount,
    activeMatchIndex,
    hasMoreHistory = false,
    isLoadingMore = false,
    isScanningHistory = false,
    onChange,
    onFind,
    onSubmit,
    onPrevMatch,
    onNextMatch,
    onLoadMoreHistory,
    onClose,
}: ChatSearchBarProps) {
    const { t } = useTranslation();

    if (!isOpen) return null;

    const hasQuery = query.trim().length > 0;
    const isBusy = isLoadingMore || isScanningHistory;
    const counterSuffix = hasMoreHistory ? '+' : '';
    const counterText =
        matchCount > 0
            ? `${activeMatchIndex + 1}/${matchCount}${counterSuffix}`
            : `0/0${counterSuffix}`;
    const canSearchOrStepOlder = matchCount > 0 || hasMoreHistory;

    const handleFindClick = () => {
        if (!hasQuery || isBusy || !canSearchOrStepOlder) return;
        (onFind ?? onPrevMatch)();
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Escape') {
            onClose();
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (!hasQuery || isBusy || !canSearchOrStepOlder) return;
            if (e.shiftKey) {
                onNextMatch();
            } else {
                (onSubmit ?? onFind ?? onPrevMatch)();
            }
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (!hasQuery || isBusy || !canSearchOrStepOlder) return;
            onPrevMatch();
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (!hasQuery || isBusy || matchCount <= 1) return;
            onNextMatch();
        }
    };

    return (
        <div className="flex items-center gap-[6px] px-[12px] py-[6px] bg-header-bg border-b border-border flex-wrap">
            <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => onChange(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={t('chat.actions.search_placeholder')}
                className="flex-1 min-w-[140px] px-[8px] py-[4px] text-[11px] bg-bg-box text-text-main border border-border outline-none focus:border-theme-link"
            />

            {hasQuery && (
                <>
                    <span className="text-[11px] text-text-muted tabular-nums px-[4px] whitespace-nowrap">
                        {counterText}
                    </span>

                    <Button
                        type="button"
                        variant="primary"
                        disabled={isBusy || !canSearchOrStepOlder}
                        onClick={handleFindClick}
                        className="px-[8px] py-[3px] text-[11px]"
                    >
                        {isBusy ? t('common.loading') : t('action.find')}
                    </Button>

                    <Button
                        type="button"
                        variant="secondary"
                        disabled={isBusy || !canSearchOrStepOlder}
                        onClick={onPrevMatch}
                        title={t('chat.search.prev_match')}
                        aria-label={t('chat.search.prev_match')}
                        className="px-[6px] py-[3px]"
                    >
                        <svg
                            width="12"
                            height="12"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            aria-hidden="true"
                        >
                            <polyline points="18 15 12 9 6 15" />
                        </svg>
                    </Button>

                    <Button
                        type="button"
                        variant="secondary"
                        disabled={isBusy || matchCount <= 1}
                        onClick={onNextMatch}
                        title={t('chat.search.next_match')}
                        aria-label={t('chat.search.next_match')}
                        className="px-[6px] py-[3px]"
                    >
                        <svg
                            width="12"
                            height="12"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            aria-hidden="true"
                        >
                            <polyline points="6 9 12 15 18 9" />
                        </svg>
                    </Button>

                    {hasMoreHistory && onLoadMoreHistory && (
                        <Button
                            type="button"
                            variant="secondary"
                            disabled={isBusy}
                            onClick={onLoadMoreHistory}
                            className="px-[7px] py-[3px] text-[10px]"
                        >
                            {isBusy ? t('common.loading') : t('chat.search.load_older')}
                        </Button>
                    )}

                    <Button
                        type="button"
                        variant="secondary"
                        onClick={() => onChange('')}
                        title={t('chat.modals.clear_selection')}
                        aria-label={t('chat.modals.clear_selection')}
                    >
                        {t('chat.modals.clear_selection')}
                    </Button>
                </>
            )}

            <Button
                type="button"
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