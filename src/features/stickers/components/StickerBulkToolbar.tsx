import { useTranslation } from 'react-i18next';
import Button from '@ui/Button';
import type { StickerGridMode } from '../hooks/usePackStickersManager';

export interface StickerBulkToolbarProps {
    mode: StickerGridMode;
    selectedCount: number;
    totalCount: number;
    pattern: string;
    startNumber: number;
    hasFormatErrors: boolean;
    hasDuplicates: boolean;
    canApplyRename: boolean;
    isDeleting: boolean;
    onPatternChange: (value: string) => void;
    onStartNumberChange: (value: number) => void;
    onToggleSelectAll: () => void;
    onEnterRename: () => void;
    onApplyRename: () => void;
    onDeleteSelected: () => void;
    onExitMode: () => void;
}

export default function StickerBulkToolbar({
    mode,
    selectedCount,
    totalCount,
    pattern,
    startNumber,
    hasFormatErrors,
    hasDuplicates,
    canApplyRename,
    isDeleting,
    onPatternChange,
    onStartNumberChange,
    onToggleSelectAll,
    onEnterRename,
    onApplyRename,
    onDeleteSelected,
    onExitMode,
}: StickerBulkToolbarProps) {
    const { t } = useTranslation();

    if (mode === 'view') {
        return null;
    }

    const allSelected = selectedCount > 0 && selectedCount === totalCount;

    if (mode === 'select') {
        return (
            <div className="bg-bg-page border border-border p-[8px] mb-[10px] flex flex-wrap items-center justify-between gap-[8px]">
                <div className="flex items-center gap-[10px] text-[10px]">
                    <button
                        type="button"
                        onClick={onToggleSelectAll}
                        className="bg-transparent border-none p-0 text-theme-link hover:underline cursor-pointer font-bold"
                    >
                        {allSelected ? t('stickers.deselect_all') : t('stickers.select_all')}
                    </button>
                    <span className="text-text-muted">
                        {t('stickers.selected_count', {
                            selected: selectedCount,
                            total: totalCount,
                        })}
                    </span>
                </div>

                <div className="flex flex-wrap items-center gap-[6px]">
                    <Button
                        variant="secondary"
                        onClick={onEnterRename}
                        disabled={selectedCount === 0 || isDeleting}
                    >
                        {t('stickers.bulk_rename_btn')}
                    </Button>
                    <Button
                        variant="danger"
                        onClick={onDeleteSelected}
                        disabled={selectedCount === 0 || isDeleting}
                    >
                        {isDeleting
                            ? t('common.loading')
                            : t('stickers.bulk_delete_submit', { count: selectedCount })}
                    </Button>
                    <Button variant="secondary" onClick={onExitMode} disabled={isDeleting}>
                        {t('action.cancel')}
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-bg-page border border-border p-[10px] mb-[10px]">
            <div className="flex flex-col sm:flex-row gap-[8px]">
                <div className="flex-1">
                    <label className="block text-[10px] font-bold text-theme-link mb-[3px]">
                        {t('stickers.bulk_rename_pattern')}:
                    </label>
                    <div className="flex items-center gap-[4px]">
                        <input
                            type="text"
                            value={pattern}
                            onChange={(e) => onPatternChange(e.target.value)}
                            placeholder="furina_%inc"
                            maxLength={30}
                            className="w-full border border-input-border bg-input-bg px-[7px] py-[4px] text-[11px] text-text-main outline-none focus:border-theme-link font-mono"
                        />
                        <button
                            type="button"
                            onClick={() => onPatternChange(`${pattern}%inc`)}
                            className="shrink-0 px-[6px] py-[4px] bg-bg-box border border-border hover:border-theme-link text-theme-link font-mono text-[10px] font-bold cursor-pointer"
                        >
                            + %inc
                        </button>
                        <button
                            type="button"
                            onClick={() => onPatternChange(`${pattern}%old`)}
                            className="shrink-0 px-[6px] py-[4px] bg-bg-box border border-border hover:border-theme-link text-theme-link font-mono text-[10px] font-bold cursor-pointer"
                        >
                            + %old
                        </button>
                    </div>
                </div>

                <div className="w-full sm:w-[110px]">
                    <label className="block text-[10px] font-bold text-theme-link mb-[3px]">
                        {t('stickers.bulk_rename_start')}:
                    </label>
                    <input
                        type="number"
                        min={0}
                        max={9999}
                        value={startNumber}
                        onChange={(e) => onStartNumberChange(Number(e.target.value))}
                        className="w-full border border-input-border bg-input-bg px-[7px] py-[4px] text-[11px] text-text-main outline-none focus:border-theme-link"
                    />
                </div>
            </div>

            <div className="mt-[6px] text-[10px] text-text-muted">
                {t('stickers.bulk_rename_hint')}
            </div>

            {hasFormatErrors && (
                <div className="mt-[5px] text-[10px] text-theme-error font-bold">
                    {t('stickers.err_shortcode_format')}
                </div>
            )}

            {!hasFormatErrors && hasDuplicates && (
                <div className="mt-[5px] text-[10px] text-theme-error font-bold">
                    {t('stickers.err_bulk_rename_duplicates')}
                </div>
            )}

            <div className="mt-[8px] pt-[8px] border-t border-border flex flex-wrap items-center justify-between gap-[8px]">
                <div className="flex items-center gap-[10px] text-[10px]">
                    <button
                        type="button"
                        onClick={onToggleSelectAll}
                        className="bg-transparent border-none p-0 text-theme-link hover:underline cursor-pointer font-bold"
                    >
                        {allSelected ? t('stickers.deselect_all') : t('stickers.select_all')}
                    </button>
                    <span className="text-text-muted">
                        {t('stickers.selected_count', {
                            selected: selectedCount,
                            total: totalCount,
                        })}
                    </span>
                </div>

                <div className="flex items-center gap-[6px]">
                    <Button variant="primary" onClick={onApplyRename} disabled={!canApplyRename}>
                        {t('stickers.apply_rename')}
                    </Button>
                    <Button variant="secondary" onClick={onExitMode}>
                        {t('action.cancel')}
                    </Button>
                </div>
            </div>
        </div>
    );
}