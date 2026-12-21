import { useTranslation } from 'react-i18next';
import Button from '@ui/Button';

export type ShareTriggerVariant =
    | 'button'
    | 'sidebar'
    | 'mobile'
    | 'menu-item'
    | 'inline';

export interface ShareTriggerButtonProps {
    onClick: () => void;
    variant?: ShareTriggerVariant;
    label?: string;
    disabled?: boolean;
    className?: string;
    title?: string;
}

const ShareArrowIcon = () => (
    <svg
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="shrink-0"
    >
        <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" />
        <polyline points="16 6 12 2 8 6" />
        <line x1="12" y1="2" x2="12" y2="15" />
    </svg>
);

export default function ShareTriggerButton({
    onClick,
    variant = 'button',
    label,
    disabled = false,
    className = '',
    title,
}: ShareTriggerButtonProps) {
    const { t } = useTranslation();
    const resolvedLabel = label ?? t('action.share');

    if (variant === 'button') {
        return (
            <Button
                type="button"
                variant="secondary"
                disabled={disabled}
                title={title}
                onClick={onClick}
                className={`inline-flex items-center justify-center gap-[5px] ${className}`}
            >
                <ShareArrowIcon />
                <span>{resolvedLabel}</span>
            </Button>
        );
    }

    if (variant === 'sidebar') {
        return (
            <button
                type="button"
                disabled={disabled}
                title={title}
                onClick={onClick}
                className={`inline-flex items-center justify-center gap-[5px] py-[5px] px-[8px] bg-bg-page hover:bg-theme-header-bg text-text-muted hover:text-theme-link border border-border text-[11px] text-center w-full transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${className}`}
            >
                <ShareArrowIcon />
                <span>{resolvedLabel}</span>
            </button>
        );
    }

    if (variant === 'mobile') {
        return (
            <button
                type="button"
                disabled={disabled}
                title={title}
                onClick={onClick}
                className={`inline-flex items-center gap-[5px] py-[5px] px-[8px] bg-bg-page hover:bg-theme-header-bg text-text-muted hover:text-theme-link border border-border text-[11px] cursor-pointer shrink-0 disabled:opacity-60 disabled:cursor-not-allowed ${className}`}
            >
                <ShareArrowIcon />
                <span>{resolvedLabel}</span>
            </button>
        );
    }

    if (variant === 'menu-item') {
        return (
            <button
                type="button"
                disabled={disabled}
                title={title}
                onClick={onClick}
                className={`bg-transparent border-none text-left px-2 py-1 text-[11px] text-text-main cursor-pointer hover:bg-theme-link hover:text-white flex items-center gap-[6px] w-full disabled:opacity-60 disabled:cursor-not-allowed ${className}`}
            >
                <ShareArrowIcon />
                <span>{resolvedLabel}</span>
            </button>
        );
    }

    return (
        <button
            type="button"
            disabled={disabled}
            title={title}
            onClick={onClick}
            className={`bg-transparent border-none text-theme-link text-[11px] inline-flex items-center gap-[4px] p-0 cursor-pointer hover:underline outline-none disabled:opacity-60 disabled:cursor-not-allowed ${className}`}
        >
            <ShareArrowIcon />
            <span>{resolvedLabel}</span>
        </button>
    );
}