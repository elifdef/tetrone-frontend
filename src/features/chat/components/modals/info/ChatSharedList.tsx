import { useTranslation } from 'react-i18next';
import { useDateFormatter } from '@hooks/useDateFormatter';
import { isSafeUrl } from '../../utils/chatMediaExtractor';
import type { ExtractedChatLink, FlattenedChatFile } from '../../utils/chatMediaExtractor';

export type ChatSharedItem = FlattenedChatFile | ExtractedChatLink;

export interface ChatSharedListProps {
    items?: ChatSharedItem[];
    variant?: 'files' | 'audio' | 'links';
    isLinks?: boolean;
    onJumpToMessage: (messageId: string) => void;
}

const LinkSvg = () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
);

const FileSvg = () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
        <polyline points="13 2 13 9 20 9" />
    </svg>
);

const AudioSvg = () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M9 18V5l12-2v13" />
        <circle cx="6" cy="18" r="3" />
        <circle cx="18" cy="16" r="3" />
    </svg>
);

const ArrowJumpSvg = () => (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <line x1="5" y1="12" x2="19" y2="12" />
        <polyline points="12 5 19 12 12 19" />
    </svg>
);

function formatFileSize(bytes?: number): string | null {
    if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) {
        return null;
    }
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ChatSharedList({
    items = [],
    variant,
    isLinks = false,
    onJumpToMessage,
}: ChatSharedListProps) {
    const { t } = useTranslation();
    const formatDate = useDateFormatter();

    const resolvedVariant: 'files' | 'audio' | 'links' =
        variant ?? (isLinks ? 'links' : 'files');

    if (items.length === 0) {
        const emptyKey =
            resolvedVariant === 'links'
                ? 'chat.info_modal.empty_links'
                : resolvedVariant === 'audio'
                  ? 'chat.info_modal.empty_audio'
                  : 'chat.empty.files';

        return (
            <div className="border border-border bg-bg-page p-[22px] text-center text-[11px] text-text-muted">
                {t(emptyKey)}
            </div>
        );
    }

    return (
        <div className="border border-border bg-bg-box max-h-[340px] overflow-y-auto divide-y divide-border">
            {items.map((item, idx) => {
                const label =
                    resolvedVariant === 'links'
                        ? 'text' in item && item.text?.trim()
                            ? item.text
                            : item.url
                        : 'name' in item
                          ? item.name || item.url
                          : item.url;

                const safeHref = isSafeUrl(item.url, resolvedVariant !== 'links')
                    ? item.url
                    : null;

                const rawSize =
                    'file_size' in item
                        ? (item.file_size ?? item.size)
                        : 'size' in item
                          ? item.size
                          : undefined;
                const formattedSize = formatFileSize(rawSize);

                return (
                    <div
                        key={`${item.messageId}-${item.url}-${idx}`}
                        className="odd:bg-bg-box even:bg-bg-page hover:bg-nav-hover px-[10px] py-[7px] flex flex-col gap-[5px] transition-colors"
                    >
                        <div className="flex items-center justify-between gap-[10px]">
                            <div className="flex items-center gap-[8px] min-w-0 flex-1">
                                <span className="w-[22px] h-[22px] border border-border bg-bg-box text-theme-link flex items-center justify-center shrink-0">
                                    {resolvedVariant === 'links' ? (
                                        <LinkSvg />
                                    ) : resolvedVariant === 'audio' ? (
                                        <AudioSvg />
                                    ) : (
                                        <FileSvg />
                                    )}
                                </span>

                                <div className="min-w-0 flex-1 flex flex-col">
                                    {safeHref ? (
                                        <a
                                            href={safeHref}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            title={item.url}
                                            className="text-[11px] font-bold text-theme-link hover:underline whitespace-nowrap overflow-hidden text-ellipsis"
                                        >
                                            {label}
                                        </a>
                                    ) : (
                                        <span className="text-[11px] text-text-muted whitespace-nowrap overflow-hidden text-ellipsis">
                                            {label}
                                        </span>
                                    )}

                                    <div className="flex items-center gap-[6px] text-[10px] text-text-muted">
                                        {resolvedVariant === 'links' && (
                                            <span className="truncate max-w-[260px]">{item.url}</span>
                                        )}
                                        {formattedSize && <span>{formattedSize}</span>}
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-[8px] shrink-0">
                                <span className="text-[10px] text-text-muted whitespace-nowrap">
                                    {formatDate(item.createdAt)}
                                </span>
                                <button
                                    type="button"
                                    title={t('chat.info_modal.jump_to_message')}
                                    aria-label={t('chat.info_modal.jump_to_message')}
                                    onClick={() => onJumpToMessage(item.messageId)}
                                    className="w-[22px] h-[22px] border border-border bg-bg-box text-theme-link hover:bg-theme-brand hover:text-white cursor-pointer flex items-center justify-center p-0 transition-colors"
                                >
                                    <ArrowJumpSvg />
                                </button>
                            </div>
                        </div>

                        {resolvedVariant === 'audio' && safeHref && (
                            <audio
                                controls
                                preload="none"
                                src={safeHref}
                                className="w-full h-[28px]"
                            />
                        )}
                    </div>
                );
            })}
        </div>
    );
}