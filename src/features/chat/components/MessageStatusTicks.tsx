import { useTranslation } from 'react-i18next';
import type { ChatMessageItem } from '@/types/chat';

export interface MessageStatusTicksProps {
    msg: Pick<ChatMessageItem, 'read_at' | 'status' | 'isMine'>;
    timeString: string;
}

export default function MessageStatusTicks({ msg, timeString }: MessageStatusTicksProps) {
    const { t } = useTranslation();

    const isSending = msg.status === 'sending';
    const isError = msg.status === 'error';
    const isRead = Boolean(msg.read_at || msg.status === 'read');

    const title = isSending
        ? t('chat.status.sending')
        : isError
          ? t('chat.status.error')
          : isRead
            ? t('chat.status.read')
            : t('chat.status.sent');

    return (
        <div className="text-[10px] text-text-muted flex items-center gap-[3px]">
            <span>{timeString}</span>
            {msg.isMine && (
                <span className="inline-flex items-center select-none" title={title}>
                    {isSending ? (
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" className="text-text-muted" stroke="currentColor" strokeWidth="2">
                            <circle cx="12" cy="12" r="9" />
                            <polyline points="12 7 12 12 15 14" />
                        </svg>
                    ) : isError ? (
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" className="text-theme-error" stroke="currentColor" strokeWidth="2.2">
                            <circle cx="12" cy="12" r="9" />
                            <line x1="12" y1="8" x2="12" y2="12.5" />
                            <circle cx="12" cy="16" r="0.8" fill="currentColor" />
                        </svg>
                    ) : isRead ? (
                        <svg width="14" height="10" viewBox="0 0 16 11" fill="none" className="text-theme-link">
                            <path d="M11.5 1.5L5.5 8.5L2.5 5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                            <path d="M14.5 1.5L8.5 8.5L7 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                    ) : (
                        <svg width="11" height="10" viewBox="0 0 12 11" fill="none" className="text-text-muted">
                            <path d="M10 2L4.5 8.5L1.5 5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                    )}
                </span>
            )}
        </div>
    );
}