import { useState, useMemo, useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import StickerService from '@features/stickers/service/sticker.service';
import { notifyError, notifySuccess } from '@common/Notify';
import { useModal } from '@app/providers/modal-context';
import type { StickerItem } from '@/types/sticker';

export type StickerGridMode = 'view' | 'select' | 'rename';

export interface StickerRenamePreview {
    nextShortcode: string;
    isValidFormat: boolean;
    isDuplicate: boolean;
    isChanged: boolean;
}

export interface UsePackStickersManagerOptions {
    packShortName?: string;
    onStickersDeleted?: (deletedIds: Array<number | string>) => void;
    onRefresh?: () => void;
}

const SHORTCODE_REGEX = /^[a-zA-Z0-9_]{2,30}$/;

export function usePackStickersManager({
    packShortName,
    onStickersDeleted,
    onRefresh,
}: UsePackStickersManagerOptions) {
    const { t } = useTranslation();
    const { openConfirm } = useModal();

    const [stickers, setStickers] = useState<StickerItem[]>([]);
    const [mode, setMode] = useState<StickerGridMode>('view');
    const [selectedIds, setSelectedIds] = useState<Array<number | string>>([]);
    const [pattern, setPattern] = useState<string>('sticker_%inc');
    const [startNumber, setStartNumber] = useState<number>(1);

    const selectedSet = useMemo(() => new Set(selectedIds.map(String)), [selectedIds]);

    const syncStickers = useCallback((nextStickers: StickerItem[]) => {
        setStickers(nextStickers);
        setMode('view');
        setSelectedIds([]);
        setPattern('sticker_%inc');
        setStartNumber(1);
    }, []);

    const enterSelectMode = useCallback(() => {
        setMode('select');
        setSelectedIds([]);
    }, []);

    const enterRenameMode = useCallback(() => {
        setMode('rename');
        setSelectedIds((prev) => (prev.length > 0 ? prev : stickers.map((s) => s.id)));
    }, [stickers]);

    const exitMode = useCallback(() => {
        setMode('view');
        setSelectedIds([]);
    }, []);

    const toggleSelect = useCallback((id: number | string) => {
        const strId = String(id);
        setSelectedIds((prev) =>
            prev.some((item) => String(item) === strId)
                ? prev.filter((item) => String(item) !== strId)
                : [...prev, id]
        );
    }, []);

    const toggleSelectAll = useCallback(() => {
        setSelectedIds((prev) =>
            prev.length === stickers.length ? [] : stickers.map((s) => s.id)
        );
    }, [stickers]);

    const renamePreviewMap = useMemo(() => {
        const result = new Map<string, StickerRenamePreview>();
        if (mode !== 'rename') {
            return result;
        }

        let counter = Number.isFinite(startNumber) && startNumber >= 0 ? Math.floor(startNumber) : 1;

        const computed = stickers.map((sticker) => {
            const isSelected = selectedSet.has(String(sticker.id));
            if (!isSelected) {
                return {
                    sticker,
                    isSelected: false,
                    nextShortcode: sticker.shortcode,
                };
            }

            const currentNum = counter;
            counter += 1;

            const nextShortcode = pattern
                .replaceAll('%inc', String(currentNum))
                .replaceAll('%old', sticker.shortcode);

            return {
                sticker,
                isSelected: true,
                nextShortcode,
            };
        });

        const counts = new Map<string, number>();
        for (const row of computed) {
            const key = row.nextShortcode.toLowerCase();
            counts.set(key, (counts.get(key) ?? 0) + 1);
        }

        for (const row of computed) {
            if (!row.isSelected) continue;
            result.set(String(row.sticker.id), {
                nextShortcode: row.nextShortcode,
                isValidFormat: SHORTCODE_REGEX.test(row.nextShortcode),
                isDuplicate: (counts.get(row.nextShortcode.toLowerCase()) ?? 0) > 1,
                isChanged: row.nextShortcode !== row.sticker.shortcode,
            });
        }

        return result;
    }, [mode, stickers, selectedSet, pattern, startNumber]);

    const hasRenameFormatErrors = useMemo(
        () => Array.from(renamePreviewMap.values()).some((item) => !item.isValidFormat),
        [renamePreviewMap]
    );

    const hasRenameDuplicates = useMemo(
        () => Array.from(renamePreviewMap.values()).some((item) => item.isDuplicate),
        [renamePreviewMap]
    );

    const hasRenameChanges = useMemo(
        () => Array.from(renamePreviewMap.values()).some((item) => item.isChanged),
        [renamePreviewMap]
    );

    const canApplyRename =
        mode === 'rename' &&
        selectedIds.length > 0 &&
        !hasRenameFormatErrors &&
        !hasRenameDuplicates &&
        hasRenameChanges;

    const applyBulkRename = useCallback(() => {
        if (!canApplyRename) return;

        setStickers((prev) =>
            prev.map((sticker) => {
                const preview = renamePreviewMap.get(String(sticker.id));
                return preview && preview.isChanged
                    ? { ...sticker, shortcode: preview.nextShortcode }
                    : sticker;
            })
        );
        setMode('view');
        setSelectedIds([]);
    }, [canApplyRename, renamePreviewMap]);

    const bulkDeleteMutation = useMutation({
        mutationFn: async (idsToDelete: Array<number | string>) => {
            if (!packShortName) {
                return idsToDelete;
            }
            await StickerService.bulkDeleteStickers(packShortName, idsToDelete);
            return idsToDelete;
        },
        onSuccess: (deletedIds) => {
            const deletedSet = new Set(deletedIds.map(String));
            setStickers((prev) => prev.filter((s) => !deletedSet.has(String(s.id))));
            setSelectedIds([]);
            setMode('view');
            notifySuccess(t('stickers.bulk_delete_success', { count: deletedIds.length }));
            onStickersDeleted?.(deletedIds);
            onRefresh?.();
        },
        onError: (error: Error) => {
            notifyError(error.message || t('common.error'));
        },
    });

    const deleteSelectedWithConfirm = useCallback(async () => {
        if (selectedIds.length === 0 || bulkDeleteMutation.isPending) return;

        const isConfirmed = await openConfirm(
            t('stickers.confirm_bulk_delete', { count: selectedIds.length }),
            t('stickers.bulk_delete_title')
        );

        if (isConfirmed) {
            bulkDeleteMutation.mutate(selectedIds);
        }
    }, [selectedIds, bulkDeleteMutation, openConfirm, t]);

    const upsertSticker = useCallback((sticker: StickerItem, isNew: boolean) => {
        setStickers((prev) =>
            isNew
                ? [...prev, sticker]
                : prev.map((s) => (String(s.id) === String(sticker.id) ? sticker : s))
        );
    }, []);

    const removeSticker = useCallback((stickerId: number | string) => {
        const strId = String(stickerId);
        setStickers((prev) => prev.filter((s) => String(s.id) !== strId));
        setSelectedIds((prev) => prev.filter((id) => String(id) !== strId));
    }, []);

    return {
        stickers,
        syncStickers,
        upsertSticker,
        removeSticker,
        mode,
        enterSelectMode,
        enterRenameMode,
        exitMode,
        selectedIds,
        selectedSet,
        toggleSelect,
        toggleSelectAll,
        pattern,
        setPattern,
        startNumber,
        setStartNumber,
        renamePreviewMap,
        hasRenameFormatErrors,
        hasRenameDuplicates,
        canApplyRename,
        applyBulkRename,
        isBulkDeleting: bulkDeleteMutation.isPending,
        deleteSelectedWithConfirm,
    };
}