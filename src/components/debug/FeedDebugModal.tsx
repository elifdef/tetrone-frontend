import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from '@components/modals/Modal';
import InfoBox from '@ui/InfoBox';
import { notifySuccess } from '@components/common/Notify';
import { useTetroneDebug, type FeedDebugModalPayload } from '@utils/debug';

function formatNumber(value: unknown, digits = 4): string | null {
    if (typeof value !== 'number' || Number.isNaN(value)) return null;
    return Number.isInteger(value) ? String(value) : value.toFixed(digits).replace(/\.?0+$/, '');
}

interface DebugTermTooltipProps {
    label: string;
    title: string;
    text: string;
    align?: 'left' | 'right';
    placement?: 'top' | 'bottom';
    className?: string;
}

function DebugTermTooltip({
    label,
    title,
    text,
    align = 'left',
    placement = 'top',
    className = '',
}: DebugTermTooltipProps) {
    const positionClass =
        placement === 'bottom' ? 'top-full mt-[5px]' : 'bottom-full mb-[5px]';
    const alignClass =
        align === 'right' ? 'right-0 max-md:left-0 max-md:right-auto' : 'left-0';

    return (
        <span
            className={`group relative inline-block cursor-help border-b border-dashed border-text-muted ${className}`}
        >
            {label}
            <span
                className={`pointer-events-none absolute ${alignClass} ${positionClass} hidden group-hover:block w-[270px] max-w-[80vw] z-[60] font-tahoma`}
            >
                <InfoBox title={title} text={text} className="!p-[8px]" />
            </span>
        </span>
    );
}

export default function FeedDebugModal() {
    const { t } = useTranslation();
    const isDebug = useTetroneDebug();

    const [isOpen, setIsOpen] = useState(false);
    const [payload, setPayload] = useState<FeedDebugModalPayload | null>(null);
    const [showRaw, setShowRaw] = useState(false);

    useEffect(() => {
        const handleOpen = (event: Event) => {
            const detail = (event as CustomEvent<FeedDebugModalPayload>).detail;
            if (!detail?.feedDebug) return;
            setPayload(detail);
            setShowRaw(false);
            setIsOpen(true);
        };

        window.addEventListener('tetrone:feed-debug-open', handleOpen);
        return () => window.removeEventListener('tetrone:feed-debug-open', handleOpen);
    }, []);

    if (!isDebug || !isOpen || !payload?.feedDebug) {
        return null;
    }

    const { postId, authorUsername, feedDebug } = payload;

    const finalPosition =
        typeof feedDebug.rank?.final_position === 'number' ? feedDebug.rank.final_position : null;
    const esPosition =
        typeof feedDebug.rank?.es_position === 'number' ? feedDebug.rank.es_position : null;
    const diversifiedShift =
        typeof feedDebug.rank?.diversified_shift === 'number' ? feedDebug.rank.diversified_shift : 0;

    const finalScore = formatNumber(feedDebug.final_score, 4);
    const breakdown =
        feedDebug.breakdown && typeof feedDebug.breakdown === 'object' ? feedDebug.breakdown : null;

    const queryBoost = formatNumber(breakdown?.query_boost, 4);
    const baseScore = formatNumber(breakdown?.base_score, 4);
    const engagementContribution = formatNumber(breakdown?.engagement_contribution, 4);
    const textQualityContribution = formatNumber(breakdown?.text_quality_contribution, 4);
    const timeDecay = formatNumber(breakdown?.time_decay, 4);

    const multiplierEntries =
        breakdown?.multipliers && typeof breakdown.multipliers === 'object'
            ? Object.entries(breakdown.multipliers)
            : [];
    const bonusEntries =
        breakdown?.tag_and_word_bonuses && typeof breakdown.tag_and_word_bonuses === 'object'
            ? Object.entries(breakdown.tag_and_word_bonuses)
            : [];
    const reasons = Array.isArray(feedDebug.reasons) ? feedDebug.reasons : [];

    const handleCopyReport = () => {
        const report = JSON.stringify(
            {
                post_id: postId ?? null,
                author: authorUsername ?? null,
                feed_debug: feedDebug,
            },
            null,
            2
        );
        navigator.clipboard?.writeText(report);
        notifySuccess(t('debug.copied'));
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={() => setIsOpen(false)}
            title={t('debug.feed_modal_title', { id: postId ?? '?' })}
            sizeClass="modal-lg"
            footer={
                <div className="flex items-center justify-between w-full">
                    <span className="text-[10px] text-text-muted font-mono">
                        localStorage.tetrone_debug = &quot;{localStorage.getItem('tetrone_debug')}&quot;
                    </span>
                    <div className="flex items-center gap-[8px]">
                        <button
                            type="button"
                            onClick={handleCopyReport}
                            className="px-[10px] py-[4px] bg-bg-input border border-border text-text-main hover:border-theme-brand cursor-pointer"
                        >
                            {t('debug.copy_json')}
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsOpen(false)}
                            className="px-[12px] py-[4px] bg-theme-brand text-white border border-theme-brand cursor-pointer font-bold"
                        >
                            {t('action.close')}
                        </button>
                    </div>
                </div>
            }
        >
            <div className="flex flex-col gap-[10px] text-[11px] font-tahoma">
                {/* Верхня зведена панель */}
                <div className="flex flex-wrap items-center justify-between gap-[8px] bg-bg-page border border-border p-[8px]">
                    <div className="flex flex-wrap items-center gap-[6px]">
                        <span className="font-bold uppercase px-[6px] py-[2px] bg-theme-brand text-white text-[10px]">
                            {t('debug.feed_badge')}
                            {finalPosition !== null ? ` #${finalPosition}` : ''}
                        </span>
                        {feedDebug.feed_type && (
                            <span className="font-bold px-[6px] py-[2px] border border-border bg-bg-box text-theme-link">
                                {feedDebug.feed_type}
                            </span>
                        )}
                        {feedDebug.feed_mode && (
                            <span className="font-bold px-[6px] py-[2px] border border-border bg-bg-box text-text-main">
                                {feedDebug.feed_mode}
                            </span>
                        )}
                        {authorUsername && (
                            <span className="text-text-muted font-mono">@{authorUsername}</span>
                        )}
                    </div>

                    {finalScore !== null && (
                        <div className="font-mono text-[12px]">
                            <DebugTermTooltip
                                label={t('debug.feed_score')}
                                title={t('debug.feed_help_score_title')}
                                text={t('debug.feed_help_score_desc')}
                                align="right"
                                placement="bottom"
                                className="text-text-muted"
                            />
                            <span className="text-text-muted">: </span>
                            <b className="text-green-500">{finalScore}</b>
                        </div>
                    )}
                </div>

                {/* Дві колонки: Позиція + Формула */}
                <div className="grid grid-cols-2 max-md:grid-cols-1 gap-[10px]">
                    <div className="border border-border bg-bg-page p-[8px] flex flex-col gap-[5px]">
                        <div className="font-bold border-b border-border pb-[4px] mb-[2px] text-text-main">
                            {t('debug.feed_section_summary')}
                        </div>
                        <div>
                            <DebugTermTooltip
                                label={t('debug.feed_final_pos')}
                                title={t('debug.feed_help_final_pos_title')}
                                text={t('debug.feed_help_final_pos_desc')}
                                align="left"
                                placement="bottom"
                                className="text-text-muted"
                            />{' '}
                            <b className="font-mono">
                                {finalPosition !== null ? `#${finalPosition}` : '—'}
                            </b>
                        </div>
                        <div>
                            <DebugTermTooltip
                                label={t('debug.feed_es_position')}
                                title={t('debug.feed_help_es_pos_title')}
                                text={t('debug.feed_help_es_pos_desc')}
                                align="left"
                                placement="bottom"
                                className="text-text-muted"
                            />{' '}
                            <b className="font-mono">
                                {esPosition !== null ? `#${esPosition}` : '—'}
                            </b>
                        </div>
                        <div>
                            <DebugTermTooltip
                                label={t('debug.feed_diversified_shift')}
                                title={t('debug.feed_help_shift_title')}
                                text={t('debug.feed_help_shift_desc')}
                                align="left"
                                placement="top"
                                className="text-text-muted"
                            />{' '}
                            <b
                                className={`font-mono ${
                                    diversifiedShift > 0
                                        ? 'text-green-500'
                                        : diversifiedShift < 0
                                          ? 'text-theme-error'
                                          : 'text-text-main'
                                }`}
                            >
                                {diversifiedShift > 0 ? `+${diversifiedShift}` : diversifiedShift}
                            </b>
                        </div>
                        <div>
                            <DebugTermTooltip
                                label={t('debug.feed_type_label')}
                                title={t('debug.feed_help_type_title')}
                                text={t('debug.feed_help_type_desc')}
                                align="left"
                                placement="top"
                                className="text-text-muted"
                            />{' '}
                            <b className="font-mono">{feedDebug.feed_type || '—'}</b>
                        </div>
                        <div>
                            <DebugTermTooltip
                                label={t('debug.feed_mode_label')}
                                title={t('debug.feed_help_mode_title')}
                                text={t('debug.feed_help_mode_desc')}
                                align="left"
                                placement="top"
                                className="text-text-muted"
                            />{' '}
                            <b className="font-mono">{feedDebug.feed_mode || '—'}</b>
                        </div>
                        <div>
                            <DebugTermTooltip
                                label={t('debug.feed_final_score')}
                                title={t('debug.feed_help_score_title')}
                                text={t('debug.feed_help_score_desc')}
                                align="left"
                                placement="top"
                                className="text-text-muted"
                            />{' '}
                            <b className="font-mono text-green-500">{finalScore ?? '—'}</b>
                        </div>
                    </div>

                    <div className="border border-border bg-bg-page p-[8px] flex flex-col gap-[5px]">
                        <div className="font-bold border-b border-border pb-[4px] mb-[2px] text-text-main">
                            {t('debug.feed_section_breakdown')}
                        </div>

                        {breakdown ? (
                            <>
                                <div>
                                    <DebugTermTooltip
                                        label={t('debug.feed_query_boost')}
                                        title={t('debug.feed_help_query_boost_title')}
                                        text={t('debug.feed_help_query_boost_desc')}
                                        align="right"
                                        placement="bottom"
                                        className="text-text-muted"
                                    />{' '}
                                    <b className="font-mono">×{queryBoost ?? '1'}</b>
                                </div>
                                <div>
                                    <DebugTermTooltip
                                        label={t('debug.feed_base')}
                                        title={t('debug.feed_help_base_title')}
                                        text={t('debug.feed_help_base_desc')}
                                        align="right"
                                        placement="bottom"
                                        className="text-text-muted"
                                    />{' '}
                                    <b className="font-mono">{baseScore ?? '—'}</b>
                                </div>
                                <div>
                                    <DebugTermTooltip
                                        label={t('debug.feed_engagement')}
                                        title={t('debug.feed_help_engagement_title')}
                                        text={t('debug.feed_help_engagement_desc')}
                                        align="right"
                                        placement="top"
                                        className="text-text-muted"
                                    />{' '}
                                    <b className="font-mono">+{engagementContribution ?? '0'}</b>
                                </div>
                                <div>
                                    <DebugTermTooltip
                                        label={t('debug.feed_text_quality')}
                                        title={t('debug.feed_help_text_quality_title')}
                                        text={t('debug.feed_help_text_quality_desc')}
                                        align="right"
                                        placement="top"
                                        className="text-text-muted"
                                    />{' '}
                                    <b className="font-mono">+{textQualityContribution ?? '0'}</b>
                                </div>
                                <div>
                                    <DebugTermTooltip
                                        label={t('debug.feed_time_decay')}
                                        title={t('debug.feed_help_time_decay_title')}
                                        text={t('debug.feed_help_time_decay_desc')}
                                        align="right"
                                        placement="top"
                                        className="text-text-muted"
                                    />{' '}
                                    <b className="font-mono">×{timeDecay ?? '1'}</b>
                                </div>

                                {multiplierEntries.length > 0 && (
                                    <div className="mt-[4px] pt-[4px] border-t border-dashed border-border">
                                        <div className="mb-[3px]">
                                            <DebugTermTooltip
                                                label={t('debug.feed_section_multipliers')}
                                                title={t('debug.feed_help_multipliers_title')}
                                                text={t('debug.feed_help_multipliers_desc')}
                                                align="right"
                                                placement="top"
                                                className="text-text-muted"
                                            />
                                        </div>
                                        <div className="flex flex-wrap gap-[4px] font-mono text-[10px]">
                                            {multiplierEntries.map(([key, val]) => (
                                                <span
                                                    key={key}
                                                    className="px-[5px] py-[1px] border border-border bg-bg-box text-text-main"
                                                >
                                                    {key}: <b>×{formatNumber(val, 4) ?? String(val)}</b>
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {bonusEntries.length > 0 && (
                                    <div className="mt-[4px] pt-[4px] border-t border-dashed border-border">
                                        <div className="mb-[3px]">
                                            <DebugTermTooltip
                                                label={t('debug.feed_section_bonuses')}
                                                title={t('debug.feed_help_bonuses_title')}
                                                text={t('debug.feed_help_bonuses_desc')}
                                                align="right"
                                                placement="top"
                                                className="text-text-muted"
                                            />
                                        </div>
                                        <div className="flex flex-wrap gap-[4px] font-mono text-[10px]">
                                            {bonusEntries.map(([key, val]) => (
                                                <span
                                                    key={key}
                                                    className="px-[5px] py-[1px] border border-border bg-bg-box text-theme-link"
                                                >
                                                    {key}: <b>+{formatNumber(val, 4) ?? String(val)}</b>
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </>
                        ) : (
                            <div className="text-text-muted italic py-[12px]">
                                {t('debug.feed_no_breakdown')}
                            </div>
                        )}
                    </div>
                </div>

                {/* Причини потрапляння */}
                <div className="border border-border bg-bg-page p-[8px] flex flex-col gap-[6px]">
                    <div className="font-bold border-b border-border pb-[4px] text-text-main">
                        <DebugTermTooltip
                            label={t('debug.feed_section_reasons')}
                            title={t('debug.feed_help_reasons_title')}
                            text={t('debug.feed_help_reasons_desc')}
                            align="left"
                            placement="top"
                        />
                    </div>
                    {reasons.length > 0 ? (
                        <div className="flex flex-wrap gap-[5px] font-mono text-[10px]">
                            {reasons.map((reason, idx) => (
                                <span
                                    key={`${reason}-${idx}`}
                                    className="px-[6px] py-[2px] border border-border bg-bg-box text-text-main"
                                >
                                    {reason}
                                </span>
                            ))}
                        </div>
                    ) : (
                        <div className="text-text-muted italic">{t('debug.feed_no_reasons')}</div>
                    )}
                </div>

                {/* Сирий _explanation Elasticsearch */}
                <div className="border border-border bg-bg-page p-[8px] flex flex-col gap-[6px]">
                    <div className="flex items-center justify-between">
                        <span className="font-bold text-text-main">
                            <DebugTermTooltip
                                label={t('debug.feed_section_raw')}
                                title={t('debug.feed_help_raw_title')}
                                text={t('debug.feed_help_raw_desc')}
                                align="left"
                                placement="top"
                            />
                        </span>
                        <button
                            type="button"
                            onClick={() => setShowRaw((prev) => !prev)}
                            className="text-theme-link hover:underline cursor-pointer bg-transparent border-0 p-0 text-[11px]"
                        >
                            {showRaw ? t('debug.feed_hide_raw') : t('debug.feed_show_raw')}
                        </button>
                    </div>
                    {showRaw && (
                        <pre className="m-0 p-[8px] bg-bg-box border border-border font-mono text-[10px] leading-[1.4] text-text-main whitespace-pre overflow-x-auto select-all max-h-[260px]">
                            {JSON.stringify(feedDebug.raw_explanation ?? feedDebug, null, 2)}
                        </pre>
                    )}
                </div>
            </div>
        </Modal>
    );
}