import { useTranslation } from 'react-i18next';
import { useDateFormatter } from '@hooks/useDateFormatter';
import type { FlattenedChatFile } from '../../utils/chatMediaExtractor';

export interface ChatMediaGridProps {
    mode: 'photos' | 'videos';
    items?: FlattenedChatFile[];
    onPreviewPhoto?: (file: FlattenedChatFile) => void;
    onPreviewVideo?: (file: FlattenedChatFile) => void;
    onJumpToMessage: (messageId: string) => void;
}

const ArrowJumpSvg = () => (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <line x1="5" y1="12" x2="19" y2="12" />
        <polyline points="12 5 19 12 12 19" />
    </svg>
);

const PlaySvg = () => (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <polygon points="4,2 14,8 4,14" />
    </svg>
);

export default function ChatMediaGrid({
    mode,
    items = [],
    onPreviewPhoto,
    onPreviewVideo,
    onJumpToMessage,
}: ChatMediaGridProps) {
    const { t } = useTranslation();
    const formatDate = useDateFormatter();

    if (items.length === 0) {
        return (
            <div className="border border-border bg-bg-page p-[22px] text-center text-[11px] text-text-muted">
                {mode === 'photos'
                    ? t('chat.info_modal.empty_photos')
                    : t('chat.info_modal.empty_videos')}
            </div>
        );
    }

    if (mode === 'videos') {
        return (
            <div className="border border-border bg-bg-page p-[6px] max-h-[340px] overflow-y-auto">
                <div className="grid grid-cols-3 gap-[6px] max-sm:grid-cols-2">
                    {items.map((file, idx) => (
                        <div
                            key={`${file.messageId}-${file.id ?? file.url}-${idx}`}
                            className="relative group bg-bg-box border border-border flex flex-col"
                        >
                            <button
                                type="button"
                                onClick={() =>
                                    onPreviewVideo
                                        ? onPreviewVideo(file)
                                        : onJumpToMessage(file.messageId)
                                }
                                title={file.name || t('chat.info_modal.video_preview')}
                                aria-label={file.name || t('chat.info_modal.video_preview')}
                                className="relative aspect-[16/10] w-full p-0 border-none bg-black cursor-pointer overflow-hidden block outline-none focus-visible:ring-1 focus-visible:ring-theme-link"
                            >
                                <video
                                    src={file.url}
                                    preload="metadata"
                                    muted
                                    className="w-full h-full object-cover block"
                                />
                                <span className="absolute inset-0 flex items-center justify-center bg-black/25 group-hover:bg-black/40 transition-colors">
                                    <span className="w-[30px] h-[24px] bg-black/75 border border-white/60 text-white flex items-center justify-center">
                                        <PlaySvg />
                                    </span>
                                </span>
                            </button>

                            <div className="flex items-center justify-between gap-[4px] px-[5px] py-[4px] bg-bg-box border-t border-border text-[10px]">
                                <div className="min-w-0 flex flex-col">
                                    <span className="text-text-main truncate font-bold">
                                        {file.name || t('chat.info_modal.video_badge')}
                                    </span>
                                    <span className="text-text-muted text-[9px] truncate">
                                        {formatDate(file.createdAt)}
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    title={t('chat.info_modal.jump_to_message')}
                                    aria-label={t('chat.info_modal.jump_to_message')}
                                    onClick={() => onJumpToMessage(file.messageId)}
                                    className="shrink-0 w-[20px] h-[20px] bg-bg-page border border-border text-theme-link hover:bg-nav-hover cursor-pointer flex items-center justify-center p-0"
                                >
                                    <ArrowJumpSvg />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="border border-border bg-bg-page p-[6px] max-h-[340px] overflow-y-auto">
            <div className="grid grid-cols-4 gap-[6px] max-sm:grid-cols-3">
                {items.map((file, idx) => (
                    <div
                        key={`${file.messageId}-${file.id ?? file.url}-${idx}`}
                        className="relative group aspect-square p-[2px] bg-bg-box border border-border"
                    >
                        <button
                            type="button"
                            onClick={() =>
                                onPreviewPhoto
                                    ? onPreviewPhoto(file)
                                    : onJumpToMessage(file.messageId)
                            }
                            title={file.name || t('chat.info_modal.tab_photos')}
                            aria-label={file.name || t('chat.info_modal.tab_photos')}
                            className="w-full h-full p-0 border-none bg-bg-page cursor-pointer overflow-hidden block outline-none focus-visible:ring-1 focus-visible:ring-theme-link"
                        >
                            <img
                                src={file.url}
                                alt={file.name || ''}
                                loading="lazy"
                                className="w-full h-full object-cover block"
                            />
                        </button>

                        <button
                            type="button"
                            title={t('chat.info_modal.jump_to_message')}
                            aria-label={t('chat.info_modal.jump_to_message')}
                            onClick={() => onJumpToMessage(file.messageId)}
                            className="absolute top-[4px] right-[4px] w-[20px] h-[20px] bg-black/75 border border-white/50 text-white cursor-pointer flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity hover:bg-theme-brand p-0"
                        >
                            <ArrowJumpSvg />
                        </button>
                    </div>
                ))}
            </div>
        </div>
    );
}