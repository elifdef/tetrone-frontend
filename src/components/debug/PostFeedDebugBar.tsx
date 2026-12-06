import type { MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { openFeedDebugModal, useTetroneDebug } from '@utils/debug';
import { notifySuccess } from '@components/common/Notify';
import type { PostFeedDebug } from '@features/post/types/post';

interface PostFeedDebugBarProps {
    feedDebug?: PostFeedDebug | null;
    postId?: number | string;
    authorUsername?: string;
}

function formatNumber(value: unknown, digits = 4): string | null {
    if (typeof value !== 'number' || Number.isNaN(value)) return null;
    return Number.isInteger(value) ? String(value) : value.toFixed(digits).replace(/\.?0+$/, '');
}

export default function PostFeedDebugBar({
    feedDebug,
    postId,
    authorUsername,
}: PostFeedDebugBarProps) {
    const { t } = useTranslation();
    const isDebug = useTetroneDebug();

    if (!isDebug || !feedDebug || typeof feedDebug !== 'object') {
        return null;
    }

    const finalPosition =
        typeof feedDebug.rank?.final_position === 'number' ? feedDebug.rank.final_position : null;
    const finalScore = formatNumber(feedDebug.final_score, 4);

    const handleOpenModal = (e: MouseEvent<HTMLElement>) => {
        e.stopPropagation();
        openFeedDebugModal({ postId, feedDebug, authorUsername });
    };

    const handleCopyJson = (e: MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        const payload = JSON.stringify(
            {
                post_id: postId ?? null,
                author: authorUsername ?? null,
                feed_debug: feedDebug,
            },
            null,
            2
        );
        navigator.clipboard?.writeText(payload);
        notifySuccess(t('debug.copied'));
    };

    return (
        <div
            onClick={handleOpenModal}
            data-testid="post-feed-debug-bar"
            className="w-full mt-[6px] border border-border bg-bg-box/90 hover:border-theme-brand px-[8px] py-[4px] text-[10px] font-mono text-text-main flex flex-wrap items-center justify-between gap-[6px] cursor-pointer select-none"
        >
            <div className="flex flex-wrap items-center gap-[6px]">
                <span className="px-[4px] py-[0px] bg-theme-brand text-white font-bold uppercase text-[9px]">
                    {t('debug.feed_badge')}
                    {finalPosition !== null ? ` #${finalPosition}` : ''}
                </span>

                {feedDebug.feed_type && (
                    <span className="px-[4px] border border-border bg-bg-page text-theme-link text-[9px]">
                        {feedDebug.feed_type}
                    </span>
                )}

                {feedDebug.feed_mode && (
                    <span className="px-[4px] border border-border bg-bg-page text-text-main font-bold text-[9px]">
                        {feedDebug.feed_mode}
                    </span>
                )}

                {finalScore !== null && (
                    <span className="text-green-500 font-bold">
                        {t('debug.feed_score')}: {finalScore}
                    </span>
                )}
            </div>

            <div className="flex items-center gap-[8px]">
                <button
                    type="button"
                    onClick={handleOpenModal}
                    className="text-theme-link hover:underline cursor-pointer bg-transparent border-0 p-0 text-[10px]"
                >
                    {t('debug.feed_open_modal')}
                </button>
                <button
                    type="button"
                    onClick={handleCopyJson}
                    className="text-text-muted hover:text-text-main cursor-pointer bg-transparent border-0 p-0 text-[10px]"
                >
                    JSON
                </button>
            </div>
        </div>
    );
}